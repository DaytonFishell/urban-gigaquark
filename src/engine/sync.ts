/**
 * Synchronization utilities for cross-server pet syncing.
 */

import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

import type {
  Pet,
  ServerIdentity,
  ExtendedData,
  TravelEntry,
  PetMeta,
} from "./types.js";
import { ENGINE_VERSION } from "./types.js";
import { normalizePet } from "./serialization.js";
import { isRecord } from "./utils.js";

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

const coreStatRanges = {
  hunger: { min: 0, max: 100 },
  happiness: { min: 0, max: 100 },
  cleanliness: { min: 0, max: 100 },
  health: { min: 0, max: 100 },
  energy: { min: 0, max: 100 },
} as const;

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
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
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
    personality: pet.personality ?? null,
    isDead: pet.isDead ?? false,
    experience: pet.experience,
    timesFed: pet.timesFed,
    timesCleaned: pet.timesCleaned,
    timesPlayed: pet.timesPlayed,
    achievements: pet.achievements,
  };
}

/**
 * Generates an HMAC-SHA256 signature for a pet's core data.
 * The signature is based on a stable, sorted stringification of the pet's core fields.
 * 
 * @param pet - The pet object to sign
 * @param secret - The shared secret key for HMAC generation
 * @returns Hexadecimal string representation of the signature
 * 
 * @example
 * ```typescript
 * const signature = generatePetSignature(myPet, "secret-key");
 * const signedPet = { ...myPet, signature };
 * ```
 */
export function generatePetSignature(pet: Pet, secret: string): string {
  const payload = stableStringify(canonicalCoreData(pet));
  return bytesToHex(hmac(sha256, utf8ToBytes(secret), utf8ToBytes(payload)));
}

/**
 * Verifies a pet's signature against the expected signature computed from its data.
 * Returns true if the pet has no signature (unsigned pets are considered valid).
 * Returns false if the signature is invalid or malformed.
 * 
 * @param pet - The pet object with an optional signature field
 * @param secret - The shared secret key used to generate the original signature
 * @returns True if the signature is valid or absent, false otherwise
 * 
 * @example
 * ```typescript
 * const isValid = verifyPetSignature(incomingPet, "secret-key");
 * if (!isValid) {
 *   console.warn("Pet signature verification failed - possible tampering");
 * }
 * ```
 */
export function verifyPetSignature(pet: Pet, secret: string): boolean {
  if (!pet.signature) {
    return true;
  }

  const expected = generatePetSignature(pet, secret);
  if (pet.signature.length !== expected.length) {
    return false;
  }

  try {
    const expectedBuf = hexToBytes(expected);
    const actualBuf = hexToBytes(pet.signature);
    let difference = 0;
    for (let i = 0; i < expectedBuf.length; i++) {
      difference |= expectedBuf[i]! ^ actualBuf[i]!;
    }
    return difference === 0;
  } catch {
    return false;
  }
}

/**
 * Registers a version translator function for converting pets between engine versions.
 * Translators enable cross-version compatibility when importing pets from other servers.
 * 
 * @param fromVersion - Source engine version (e.g., "1.0.0")
 * @param toVersion - Target engine version (e.g., "1.1.0")
 * @param translator - Function that transforms a pet from the source to target version
 * 
 * @example
 * ```typescript
 * registerVersionTranslator("1.0.0", "1.1.0", (pet, context) => {
 *   // Migrate pet data from v1.0.0 to v1.1.0
 *   return { ...pet, newField: "default" };
 * });
 * ```
 */
export function registerVersionTranslator(
  fromVersion: string,
  toVersion: string,
  translator: VersionTranslator
): void {
  translatorRegistry.set(`${fromVersion}->${toVersion}`, translator);
}

/**
 * Retrieves a previously registered version translator for the specified version pair.
 * 
 * @param fromVersion - Source engine version
 * @param toVersion - Target engine version
 * @returns The registered translator function, or undefined if none exists
 * 
 * @example
 * ```typescript
 * const translator = getVersionTranslator("1.0.0", "1.1.0");
 * if (translator) {
 *   const migratedPet = translator(oldPet, context);
 * }
 * ```
 */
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
    const key = JSON.stringify({
      serverId: entry.serverId,
      arrivalTimestamp: entry.arrivalTimestamp,
      departureTimestamp: entry.departureTimestamp ?? null,
    });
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
  });
  const snapshotB = stableStringify({
    ...canonicalCoreData(petB),
    achievements: petB.achievements,
    travelHistory: petB.travelHistory,
    engineVersion: petB.engineVersion,
    extended: petB.extended,
  });

  return snapshotA !== snapshotB;
}

function bumpRevision(meta: PetMeta, sourceId: string): PetMeta {
  const current = meta.revision;
  const nextRevision =
    typeof current === "number" && Number.isFinite(current)
      ? current >= Number.MAX_SAFE_INTEGER
        ? Number.MAX_SAFE_INTEGER
        : current + 1
      : 1;

  return {
    revision: nextRevision,
    lastSourceId: sourceId,
  };
}

/**
 * Records a pet's arrival at a server by adding a travel history entry.
 * This function should be called when a pet is imported to a server.
 * 
 * @param pet - The pet object to update
 * @param server - The server identity where the pet is arriving
 * @param timestamp - ISO 8601 timestamp of arrival (defaults to current time)
 * @returns Updated pet with the new travel history entry
 * 
 * @example
 * ```typescript
 * const arrivedPet = recordPetArrival(importedPet, myServer);
 * ```
 */
export function recordPetArrival(
  pet: Pet,
  server: ServerIdentity,
  timestamp: string = new Date().toISOString()
): Pet {
  pet = normalizePet(pet);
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

/**
 * Records a pet's departure from a server by setting the departure timestamp
 * on the most recent open travel history entry for that server.
 * This function should be called when a pet is exported from a server.
 * 
 * @param pet - The pet object to update
 * @param server - The server identity from which the pet is departing
 * @param timestamp - ISO 8601 timestamp of departure (defaults to current time)
 * @returns Updated pet with the departure timestamp set on the latest arrival entry
 * 
 * @example
 * ```typescript
 * const departingPet = recordPetDeparture(myPet, myServer);
 * ```
 */
export function recordPetDeparture(
  pet: Pet,
  server: ServerIdentity,
  timestamp: string = new Date().toISOString()
): Pet {
  pet = normalizePet(pet);
  const travelHistory = [...pet.travelHistory];
  for (let i = travelHistory.length - 1; i >= 0; i -= 1) {
    const entry = travelHistory[i];
    if (entry && entry.serverId === server.id && !entry.departureTimestamp) {
      travelHistory[i] = {
        ...entry,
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

/**
 * Merges two pet instances using conflict resolution rules.
 * 
 * The merge strategy follows these rules:
 * 1. If revisions differ, the pet with the higher revision wins (replace/ignore).
 * 2. If revisions are equal but pets are identical, return the local pet unchanged.
 * 3. If revisions are equal but pets differ, perform a field merge:
 *    - Primary pet is chosen by: highest experience → highest age → most recent lastUpdated; exact ties favor the local pet.
 *    - Progression stats (experience, age, timesFed, etc.) take the maximum value.
 *    - Achievements are unioned (all unique achievements from both pets).
 *    - Extended namespaces merge one object level; primary values win conflicting keys.
 *    - Travel histories are merged and deduplicated.
 *    - Revision is bumped and lastSourceId is set to "merge".
 *    - Signature is cleared since the merged data has changed.
 * 
 * @param localPet - The pet currently stored on the local server
 * @param incomingPet - The pet being imported from another server
 * @returns The merged pet with conflict resolution applied
 * 
 * @example
 * ```typescript
 * const mergedPet = mergePets(storedPet, incomingPet);
 * if (mergedPet.meta.lastSourceId === "merge") {
 *   console.log("Pets were merged due to conflicting changes");
 * }
 * ```
 */
export function mergePets(localPet: Pet, incomingPet: Pet): Pet {
  if (localPet.id !== incomingPet.id) throw new Error("Cannot merge pets with different IDs.");
  localPet = normalizePet(localPet);
  incomingPet = normalizePet(incomingPet);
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

  const mergedPet: Pet = {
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
    meta: bumpRevision(primary.meta, "merge"),
    tampered: Boolean(primary.tampered || secondary.tampered),
  };

  // Clear any existing signature since the merged pet's data has changed.
  delete mergedPet.signature;

  return clampCoreStats(normalizePet(mergedPet));
}

/**
 * Creates a server identity object for cross-server synchronization.
 * 
 * @param id - Unique identifier for the server (e.g., a UUID)
 * @param name - Human-readable name of the server
 * @param engineVersion - Version of the pet engine running on the server (defaults to current ENGINE_VERSION)
 * @param ownerName - Optional name of the server owner
 * @returns ServerIdentity object
 * 
 * @example
 * ```typescript
 * const server = createServerIdentity(
 *   crypto.randomUUID(),
 *   "My Pet Server",
 *   "1.0.0",
 *   "Alice"
 * );
 * ```
 */
export function createServerIdentity(
  id: string,
  name: string,
  engineVersion: string = ENGINE_VERSION,
  ownerName?: string
): ServerIdentity {
  const identity: ServerIdentity = {
    id,
    name,
    engineVersion,
  };

  if (ownerName !== undefined) {
    identity.ownerName = ownerName;
  }

  return identity;
}

/**
 * Prepares a pet for export to another server.
 * 
 * This function:
 * 1. Normalizes the pet data and records the departure in travel history.
 * 2. Bumps the revision number and updates engineVersion.
 * 3. Clamps core stats to valid ranges.
 * 4. Optionally generates a new HMAC signature for tamper detection.
 * 
 * @param pet - The pet to export
 * @param server - The server identity from which the pet is being exported
 * @param options - Optional export configuration
 * @param options.signatureSecret - If provided, generates a new signature using this secret
 * @param options.sourceId - Source identifier for revision tracking (defaults to server.id)
 * @param options.departureTimestamp - Custom departure timestamp (defaults to current time)
 * @returns The prepared pet ready for serialization and transfer
 * 
 * @example
 * ```typescript
 * const exportedPet = exportPet(myPet, myServer, {
 *   signatureSecret: "shared-secret",
 * });
 * const json = serializePet(exportedPet);
 * // Send json to another server
 * ```
 */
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

  const prepared: Pet = {
    ...updated,
    engineVersion: server.engineVersion,
    meta: bumpRevision(updated.meta, sourceId),
    tampered: updated.tampered ?? false,
  };

  if (options.signatureSecret) {
    prepared.signature = generatePetSignature(updated, options.signatureSecret);
  } else if (updated.signature !== undefined) {
    prepared.signature = updated.signature;
  }

  return clampCoreStats(prepared);
}

/**
 * Imports a pet from another server with conflict resolution and version translation.
 * 
 * This function:
 * 1. Normalizes and validates the incoming pet data.
 * 2. Optionally verifies the pet's signature and marks it as tampered if invalid.
 * 3. Applies version translation if the pet's engineVersion differs from the server's.
 * 4. If a stored pet is provided, performs conflict resolution:
 *    - Replaces the stored pet if incoming has higher revision.
 *    - Ignores the incoming pet if it has lower revision.
 *    - Merges both pets if revisions are equal but data differs.
 * 5. Records the pet's arrival in travel history and bumps the revision.
 * 6. Clamps core stats to valid ranges.
 * 
 * @param incomingPet - The pet being imported
 * @param server - The server identity where the pet is being imported
 * @param options - Optional import configuration
 * @param options.storedPet - Existing pet with the same ID (for conflict resolution)
 * @param options.signatureSecret - If provided, verifies the pet's signature
 * @param options.sourceId - Source identifier for revision tracking (defaults to server.id)
 * @param options.arrivalTimestamp - Custom arrival timestamp (defaults to current time)
 * @returns ImportResult with the resulting pet and operation metadata
 * 
 * @example
 * ```typescript
 * const result = importPet(deserializedPet, myServer, {
 *   storedPet: existingPet,
 *   signatureSecret: "shared-secret",
 * });
 * 
 * if (result.tampered) {
 *   console.warn("Incoming pet failed signature verification!");
 * }
 * if (result.merged) {
 *   console.log("Pets had conflicting changes and were merged");
 * } else if (result.replaced) {
 *   console.log("Stored pet was replaced with incoming pet");
 * } else if (result.ignored) {
 *   console.log("Incoming pet was ignored (older revision)");
 * }
 * 
 * savePet(result.pet);
 * ```
 */
export function importPet(
  incomingPet: Pet,
  server: ServerIdentity,
  options: ImportOptions = {}
): ImportResult {
  if (options.storedPet && options.storedPet.id !== incomingPet.id) {
    throw new Error("Cannot import against a stored pet with a different ID.");
  }
  const sourceId = options.sourceId ?? server.id;
  let tampered = incomingPet.tampered ?? false;
  if (options.signatureSecret && incomingPet.signature) {
    tampered = !verifyPetSignature(incomingPet, options.signatureSecret);
  }
  let pet = normalizePet(incomingPet, incomingPet.engineVersion ?? server.engineVersion);
  pet = { ...pet, tampered };

  if (options.storedPet) options = { ...options, storedPet: normalizePet(options.storedPet) };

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
