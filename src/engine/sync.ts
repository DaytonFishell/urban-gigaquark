/**
 * Synchronization utilities for cross-server pet syncing.
 */

const crypto = (globalThis as any).crypto;

import type {
  Pet,
  ServerIdentity,
  ExtendedData,
  TravelEntry,
  PetMeta,
} from "./types.js";
import { ENGINE_VERSION } from "./types.js";
import { normalizePet } from "./serialization.js";

export interface TranslationContext {
  fromVersion: string;
  toVersion: string;
  server: ServerIdentity;
  sourceId: string;
}

export type VersionTranslator = (pet: Pet, context: TranslationContext) => Pet;

export interface ImportOptions {
  storedPet?: Pet;
  signatureSecret?: string;
  sourceId?: string;
  arrivalTimestamp?: string;
}

export interface ExportOptions {
  signatureSecret?: string;
  sourceId?: string;
  departureTimestamp?: string;
}

export interface ImportResult {
  pet: Pet;
  replaced: boolean;
  merged: boolean;
  ignored: boolean;
  tampered: boolean;
}

const translatorRegistry = new Map<string, VersionTranslator>();

const coreStatRanges: Record<string, { min: number; max: number }> = {
  hunger: { min: 0, max: 100 },
  happiness: { min: 0, max: 100 },
  cleanliness: { min: 0, max: 100 },
  health: { min: 0, max: 100 },
  energy: { min: 0, max: 100 },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) {
    return min;
  }

  return Math.max(min, Math.min(max, value));
}

function clampProgression(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }

  return Math.max(0, value);
}

function clampCoreStats(pet: Pet): Pet {
  return {
    ...pet,
    ageMinutes: clampProgression(pet.ageMinutes),
    hunger: clamp(pet.hunger, coreStatRanges.hunger.min, coreStatRanges.hunger.max),
    happiness: clamp(
      pet.happiness,
      coreStatRanges.happiness.min,
      coreStatRanges.happiness.max
    ),
    cleanliness: clamp(
      pet.cleanliness,
      coreStatRanges.cleanliness.min,
      coreStatRanges.cleanliness.max
    ),
    health: clamp(pet.health, coreStatRanges.health.min, coreStatRanges.health.max),
    energy: clamp(pet.energy, coreStatRanges.energy.min, coreStatRanges.energy.max),
    experience: clampProgression(pet.experience),
    timesFed: clampProgression(pet.timesFed),
    timesCleaned: clampProgression(pet.timesCleaned),
    timesPlayed: clampProgression(pet.timesPlayed),
  };
}

function stableStringify(value: unknown): string {
  if (value === undefined) {
    return "null";
  }

  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(",")}]`;
  }

  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `"${key}":${stableStringify(value[key])}`).join(",")}}`;
  }

  return JSON.stringify(value);
}

function canonicalCoreData(pet: Pet): Record<string, unknown> {
  return {
    id: pet.id,
    name: pet.name,
    species: pet.species,
    lifeStage: pet.lifeStage,
    location: pet.location,
    ageMinutes: pet.ageMinutes,
    hunger: pet.hunger,
    happiness: pet.happiness,
    cleanliness: pet.cleanliness,
    health: pet.health,
    energy: pet.energy,
    mood: pet.mood,
    lastUpdated: pet.lastUpdated,
    createdAt: pet.createdAt,
    isSick: pet.isSick,
    isSleeping: pet.isSleeping,
    experience: pet.experience,
    timesFed: pet.timesFed,
    timesCleaned: pet.timesCleaned,
    timesPlayed: pet.timesPlayed,
    achievements: pet.achievements,
  };
}

export function generatePetSignature(pet: Pet, secret: string): string {
  const payload = stableStringify(canonicalCoreData(pet));
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyPetSignature(pet: Pet, secret: string): boolean {
  if (!pet.signature) {
    return true;
  }

  const expected = generatePetSignature(pet, secret);
  if (pet.signature.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(pet.signature, "hex"));
}

export function registerVersionTranslator(
  fromVersion: string,
  toVersion: string,
  translator: VersionTranslator
): void {
  translatorRegistry.set(`${fromVersion}->${toVersion}`, translator);
}

export function getVersionTranslator(
  fromVersion: string,
  toVersion: string
): VersionTranslator | undefined {
  return translatorRegistry.get(`${fromVersion}->${toVersion}`);
}

function normalizeExtended(extended: ExtendedData): ExtendedData {
  return isRecord(extended) ? { ...extended } : {};
}

function mergeExtended(primary: ExtendedData, secondary: ExtendedData): ExtendedData {
  const result: ExtendedData = { ...secondary };

  for (const [namespace, value] of Object.entries(primary)) {
    if (isRecord(value) && isRecord(result[namespace])) {
      result[namespace] = { ...(result[namespace] as Record<string, unknown>), ...value };
    } else {
      result[namespace] = value;
    }
  }

  return result;
}

function mergeTravelHistory(primary: TravelEntry[], secondary: TravelEntry[]): TravelEntry[] {
  const seen = new Set<string>();
  const combined: TravelEntry[] = [];
  const entries = [...secondary, ...primary];

  for (const entry of entries) {
    const key = `${entry.serverId}|${entry.arrivalTimestamp}|${entry.departureTimestamp ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    combined.push(entry);
  }

  return combined;
}

function compareTimestamp(a: string, b: string): number {
  const timeA = Date.parse(a);
  const timeB = Date.parse(b);

  return (Number.isNaN(timeA) ? 0 : timeA) - (Number.isNaN(timeB) ? 0 : timeB);
}

function pickPrimaryPet(petA: Pet, petB: Pet): Pet {
  if (petA.experience !== petB.experience) {
    return petA.experience > petB.experience ? petA : petB;
  }

  if (petA.ageMinutes !== petB.ageMinutes) {
    return petA.ageMinutes > petB.ageMinutes ? petA : petB;
  }

  const lastUpdatedComparison = compareTimestamp(petA.lastUpdated, petB.lastUpdated);
  return lastUpdatedComparison >= 0 ? petA : petB;
}

function petsDiffer(petA: Pet, petB: Pet): boolean {
  const snapshotA = stableStringify({
    ...canonicalCoreData(petA),
    achievements: petA.achievements,
    travelHistory: petA.travelHistory,
    engineVersion: petA.engineVersion,
    extended: petA.extended,
    signature: petA.signature,
    tampered: petA.tampered,
  });
  const snapshotB = stableStringify({
    ...canonicalCoreData(petB),
    achievements: petB.achievements,
    travelHistory: petB.travelHistory,
    engineVersion: petB.engineVersion,
    extended: petB.extended,
    signature: petB.signature,
    tampered: petB.tampered,
  });

  return snapshotA !== snapshotB;
}

function bumpRevision(meta: PetMeta, sourceId: string): PetMeta {
  return {
    revision: meta.revision + 1,
    lastSourceId: sourceId,
  };
}

export function recordPetArrival(
  pet: Pet,
  server: ServerIdentity,
  timestamp: string = new Date().toISOString()
): Pet {
  const entry: TravelEntry = {
    serverId: server.id,
    serverName: server.name,
    arrivalTimestamp: timestamp,
    engineVersion: server.engineVersion,
  };

  return {
    ...pet,
    travelHistory: [...pet.travelHistory, entry],
  };
}

export function recordPetDeparture(
  pet: Pet,
  server: ServerIdentity,
  timestamp: string = new Date().toISOString()
): Pet {
  const travelHistory = [...pet.travelHistory];
  for (let i = travelHistory.length - 1; i >= 0; i -= 1) {
    if (travelHistory[i].serverId === server.id && !travelHistory[i].departureTimestamp) {
      travelHistory[i] = {
        ...travelHistory[i],
        departureTimestamp: timestamp,
      };
      break;
    }
  }

  return {
    ...pet,
    travelHistory,
  };
}

export function mergePets(localPet: Pet, incomingPet: Pet): Pet {
  if (incomingPet.meta.revision > localPet.meta.revision) {
    return normalizePet(incomingPet);
  }

  if (incomingPet.meta.revision < localPet.meta.revision) {
    return normalizePet(localPet);
  }

  if (!petsDiffer(localPet, incomingPet)) {
    return normalizePet(localPet);
  }

  const primary = pickPrimaryPet(localPet, incomingPet);
  const secondary = primary === localPet ? incomingPet : localPet;

  const mergedAchievements = Array.from(
    new Set([...primary.achievements, ...secondary.achievements])
  );

  const mergedExtended = mergeExtended(
    normalizeExtended(primary.extended),
    normalizeExtended(secondary.extended)
  );

  const mergedTravelHistory = mergeTravelHistory(primary.travelHistory, secondary.travelHistory);

  const mergedPet = {
    ...primary,
    ageMinutes: Math.max(primary.ageMinutes, secondary.ageMinutes),
    experience: Math.max(primary.experience, secondary.experience),
    timesFed: Math.max(primary.timesFed, secondary.timesFed),
    timesCleaned: Math.max(primary.timesCleaned, secondary.timesCleaned),
    timesPlayed: Math.max(primary.timesPlayed, secondary.timesPlayed),
    lastUpdated:
      compareTimestamp(primary.lastUpdated, secondary.lastUpdated) >= 0
        ? primary.lastUpdated
        : secondary.lastUpdated,
    achievements: mergedAchievements,
    extended: mergedExtended,
    travelHistory: mergedTravelHistory,
    meta: {
      revision: Math.max(primary.meta.revision, secondary.meta.revision) + 1,
      lastSourceId: "merge",
    },
    tampered: Boolean(primary.tampered || secondary.tampered),
  } satisfies Pet;

  return clampCoreStats(normalizePet(mergedPet));
}

export function createServerIdentity(
  name: string,
  engineVersion: string = ENGINE_VERSION,
  ownerName?: string
): ServerIdentity {
  return {
    id: crypto.randomUUID(),
    name,
    ownerName,
    engineVersion,
  };
}

export function exportPet(
  pet: Pet,
  server: ServerIdentity,
  options: ExportOptions = {}
): Pet {
  const sourceId = options.sourceId ?? server.id;
  const updated = recordPetDeparture(
    normalizePet(pet, server.engineVersion),
    server,
    options.departureTimestamp
  );
  const prepared = clampCoreStats({
    ...updated,
    engineVersion: server.engineVersion,
    meta: bumpRevision(updated.meta, sourceId),
    signature: options.signatureSecret
      ? generatePetSignature(updated, options.signatureSecret)
      : updated.signature,
    tampered: updated.tampered ?? false,
  });

  return prepared;
}

export function importPet(
  incomingPet: Pet,
  server: ServerIdentity,
  options: ImportOptions = {}
): ImportResult {
  const sourceId = options.sourceId ?? server.id;
  let pet = normalizePet(incomingPet, incomingPet.engineVersion ?? server.engineVersion);

  let tampered = pet.tampered ?? false;
  if (options.signatureSecret && pet.signature) {
    const valid = verifyPetSignature(pet, options.signatureSecret);
    tampered = !valid;
    pet = {
      ...pet,
      tampered,
    };
  }

  if (pet.engineVersion !== server.engineVersion) {
    const translator = getVersionTranslator(pet.engineVersion, server.engineVersion);
    if (translator) {
      pet = normalizePet(
        translator(pet, {
          fromVersion: pet.engineVersion,
          toVersion: server.engineVersion,
          server,
          sourceId,
        }),
        server.engineVersion
      );
    } else {
      pet = normalizePet(pet, server.engineVersion);
    }
  }

  pet = {
    ...pet,
    engineVersion: server.engineVersion,
  };

  const arrivalTimestamp = options.arrivalTimestamp ?? new Date().toISOString();

  if (options.storedPet) {
    if (pet.meta.revision > options.storedPet.meta.revision) {
      const arrived = recordPetArrival(pet, server, arrivalTimestamp);
      return {
        pet: clampCoreStats({
          ...arrived,
          meta: bumpRevision(arrived.meta, sourceId),
        }),
        replaced: true,
        merged: false,
        ignored: false,
        tampered,
      };
    }

    if (pet.meta.revision < options.storedPet.meta.revision) {
      return {
        pet: normalizePet(options.storedPet, server.engineVersion),
        replaced: false,
        merged: false,
        ignored: true,
        tampered,
      };
    }

    if (petsDiffer(pet, options.storedPet)) {
      const merged = mergePets(options.storedPet, recordPetArrival(pet, server, arrivalTimestamp));
      return {
        pet: clampCoreStats(merged),
        replaced: false,
        merged: true,
        ignored: false,
        tampered,
      };
    }

    return {
      pet: normalizePet(options.storedPet, server.engineVersion),
      replaced: false,
      merged: false,
      ignored: false,
      tampered,
    };
  }

  const arrived = recordPetArrival(pet, server, arrivalTimestamp);
  return {
    pet: clampCoreStats({
      ...arrived,
      meta: bumpRevision(arrived.meta, sourceId),
    }),
    replaced: true,
    merged: false,
    ignored: false,
    tampered,
  };
}
