/**
 * Urban Gigaquark Pet Engine
 * 
 * A platform-agnostic, offline-first virtual pet simulation engine.
 * Provides pure functions for pet creation, simulation, and synchronization.
 * 
 * @module urban-gigaquark
 */

// Export types
export type {
  Pet,
  PetConfig,
  OperationResult,
} from "./types.js";

export {
  PetLocation,
  PetSpecies,
  PetMood,
  LifeStage,
  DEFAULT_PET_CONFIG,
} from "./types.js";

// Export pet functions
export {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  playWithPet,
  toggleSleep,
  healPet,
  movePet,
} from "./pet.js";

// Export serialization utilities
export {
  serializePet,
  deserializePet,
  encodePet,
  decodePet,
  clonePet,
  serializePetCollection,
  deserializePetCollection,
} from "./serialization.js";
