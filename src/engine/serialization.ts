/**
 * Serialization and deserialization utilities for pet state.
 * Provides JSON-safe conversion and validation.
 */

import type { Pet, OperationResult } from "./types.js";
import { PetSpecies, PetLocation, PetMood, LifeStage } from "./types.js";

/**
 * Validates that a value is a valid enum member.
 */
function isValidEnum<T extends Record<string, string>>(
  value: unknown,
  enumObj: T
): value is T[keyof T] {
  return Object.values(enumObj).includes(value as string);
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
  if (typeof pet.id !== "string" || typeof pet.name !== "string") {
    return false;
  }

  // Check enums
  if (
    !isValidEnum(pet.species, PetSpecies) ||
    !isValidEnum(pet.lifeStage, LifeStage) ||
    !isValidEnum(pet.location, PetLocation) ||
    !isValidEnum(pet.mood, PetMood)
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
    if (typeof pet[field] !== "number") {
      return false;
    }
  }

  // Check boolean fields
  if (typeof pet.isSick !== "boolean" || typeof pet.isSleeping !== "boolean") {
    return false;
  }

  // Check timestamp fields
  if (typeof pet.lastUpdated !== "string" || typeof pet.createdAt !== "string") {
    return false;
  }

  return true;
}

/**
 * Serializes a pet to a JSON string.
 * @param pet - Pet object to serialize
 * @param pretty - Whether to format the JSON with indentation
 * @returns JSON string representation of the pet
 */
export function serializePet(pet: Pet, pretty: boolean = false): string {
  return JSON.stringify(pet, null, pretty ? 2 : 0);
}

/**
 * Deserializes a pet from a JSON string.
 * Validates the structure and returns a result object.
 * @param json - JSON string to parse
 * @returns OperationResult containing the pet or an error
 */
export function deserializePet(json: string): OperationResult<Pet> {
  try {
    const parsed = JSON.parse(json);

    if (!validatePetStructure(parsed)) {
      return {
        success: false,
        error: "Invalid pet structure: missing or invalid fields",
      };
    }

    return {
      success: true,
      data: parsed as Pet,
    };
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
  return Buffer.from(json, "utf-8").toString("base64");
}

/**
 * Decodes a pet from a base64 string.
 * @param encoded - Base64-encoded pet data
 * @returns OperationResult containing the pet or an error
 */
export function decodePet(encoded: string): OperationResult<Pet> {
  try {
    const json = Buffer.from(encoded, "base64").toString("utf-8");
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
  return {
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
    experience: pet.experience,
    timesFed: pet.timesFed,
    timesCleaned: pet.timesCleaned,
    timesPlayed: pet.timesPlayed,
  };
}

/**
 * Serializes an array of pets.
 * @param pets - Array of Pet objects
 * @param pretty - Whether to format the JSON with indentation
 * @returns JSON string representation
 */
export function serializePetCollection(pets: Pet[], pretty: boolean = false): string {
  return JSON.stringify(pets, null, pretty ? 2 : 0);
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

    for (let i = 0; i < parsed.length; i++) {
      if (!validatePetStructure(parsed[i])) {
        return {
          success: false,
          error: `Invalid pet structure at index ${i}`,
        };
      }
    }

    return {
      success: true,
      data: parsed as Pet[],
    };
  } catch (err) {
    return {
      success: false,
      error: `Failed to parse JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
