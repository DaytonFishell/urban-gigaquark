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
  TravelEntry,
  PetMeta,
  ExtendedData,
  ServerIdentity,
  PetEvent,
  PetEventType,
} from "./types.js";

export type {
  TranslationContext,
  VersionTranslator,
  ImportOptions,
  ExportOptions,
  ImportResult,
} from "./sync.js";

export {
  PetLocation,
  PetSpecies,
  PetMood,
  LifeStage,
  PetPersonality,
  ActivityType,
  DEFAULT_PET_CONFIG,
  EASY_MODE,
  NORMAL_MODE,
  HARD_MODE,
  ENGINE_VERSION,
} from "./types.js";

// Export pet functions
export {
  createPet,
  tickPet,
  tickPetWithEvents,
  feedPet,
  cleanPet,
  playWithPet,
  performActivity,
  interactPets,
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
  normalizePet,
} from "./serialization.js";

// Export sync utilities
export {
  registerVersionTranslator,
  getVersionTranslator,
  createServerIdentity,
  recordPetArrival,
  recordPetDeparture,
  mergePets,
  generatePetSignature,
  verifyPetSignature,
  exportPet,
  importPet,
} from "./sync.js";

export { loadAndTick } from "./serialization.js";
export type { LoadAndTickOptions } from "./serialization.js";

export { COMFORT_BASELINE } from "./wellbeing.js";
