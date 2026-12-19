/**
 * Serialization and deserialization utilities for pet state.
 * Provides JSON-safe conversion and validation.
 */

import type {
  Pet,
  OperationResult,
  TravelEntry,
  ExtendedData,
  PetMeta,
  PetConfig,
} from "./types.js";
import { normalizeWellbeing } from "./wellbeing.js";
import { tickPet } from "./pet.js";
import { ENGINE_VERSION } from "./types.js";
import { PetSpecies, PetLocation, PetMood, LifeStage, PetPersonality } from "./types.js";
import { isRecord } from "./utils.js";

const SAVE_FORMAT_VERSION = 1;

function supportedVersion(version: unknown): boolean {
  return version === undefined || version === SAVE_FORMAT_VERSION;
}

/**
 * Validates that a value is a valid enum member.
 */
function isValidEnum<T extends Record<string, string>>(
  value: unknown,
  enumObj: T
): value is T[keyof T] {
  return Object.values(enumObj).includes(value as string);
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function timestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isTravelEntry(value: unknown): value is TravelEntry {
  if (!isRecord(value)) {
    return false;
  }

  if (!nonempty(value.serverId) || !timestamp(value.arrivalTimestamp)) {
    return false;
  }

  if (value.serverName !== undefined && typeof value.serverName !== "string") {
    return false;
  }

  if (value.departureTimestamp !== undefined && !timestamp(value.departureTimestamp)) {
    return false;
  }

  return typeof value.engineVersion === "string";
}

function isPetMeta(value: unknown): value is PetMeta {
  if (!isRecord(value)) {
    return false;
  }

  return Number.isSafeInteger(value.revision) && (value.revision as number) >= 0 && nonempty(value.lastSourceId);
}

/**
 * Validates that an object has the structure of a Pet.
 */
function validatePetStructure(obj: unknown): obj is Pet {
  if (typeof obj !== "object" || obj === null) {
    return false;
  }

  const pet = obj as Record<string, unknown>;

  // Check required string fields
  if (!nonempty(pet.id) || !nonempty(pet.name)) {
    return false;
  }

  // Check enums
  if (
    !isValidEnum(pet.species, PetSpecies) ||
    !isValidEnum(pet.lifeStage, LifeStage) ||
    !isValidEnum(pet.location, PetLocation) ||
    !(isValidEnum(pet.mood, PetMood) || ["sad", "angry", "sick"].includes(pet.mood as string))
  ) {
    return false;
  }

  // Check numeric fields
  const numericFields = [
    "ageMinutes",
    "hunger",
    "happiness",
    "cleanliness",
    "health",
    "energy",
    "experience",
    "timesFed",
    "timesCleaned",
    "timesPlayed",
  ];

  for (const field of numericFields) {
    if (typeof pet[field] !== "number" || !Number.isFinite(pet[field]) || (pet[field] as number) < 0) {
      return false;
    }
  }

  for (const field of ["hunger", "happiness", "cleanliness", "health", "energy"]) {
    if ((pet[field] as number) > 100) return false;
  }

  // Check boolean fields
  if (typeof pet.isSick !== "boolean" || typeof pet.isSleeping !== "boolean") {
    return false;
  }

  // Check timestamp fields
  if (!timestamp(pet.lastUpdated) || !timestamp(pet.createdAt)) {
    return false;
  }

  if (pet.achievements !== undefined && !isStringArray(pet.achievements)) {
    return false;
  }

  if (pet.travelHistory !== undefined) {
    if (!Array.isArray(pet.travelHistory)) {
      return false;
    }

    for (const entry of pet.travelHistory) {
      if (!isTravelEntry(entry)) {
        return false;
      }
    }
  }

  if (pet.meta !== undefined && !isPetMeta(pet.meta)) {
    return false;
  }

  if (pet.engineVersion !== undefined && typeof pet.engineVersion !== "string") {
    return false;
  }

  if (pet.extended !== undefined && (!isRecord(pet.extended) || Array.isArray(pet.extended))) {
    return false;
  }

  if (pet.signature !== undefined && typeof pet.signature !== "string") {
    return false;
  }

  if (pet.tampered !== undefined && typeof pet.tampered !== "boolean") {
    return false;
  }

  if (
    pet.personality !== undefined &&
    !isValidEnum(pet.personality, PetPersonality)
  ) {
    return false;
  }

  if (pet.isDead !== undefined && typeof pet.isDead !== "boolean") {
    return false;
  }

  return true;
}

/**
 * Normalizes a pet object by applying defaults for extended fields.
 */
export function normalizePet(
  pet: Pet,
  engineVersion: string = ENGINE_VERSION
): Pet {
  const { saveFormatVersion, ...fields } = pet as Pet & { saveFormatVersion?: unknown };
  if (!supportedVersion(saveFormatVersion)) throw new Error("Unsupported or invalid save format version");
  const normalized: Pet = {
    ...fields,
    achievements: Array.isArray(pet.achievements) ? [...pet.achievements] : [],
    travelHistory: Array.isArray(pet.travelHistory)
      ? pet.travelHistory.map((entry) => ({ ...entry }))
      : [],
    meta: isPetMeta(pet.meta)
      ? { revision: pet.meta.revision, lastSourceId: pet.meta.lastSourceId }
      : { revision: 0, lastSourceId: "unknown" },
    engineVersion: pet.engineVersion ?? engineVersion,
    extended: isRecord(pet.extended) ? { ...(pet.extended as ExtendedData) } : {},
    tampered: pet.tampered ?? false,
    isDead: pet.isDead ?? false,
  };

  if (pet.signature !== undefined) {
    normalized.signature = pet.signature;
  }

  return normalizeWellbeing(normalized);
}

function saveRecord(pet: Pet) {
  return { ...normalizePet(pet), saveFormatVersion: SAVE_FORMAT_VERSION };
}

function readRecord(value: unknown): OperationResult<Pet> {
  if (!isRecord(value)) return { success: false, error: "Invalid pet structure" };
  const { saveFormatVersion, ...fields } = value;
  if (!supportedVersion(saveFormatVersion)) {
    return { success: false, error: "Unsupported or invalid save format version" };
  }
  if (!validatePetStructure(fields)) {
    return { success: false, error: "Invalid pet structure: missing or invalid fields" };
  }
  // The legacy format has no version marker. Normalization upgrades its fields.
  return { success: true, data: normalizePet(fields) };
}

/**
 * Serializes a pet to a JSON string.
 * @param pet - Pet object to serialize
 * @param pretty - Whether to format the JSON with indentation
 * @returns JSON string representation of the pet
 */
export function serializePet(pet: Pet, pretty: boolean = false): string {
  return JSON.stringify(saveRecord(pet), null, pretty ? 2 : 0);
}

/**
 * Deserializes a pet from a JSON string.
 * Validates the structure and returns a result object.
 * @param json - JSON string to parse
 * @returns OperationResult containing the pet or an error
 */
export function deserializePet(json: string): OperationResult<Pet> {
  try {
    return readRecord(JSON.parse(json));
  } catch (err) {
    return {
      success: false,
      error: `Failed to parse JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Encodes a pet to a compact base64 string for QR codes or URLs.
 * @param pet - Pet object to encode
 * @returns Base64-encoded pet data
 */
export function encodePet(pet: Pet): string {
  const json = serializePet(pet, false);
  const bytes = new TextEncoder().encode(json);
  const chunks: string[] = [];
  const chunkSize = 8192;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize)));
  }
  return btoa(chunks.join(""));
}

/**
 * Decodes a pet from a base64 string.
 * @param encoded - Base64-encoded pet data
 * @returns OperationResult containing the pet or an error
 */
export function decodePet(encoded: string): OperationResult<Pet> {
  try {
    const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const json = new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
    return deserializePet(json);
  } catch (err) {
    return {
      success: false,
      error: `Failed to decode base64: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Creates a safe copy of a pet with all fields validated and normalized.
 * Useful for ensuring data integrity after deserialization.
 * @param pet - Pet to clone
 * @returns A new Pet object with the same values
 */
export function clonePet(pet: Pet): Pet {
  const { saveFormatVersion } = pet as Pet & { saveFormatVersion?: unknown };
  if (!supportedVersion(saveFormatVersion)) throw new Error("Unsupported or invalid save format version");
  const cloned: Pet = {
    id: pet.id,
    name: pet.name,
    species: pet.species,
    lifeStage: pet.lifeStage,
    location: pet.location,
    ageMinutes: pet.ageMinutes,
    hunger: Math.max(0, Math.min(100, pet.hunger)),
    happiness: Math.max(0, Math.min(100, pet.happiness)),
    cleanliness: Math.max(0, Math.min(100, pet.cleanliness)),
    health: Math.max(0, Math.min(100, pet.health)),
    energy: Math.max(0, Math.min(100, pet.energy)),
    mood: pet.mood,
    lastUpdated: pet.lastUpdated,
    createdAt: pet.createdAt,
    isSick: pet.isSick,
    isSleeping: pet.isSleeping,
    isDead: pet.isDead ?? false,
    experience: pet.experience,
    timesFed: pet.timesFed,
    timesCleaned: pet.timesCleaned,
    timesPlayed: pet.timesPlayed,
    achievements: pet.achievements,
    travelHistory: pet.travelHistory,
    meta: pet.meta,
    engineVersion: pet.engineVersion,
    extended: isRecord(pet.extended)
      ? JSON.parse(JSON.stringify(pet.extended)) as ExtendedData
      : {},
  };

  if (pet.personality !== undefined) {
    cloned.personality = pet.personality;
  }

  if (pet.signature !== undefined) {
    cloned.signature = pet.signature;
  }

  if (pet.tampered !== undefined) {
    cloned.tampered = pet.tampered;
  }

  return normalizePet(cloned);
}

/**
 * Serializes an array of pets.
 * @param pets - Array of Pet objects
 * @param pretty - Whether to format the JSON with indentation
 * @returns JSON string representation
 */
export function serializePetCollection(pets: Pet[], pretty: boolean = false): string {
  return JSON.stringify(pets.map(saveRecord), null, pretty ? 2 : 0);
}

/**
 * Deserializes an array of pets from JSON.
 * @param json - JSON string containing array of pets
 * @returns OperationResult containing the pet array or an error
 */
export function deserializePetCollection(json: string): OperationResult<Pet[]> {
  try {
    const parsed = JSON.parse(json);

    if (!Array.isArray(parsed)) {
      return {
        success: false,
        error: "Expected an array of pets",
      };
    }

    const pets: Pet[] = [];
    for (const [index, record] of parsed.entries()) {
      const result = readRecord(record);
      if (!result.data) return { success: false, error: `Pet at index ${index}: ${result.error}` };
      pets.push(result.data);
    }
    return { success: true, data: pets };
  } catch (err) {
    return {
      success: false,
      error: `Failed to parse JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/** Options for loading a save and applying one capped offline tick. */
export interface LoadAndTickOptions {
  now?: string;
  config?: PetConfig;
}

/** Load validated JSON and catch up once, discarding elapsed time beyond the tick cap. */
export function loadAndTick(json: string, options: LoadAndTickOptions = {}): OperationResult<Pet> {
  const loaded = deserializePet(json);
  if (!loaded.success || !loaded.data) return loaded;
  try {
    const now = options.now ?? new Date().toISOString();
    if (!timestamp(now)) throw new Error("now must be a valid timestamp.");
    const pet = loaded.data;
    const elapsed = (Date.parse(now) - Date.parse(pet.lastUpdated)) / 60000;
    if (elapsed <= 0) return loaded;
    return { success: true, data: { ...tickPet(pet, elapsed, options.config), lastUpdated: now } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}
