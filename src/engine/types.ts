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
 * Represents the personality trait of a pet, which modifies stat decay rates and action bonuses.
 */
export enum PetPersonality {
  /** Slower energy decay; slightly reduced action bonuses */
  Lazy = "lazy",
  /** Faster energy and hunger decay; boosted play bonuses */
  Energetic = "energetic",
  /** Faster happiness decay; less effective actions */
  Shy = "shy",
  /** Slower happiness decay; improved action bonuses */
  Social = "social",
  /** Slightly higher decay across the board; reduced action bonuses */
  Stubborn = "stubborn",
  /** Boosted happiness from play; mild decay increase */
  Playful = "playful",
}

/**
 * Represents a distinct activity type for mini-games.
 */
export enum ActivityType {
  /** High happiness gain, moderate energy cost */
  Fetch = "fetch",
  /** Moderate happiness gain, high energy cost, high XP reward */
  Puzzle = "puzzle",
  /** Restores energy; slight hunger decrease */
  Nap = "nap",
  /** High XP reward, high energy cost */
  Training = "training",
}

/**
 * Identifies what kind of event occurred during a tick or action.
 */
export type PetEventType =
  | "evolved"
  | "died"
  | "becameSick"
  | "recovered"
  | "achievementUnlocked"
  | "lowStat"
  | "autoWoke";

/**
 * An event produced by the engine describing a notable state change.
 */
export interface PetEvent {
  type: PetEventType;
  payload?: Record<string, unknown>;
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

  /** Personality trait that modifies decay rates and action bonuses */
  personality?: PetPersonality;

  /** Whether the pet has died (health reached 0) */
  isDead?: boolean;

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

  /**
   * Maximum allowed dtMinutes per tick call.
   * Prevents unrealistically large time jumps (e.g. months offline)
   * from instantly flooring stats. Defaults to 10080 (one week).
   */
  maxDtMinutes?: number;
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
  maxDtMinutes: 10080, // Cap time-jump at 1 week
};

/**
 * Easy-mode preset: stats decay at half the default speed, making pet care more forgiving.
 * (Higher rate values = more minutes per stat point lost = slower decay.)
 */
export const EASY_MODE: PetConfig = {
  hungerDecayRate: 4,        // Loses 1 hunger every 4 min (2× slower than default)
  happinessDecayRate: 10,    // Loses 1 happiness every 10 min (2× slower)
  cleanlinessDecayRate: 20,  // Loses 1 cleanliness every 20 min (2× slower)
  energyDecayRate: 6,        // Loses 1 energy every 6 min (2× slower)
  energyRecoveryRate: 2,     // Gains 1 energy every 2 min when sleeping (2× slower recovery)
  experiencePerStage: 50,    // Requires less XP per evolution stage
  minutesPerStage: 1440,
  maxDtMinutes: 10080,
};

/**
 * Normal-mode preset: same as DEFAULT_PET_CONFIG.
 */
export const NORMAL_MODE: PetConfig = { ...DEFAULT_PET_CONFIG };

/**
 * Hard-mode preset: stats decay at double the default speed, making pet care more demanding.
 * (Lower rate values = fewer minutes per stat point lost = faster decay.)
 */
export const HARD_MODE: PetConfig = {
  hungerDecayRate: 1,        // Loses 1 hunger every 1 min (2× faster than default)
  happinessDecayRate: 2,     // Loses 1 happiness every 2 min (2.5× faster)
  cleanlinessDecayRate: 5,   // Loses 1 cleanliness every 5 min (2× faster)
  energyDecayRate: 1.5,      // Loses 1 energy every 1.5 min (2× faster)
  energyRecoveryRate: 0.5,   // Gains 1 energy every 0.5 min when sleeping (2× faster recovery)
  experiencePerStage: 200,   // Requires more XP per evolution stage
  minutesPerStage: 1440,
  maxDtMinutes: 10080,
};

/**
 * Current engine version identifier.
 */
export const ENGINE_VERSION = "1.0.0";
