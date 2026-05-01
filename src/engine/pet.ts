/**
 * Core engine functions for the Urban Gigaquark pet system.
 * All functions are pure and side-effect free.
 */

import type {
  Pet,
  PetConfig,
} from "./types.js";
import {
  PetSpecies,
  PetLocation,
  PetMood,
  LifeStage,
  DEFAULT_PET_CONFIG,
  ENGINE_VERSION,
} from "./types.js";

/**
 * Generates a unique ID for a pet.
 * Uses timestamp + random string for uniqueness.
 */
function generatePetId(): string {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 9);
  return `pet_${timestamp}_${randomStr}`;
}

/**
 * Creates a new pet with default starting stats.
 * @param name - Display name for the pet
 * @param species - Species type
 * @returns A new Pet object in egg stage
 */
export function createPet(name: string, species: PetSpecies): Pet {
  const now = new Date().toISOString();

  return {
    id: generatePetId(),
    name,
    species,
    lifeStage: LifeStage.Egg,
    location: PetLocation.Home,
    ageMinutes: 0,
    hunger: 50,
    happiness: 50,
    cleanliness: 100,
    health: 100,
    energy: 100,
    mood: PetMood.Neutral,
    lastUpdated: now,
    createdAt: now,
    isSick: false,
    isSleeping: false,
    experience: 0,
    timesFed: 0,
    timesCleaned: 0,
    timesPlayed: 0,
    achievements: [],
    travelHistory: [],
    meta: {
      revision: 0,
      lastSourceId: "local",
    },
    engineVersion: ENGINE_VERSION,
    extended: {},
    tampered: false,
  };
}

/**
 * Clamps a value between min and max.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Determines pet mood based on current stats.
 */
function calculateMood(pet: Pet): PetMood {
  if (pet.isSick || pet.health < 30) {
    return PetMood.Sick;
  }

  const avgStat = (pet.hunger + pet.happiness + pet.cleanliness + pet.energy) / 4;

  if (avgStat >= 70) {
    return PetMood.Happy;
  } else if (avgStat >= 40) {
    return PetMood.Neutral;
  } else if (avgStat >= 20) {
    return PetMood.Sad;
  } else {
    return PetMood.Angry;
  }
}

/**
 * Determines life stage based on age.
 */
function calculateLifeStage(ageMinutes: number, config: PetConfig): LifeStage {
  const stageMinutes = config.minutesPerStage;

  if (ageMinutes < stageMinutes * 0.1) {
    return LifeStage.Egg;
  } else if (ageMinutes < stageMinutes * 0.5) {
    return LifeStage.Baby;
  } else if (ageMinutes < stageMinutes * 1.5) {
    return LifeStage.Child;
  } else if (ageMinutes < stageMinutes * 3) {
    return LifeStage.Teen;
  } else if (ageMinutes < stageMinutes * 8) {
    return LifeStage.Adult;
  } else {
    return LifeStage.Elder;
  }
}

/**
 * Simulates the passage of time for a pet.
 * Updates stats based on elapsed time and returns a new pet object.
 * 
 * @param pet - The current pet state
 * @param dtMinutes - Time elapsed in minutes
 * @param config - Optional configuration for decay rates
 * @returns A new Pet object with updated stats
 */
export function tickPet(
  pet: Pet,
  dtMinutes: number,
  config: PetConfig = DEFAULT_PET_CONFIG
): Pet {
  // Create a shallow copy to work with
  let updated = { ...pet };

  // Update age
  updated.ageMinutes += dtMinutes;

  // Update life stage based on new age
  updated.lifeStage = calculateLifeStage(updated.ageMinutes, config);

  // Apply stat decay based on time elapsed
  if (!pet.isSleeping) {
    // Hunger decreases (pet gets hungrier)
    updated.hunger = clamp(
      updated.hunger - dtMinutes / config.hungerDecayRate,
      0,
      100
    );

    // Happiness decreases over time
    updated.happiness = clamp(
      updated.happiness - dtMinutes / config.happinessDecayRate,
      0,
      100
    );

    // Energy decreases when awake
    updated.energy = clamp(
      updated.energy - dtMinutes / config.energyDecayRate,
      0,
      100
    );
  } else {
    // Energy recovers when sleeping
    updated.energy = clamp(
      updated.energy + dtMinutes / config.energyRecoveryRate,
      0,
      100
    );
  }

  // Cleanliness always decreases
  updated.cleanliness = clamp(
    updated.cleanliness - dtMinutes / config.cleanlinessDecayRate,
    0,
    100
  );

  // Health is affected by poor stats
  if (updated.hunger < 20 || updated.cleanliness < 20) {
    // Lose health if very hungry or very dirty
    updated.health = clamp(updated.health - dtMinutes * 0.5, 0, 100);
    updated.isSick = updated.health < 50;
  } else if (updated.health < 100 && !updated.isSick) {
    // Slowly recover health if not sick
    updated.health = clamp(updated.health + dtMinutes * 0.1, 0, 100);
  }

  // Auto-sleep if energy is very low
  if (updated.energy < 10 && !updated.isSleeping) {
    updated.isSleeping = true;
  }

  // Update mood based on stats
  updated.mood = calculateMood(updated);

  // Update timestamp
  updated.lastUpdated = new Date().toISOString();

  return updated;
}

/**
 * Feeds the pet, increasing hunger stat.
 * @param pet - Current pet state
 * @param amount - Amount to increase hunger by (default: 30)
 * @returns New pet state with updated stats
 */
export function feedPet(pet: Pet, amount: number = 30): Pet {
  return {
    ...pet,
    hunger: clamp(pet.hunger + amount, 0, 100),
    happiness: clamp(pet.happiness + 5, 0, 100), // Feeding makes pet slightly happier
    timesFed: pet.timesFed + 1,
    experience: pet.experience + 2,
    lastUpdated: new Date().toISOString(),
    mood: calculateMood({ ...pet, hunger: clamp(pet.hunger + amount, 0, 100) }),
  };
}

/**
 * Cleans the pet, increasing cleanliness stat.
 * @param pet - Current pet state
 * @param amount - Amount to increase cleanliness by (default: 40)
 * @returns New pet state with updated stats
 */
export function cleanPet(pet: Pet, amount: number = 40): Pet {
  return {
    ...pet,
    cleanliness: clamp(pet.cleanliness + amount, 0, 100),
    happiness: clamp(pet.happiness + 3, 0, 100), // Cleaning makes pet slightly happier
    timesCleaned: pet.timesCleaned + 1,
    experience: pet.experience + 2,
    lastUpdated: new Date().toISOString(),
    mood: calculateMood({ ...pet, cleanliness: clamp(pet.cleanliness + amount, 0, 100) }),
  };
}

/**
 * Plays with the pet, increasing happiness.
 * @param pet - Current pet state
 * @param duration - Play duration multiplier (default: 1)
 * @returns New pet state with updated stats
 */
export function playWithPet(pet: Pet, duration: number = 1): Pet {
  const happinessGain = 20 * duration;
  const energyCost = 10 * duration;

  return {
    ...pet,
    happiness: clamp(pet.happiness + happinessGain, 0, 100),
    energy: clamp(pet.energy - energyCost, 0, 100),
    timesPlayed: pet.timesPlayed + 1,
    experience: pet.experience + 5 * duration,
    lastUpdated: new Date().toISOString(),
    mood: calculateMood({
      ...pet,
      happiness: clamp(pet.happiness + happinessGain, 0, 100),
    }),
  };
}

/**
 * Puts the pet to sleep or wakes it up.
 * @param pet - Current pet state
 * @param shouldSleep - Whether to sleep (true) or wake up (false)
 * @returns New pet state
 */
export function toggleSleep(pet: Pet, shouldSleep: boolean): Pet {
  return {
    ...pet,
    isSleeping: shouldSleep,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Heals the pet, restoring health and removing sickness.
 * @param pet - Current pet state
 * @param amount - Amount to heal (default: 50)
 * @returns New pet state
 */
export function healPet(pet: Pet, amount: number = 50): Pet {
  const newHealth = clamp(pet.health + amount, 0, 100);

  return {
    ...pet,
    health: newHealth,
    isSick: newHealth < 50,
    lastUpdated: new Date().toISOString(),
    mood: calculateMood({ ...pet, health: newHealth }),
  };
}

/**
 * Moves the pet to a new location.
 * @param pet - Current pet state
 * @param location - New location
 * @returns New pet state
 */
export function movePet(pet: Pet, location: PetLocation): Pet {
  return {
    ...pet,
    location,
    lastUpdated: new Date().toISOString(),
  };
}
