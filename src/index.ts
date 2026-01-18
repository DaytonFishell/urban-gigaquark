/**
 * Virtual Pet Engine - Offline-first virtual pet system
 * Pure TypeScript module with no I/O dependencies
 * Works in both browser and Node.js environments
 */

export type { Pet, PetConfig } from './pet-engine.js';
export {
  DEFAULT_PET_CONFIG,
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  serializePet,
  deserializePet,
} from './pet-engine.js';
