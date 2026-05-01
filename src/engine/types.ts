/**
 * Core type definitions for the Urban Gigaquark pet engine.
 * These types are platform-agnostic and designed to be JSON-serializable.
 */

/**
 * Represents the location or environment of a pet.
 */
export enum PetLocation {
  Home = "home",
  Park = "park",
  Vet = "vet",
  Storage = "storage", // For pets in the PC-side "box"
}

/**
 * Represents the species or type of pet.
 */
export enum PetSpecies {
  Dog = "dog",
  Cat = "cat",
  Bird = "bird",
  Fish = "fish",
  Lizard = "lizard",
}

/**
 * Represents the current mood of a pet.
 */
export enum PetMood {
  Happy = "happy",
  Neutral = "neutral",
  Sad = "sad",
  Angry = "angry",
  Sick = "sick",
}

/**
 * Represents the life stage of a pet.
 */
export enum LifeStage {
  Egg = "egg",
  Baby = "baby",
  Child = "child",
  Teen = "teen",
  Adult = "adult",
  Elder = "elder",
}

/**
 * Core Pet interface representing the complete state of a virtual pet.
 * All fields are JSON-serializable for easy storage and synchronization.
 */
export interface Pet {
  /** Unique identifier for the pet */
  id: string;

  /** Display name of the pet */
  name: string;

  /** Species/type of the pet */
  species: PetSpecies;

  /** Current life stage */
  lifeStage: LifeStage;

  /** Current location */
  location: PetLocation;

  /** Age in minutes since birth */
  ageMinutes: number;

  /** Hunger level (0-100, 0 = starving, 100 = full) */
  hunger: number;

  /** Happiness level (0-100, 0 = miserable, 100 = ecstatic) */
  happiness: number;

  /** Cleanliness level (0-100, 0 = filthy, 100 = pristine) */
  cleanliness: number;

  /** Health level (0-100, 0 = critical, 100 = perfect health) */
  health: number;

  /** Energy level (0-100, 0 = exhausted, 100 = fully energized) */
  energy: number;

  /** Current mood, derived from stats */
  mood: PetMood;

  /** Timestamp of last update (ISO 8601 string) */
  lastUpdated: string;

  /** Timestamp when pet was created (ISO 8601 string) */
  createdAt: string;

  /** Whether the pet is currently sick */
  isSick: boolean;

  /** Whether the pet is sleeping */
  isSleeping: boolean;

  /** Experience points for evolution/progression */
  experience: number;

  /** Total times the pet has been fed */
  timesFed: number;

  /** Total times the pet has been cleaned */
  timesCleaned: number;

  /** Total times the pet has been played with */
  timesPlayed: number;

  /** Achievements unlocked by the pet */
  achievements: string[];

  /** Travel history entries for cross-server syncing */
  travelHistory: TravelEntry[];

  /** Metadata for synchronization and revision tracking */
  meta: PetMeta;

  /** Engine version that last updated this pet */
  engineVersion: string;

  /** Extended namespaces for custom fields */
  extended: ExtendedData;

  /** Optional signature for anti-tamper verification */
  signature?: string;

  /** Indicates whether a signature check failed */
  tampered?: boolean;
}

/**
 * Metadata for revision tracking.
 */
export interface PetMeta {
  revision: number;
  lastSourceId: string;
}

/**
 * Travel history entry for a pet.
 */
export interface TravelEntry {
  serverId: string;
  serverName?: string;
  arrivalTimestamp: string;
  departureTimestamp?: string;
  engineVersion: string;
}

/**
 * Extended namespaces for custom data.
 */
export type ExtendedData = Record<string, unknown>;

/**
 * Identifies a server participating in sync.
 */
export interface ServerIdentity {
  id: string;
  name: string;
  ownerName?: string;
  engineVersion: string;
}

/**
 * Result type for operations that can fail.
 */
export interface OperationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Configuration for pet stats decay rates and thresholds.
 */
export interface PetConfig {
  /** Minutes per hunger point decrease */
  hungerDecayRate: number;

  /** Minutes per happiness point decrease */
  happinessDecayRate: number;

  /** Minutes per cleanliness point decrease */
  cleanlinessDecayRate: number;

  /** Minutes per energy point decrease when awake */
  energyDecayRate: number;

  /** Minutes per energy point increase when sleeping */
  energyRecoveryRate: number;

  /** Experience points required for evolution to next stage */
  experiencePerStage: number;

  /** Minutes required for each life stage */
  minutesPerStage: number;
}

/**
 * Default configuration values for pet simulation.
 */
export const DEFAULT_PET_CONFIG: PetConfig = {
  hungerDecayRate: 2, // Loses 1 hunger every 2 minutes
  happinessDecayRate: 5, // Loses 1 happiness every 5 minutes
  cleanlinessDecayRate: 10, // Loses 1 cleanliness every 10 minutes
  energyDecayRate: 3, // Loses 1 energy every 3 minutes when awake
  energyRecoveryRate: 1, // Gains 1 energy every minute when sleeping
  experiencePerStage: 100, // 100 XP needed to evolve
  minutesPerStage: 1440, // 24 hours per life stage
};

/**
 * Current engine version identifier.
 */
export const ENGINE_VERSION = "1.0.0";
