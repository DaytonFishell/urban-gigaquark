/**
 * Core engine functions for the Urban Gigaquark pet system.
 * All functions are pure and side-effect free.
 */

import type {
  Pet,
  PetConfig,
  PetEvent,
} from "./types.js";
import {
  PetSpecies,
  PetPersonality,
  ActivityType,
  PetLocation,
  PetMood,
  LifeStage,
  DEFAULT_PET_CONFIG,
  ENGINE_VERSION,
} from "./types.js";

function validateAmount(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be finite and nonnegative.`);
  }
}

function validateConfig(config: PetConfig): void {
  for (const key of ["hungerDecayRate", "happinessDecayRate", "cleanlinessDecayRate",
    "energyDecayRate", "energyRecoveryRate", "experiencePerStage", "minutesPerStage"] as const) {
    if (!Number.isFinite(config[key]) || config[key] <= 0) {
      throw new Error(`${key} must be finite and positive.`);
    }
  }
  if (config.maxDtMinutes !== undefined) validateAmount(config.maxDtMinutes, "maxDtMinutes");
}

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
 * Per-species stat decay multipliers applied on top of the base config rates.
 * Values > 1 mean the stat decays faster; values < 1 mean it decays slower.
 */
const SPECIES_DECAY_MULTIPLIERS: Record<
  PetSpecies,
  { hunger: number; happiness: number; cleanliness: number; energy: number }
> = {
  [PetSpecies.Dog]: { hunger: 1.2, happiness: 0.9, cleanliness: 1.1, energy: 1.0 },
  [PetSpecies.Cat]: { hunger: 0.9, happiness: 1.1, cleanliness: 0.8, energy: 0.9 },
  [PetSpecies.Bird]: { hunger: 1.1, happiness: 1.2, cleanliness: 0.9, energy: 1.2 },
  [PetSpecies.Fish]: { hunger: 0.8, happiness: 0.8, cleanliness: 1.3, energy: 0.7 },
  [PetSpecies.Lizard]: { hunger: 0.6, happiness: 0.7, cleanliness: 1.0, energy: 0.6 },
};

/**
 * Per-personality modifiers applied to decay rates and action bonuses.
 */
const PERSONALITY_MODIFIERS: Record<
  PetPersonality,
  {
    hungerDecayMult: number;
    happinessDecayMult: number;
    cleanlinessDecayMult: number;
    energyDecayMult: number;
    actionBonusMult: number;
  }
> = {
  [PetPersonality.Lazy]: {
    hungerDecayMult: 0.9,
    happinessDecayMult: 1.0,
    cleanlinessDecayMult: 1.0,
    energyDecayMult: 0.7,
    actionBonusMult: 0.85,
  },
  [PetPersonality.Energetic]: {
    hungerDecayMult: 1.2,
    happinessDecayMult: 0.9,
    cleanlinessDecayMult: 1.1,
    energyDecayMult: 1.3,
    actionBonusMult: 1.2,
  },
  [PetPersonality.Shy]: {
    hungerDecayMult: 1.0,
    happinessDecayMult: 1.2,
    cleanlinessDecayMult: 1.0,
    energyDecayMult: 0.9,
    actionBonusMult: 0.9,
  },
  [PetPersonality.Social]: {
    hungerDecayMult: 1.0,
    happinessDecayMult: 0.8,
    cleanlinessDecayMult: 1.0,
    energyDecayMult: 1.0,
    actionBonusMult: 1.1,
  },
  [PetPersonality.Stubborn]: {
    hungerDecayMult: 1.1,
    happinessDecayMult: 1.1,
    cleanlinessDecayMult: 1.0,
    energyDecayMult: 1.0,
    actionBonusMult: 0.75,
  },
  [PetPersonality.Playful]: {
    hungerDecayMult: 1.1,
    happinessDecayMult: 0.9,
    cleanlinessDecayMult: 1.0,
    energyDecayMult: 1.1,
    actionBonusMult: 1.1,
  },
};

/** All available personalities for random assignment. */
const ALL_PERSONALITIES = Object.values(PetPersonality);

/**
 * Achievement definitions: each has a unique id, a human-readable label,
 * and a check function run against the pet after every state change.
 */
const ACHIEVEMENT_DEFINITIONS: Array<{
  id: string;
  label: string;
  check: (pet: Pet) => boolean;
}> = [
  {
    id: "fed_10",
    label: "Well Fed",
    check: (pet) => pet.timesFed >= 10,
  },
  {
    id: "fed_100",
    label: "Fed 100 Times",
    check: (pet) => pet.timesFed >= 100,
  },
  {
    id: "played_10",
    label: "Playtime!",
    check: (pet) => pet.timesPlayed >= 10,
  },
  {
    id: "played_50",
    label: "Play Enthusiast",
    check: (pet) => pet.timesPlayed >= 50,
  },
  {
    id: "cleaned_10",
    label: "Squeaky Clean",
    check: (pet) => pet.timesCleaned >= 10,
  },
  {
    id: "all_grown_up",
    label: "All Grown Up",
    check: (pet) =>
      pet.lifeStage === LifeStage.Adult || pet.lifeStage === LifeStage.Elder,
  },
  {
    id: "elder",
    label: "Reached Elder Stage",
    check: (pet) => pet.lifeStage === LifeStage.Elder,
  },
  {
    id: "pure_joy",
    label: "Pure Joy",
    check: (pet) => pet.happiness >= 100,
  },
  {
    id: "xp_500",
    label: "Experienced",
    check: (pet) => pet.experience >= 500,
  },
  {
    id: "never_sick",
    label: "Never Got Sick",
    check: (pet) =>
      pet.lifeStage === LifeStage.Elder &&
      !pet.extended?.hasEverBeenSick,
  },
  {
    id: "social_butterfly",
    label: "Social Butterfly",
    check: (pet) => pet.timesFed + pet.timesCleaned + pet.timesPlayed >= 200,
  },
];

/**
 * Checks all achievement definitions against the given pet and returns an updated
 * achievements array, plus a list of newly unlocked achievement ids.
 */
function checkAchievements(
  pet: Pet
): { achievements: string[]; newlyUnlocked: string[] } {
  const current = new Set(pet.achievements);
  const newlyUnlocked: string[] = [];

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    if (!current.has(def.id) && def.check(pet)) {
      current.add(def.id);
      newlyUnlocked.push(def.id);
    }
  }

  return { achievements: [...current], newlyUnlocked };
}

/**
 * Creates a new pet with default starting stats.
 * @param name - Display name for the pet (must be a non-empty string)
 * @param species - Species type (must be a valid PetSpecies value)
 * @param personality - Optional personality trait; a random one is chosen if omitted
 * @returns A new Pet object in egg stage
 * @throws Error if name is empty, species is invalid, or personality is invalid
 */
export function createPet(
  name: string,
  species: PetSpecies,
  personality?: PetPersonality
): Pet {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw new Error("Pet name must not be empty.");
  }

  if (!Object.values(PetSpecies).includes(species)) {
    throw new Error(`Invalid species: "${species}". Must be one of: ${Object.values(PetSpecies).join(", ")}`);
  }

  if (personality !== undefined && !Object.values(PetPersonality).includes(personality)) {
    throw new Error(`Invalid personality: "${personality}".`);
  }

  const idx = Math.floor(Math.random() * ALL_PERSONALITIES.length);
  // The `?? PetPersonality.Social` fallback satisfies `noUncheckedIndexedAccess`;
  // idx is always a valid index so this branch is never reached at runtime.
  const resolvedPersonality: PetPersonality =
    personality ?? (ALL_PERSONALITIES[idx] ?? PetPersonality.Social);

  const now = new Date().toISOString();

  return {
    id: generatePetId(),
    name: name.trim(),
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
    personality: resolvedPersonality,
    isDead: false,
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
 * Determines life stage based on age AND accumulated experience (care quality).
 * A pet must reach both the minimum age threshold AND the minimum XP threshold
 * for its current stage before it can evolve to the next one.
 */
function calculateLifeStage(
  ageMinutes: number,
  experience: number,
  config: PetConfig
): LifeStage {
  const s = config.minutesPerStage;
  const x = config.experiencePerStage;

  // Egg and Baby are purely age-gated (no XP requirement)
  if (ageMinutes < s * 0.1) return LifeStage.Egg;
  if (ageMinutes < s * 0.5) return LifeStage.Baby;

  // Beyond Baby: both age and XP thresholds must be satisfied
  if (ageMinutes >= s * 8 && experience >= x * 4) return LifeStage.Elder;
  if (ageMinutes >= s * 3 && experience >= x * 3) return LifeStage.Adult;
  if (ageMinutes >= s * 1.5 && experience >= x * 2) return LifeStage.Teen;
  if (ageMinutes >= s * 0.5 && experience >= x) return LifeStage.Child;

  // Age threshold reached but XP is still too low — stay at Baby
  return LifeStage.Baby;
}

/**
 * Returns the personality modifiers for the given pet, defaulting to the
 * Social personality if none is set.
 */
function getPersonalityModifiers(pet: Pet) {
  const personality = pet.personality ?? PetPersonality.Social;
  return PERSONALITY_MODIFIERS[personality];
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
  return tickPetWithEvents(pet, dtMinutes, config).pet;
}

/**
 * Simulates the passage of time for a pet and returns both the updated pet
 * and a list of notable events that occurred during the tick (evolution,
 * sickness, death, achievements, etc.).
 *
 * @param pet - The current pet state
 * @param dtMinutes - Time elapsed in minutes
 * @param config - Optional configuration for decay rates
 * @returns An object with the updated Pet and an array of PetEvents
 */
export function tickPetWithEvents(
  pet: Pet,
  dtMinutes: number,
  config: PetConfig = DEFAULT_PET_CONFIG
): { pet: Pet; events: PetEvent[] } {
  const events: PetEvent[] = [];

  // Dead pets do not advance further
  if (pet.isDead) {
    return { pet, events };
  }

  if (!Number.isFinite(dtMinutes)) {
    throw new Error("Elapsed minutes must be finite.");
  }

  validateConfig(config);

  // Cap the time delta to prevent unrealistically large jumps
  const maxDt = config.maxDtMinutes ?? 10080;
  const dt = Math.max(0, Math.min(dtMinutes, maxDt));

  const speciesMult = SPECIES_DECAY_MULTIPLIERS[pet.species];
  const personalityMod = getPersonalityModifiers(pet);

  // Create a shallow copy to work with
  let updated = { ...pet, extended: { ...pet.extended } };

  // Update age
  updated.ageMinutes += dt;

  // Split the tick at auto-wake so the remaining time uses awake decay.
  let awakeDt = dt;
  if (pet.isSleeping) {
    const sleepDt = Math.min(dt, Math.max(0, 100 - pet.energy) * config.energyRecoveryRate);
    updated.energy = clamp(pet.energy + sleepDt / config.energyRecoveryRate, 0, 100);
    awakeDt = dt - sleepDt;
    if (updated.energy >= 100) {
      updated.isSleeping = false;
      events.push({ type: "autoWoke" });
    }
  }

  if (!updated.isSleeping) {
    updated.hunger = clamp(
      updated.hunger -
        (awakeDt / config.hungerDecayRate) *
          speciesMult.hunger *
          personalityMod.hungerDecayMult,
      0,
      100
    );

    updated.happiness = clamp(
      updated.happiness -
        (awakeDt / config.happinessDecayRate) *
          speciesMult.happiness *
          personalityMod.happinessDecayMult,
      0,
      100
    );

    updated.energy = clamp(
      updated.energy -
        (awakeDt / config.energyDecayRate) *
          speciesMult.energy *
          personalityMod.energyDecayMult,
      0,
      100
    );

    // Passive XP gain while awake and in reasonably good health
    const avgStats =
      (updated.hunger + updated.happiness + updated.cleanliness + updated.energy) / 4;
    if (avgStats > 50 && !updated.isSick) {
      updated.experience += awakeDt * 0.02;
    }
  }

  // Cleanliness always decreases (species-specific rate)
  updated.cleanliness = clamp(
    updated.cleanliness -
      (dt / config.cleanlinessDecayRate) *
        speciesMult.cleanliness *
        personalityMod.cleanlinessDecayMult,
    0,
    100
  );

  // Health is affected by poor stats
  const wasSick = pet.isSick;
  if (updated.hunger < 20 || updated.cleanliness < 20) {
    updated.health = clamp(updated.health - dt * 0.5, 0, 100);
    updated.isSick = updated.health < 50;
  } else if (updated.health < 100 && !updated.isSick) {
    updated.health = clamp(updated.health + dt * 0.1, 0, 100);
  }

  // Track whether the pet has ever been sick (for the "Never Got Sick" achievement)
  if (updated.isSick) {
    updated.extended.hasEverBeenSick = true;
  }

  // Emit sick/recovered events
  if (!wasSick && updated.isSick) {
    events.push({ type: "becameSick" });
  } else if (wasSick && !updated.isSick) {
    events.push({ type: "recovered" });
  }

  // Emit low-stat warnings
  const statKeys = ["hunger", "happiness", "cleanliness", "health", "energy"] as const;
  for (const stat of statKeys) {
    if (updated[stat] < 20) {
      events.push({ type: "lowStat", payload: { stat, value: updated[stat] } });
    }
  }

  // Auto-sleep if energy is very low
  if (updated.energy < 10 && !updated.isSleeping) {
    updated.isSleeping = true;
  }

  // Handle pet death
  if (updated.health <= 0) {
    updated.isDead = true;
    updated.health = 0;
    events.push({ type: "died" });
  }

  // Update life stage (care-quality-based: requires both age and XP)
  const previousStage = pet.lifeStage;
  const nextStage = calculateLifeStage(updated.ageMinutes, updated.experience, config);
  const stages = Object.values(LifeStage);
  if (stages.indexOf(nextStage) > stages.indexOf(previousStage)) {
    updated.lifeStage = nextStage;
  }
  if (updated.lifeStage !== previousStage) {
    events.push({ type: "evolved", payload: { from: previousStage, to: updated.lifeStage } });
  }

  // Check and award achievements
  const { achievements, newlyUnlocked } = checkAchievements(updated);
  updated.achievements = achievements;
  for (const id of newlyUnlocked) {
    events.push({ type: "achievementUnlocked", payload: { id } });
  }

  // Update mood based on stats
  updated.mood = calculateMood(updated);

  // Update timestamp
  updated.lastUpdated = new Date().toISOString();

  return { pet: updated, events };
}

/**
 * Feeds the pet, increasing hunger stat.
 * @param pet - Current pet state
 * @param amount - Amount to increase hunger by (default: 30)
 * @returns New pet state with updated stats
 */
export function feedPet(pet: Pet, amount: number = 30): Pet {
  if (pet.isDead) return pet;
  validateAmount(amount, "amount");

  const bonus = getPersonalityModifiers(pet).actionBonusMult;
  const hungerGain = amount * bonus;
  const happinessGain = 5 * bonus;

  const updatedPet = {
    ...pet,
    hunger: clamp(pet.hunger + hungerGain, 0, 100),
    happiness: clamp(pet.happiness + happinessGain, 0, 100),
    timesFed: pet.timesFed + 1,
    experience: pet.experience + 2,
    lastUpdated: new Date().toISOString(),
  };

  const { achievements } = checkAchievements(updatedPet);
  return {
    ...updatedPet,
    achievements,
    mood: calculateMood(updatedPet),
  };
}

/**
 * Cleans the pet, increasing cleanliness stat.
 * @param pet - Current pet state
 * @param amount - Amount to increase cleanliness by (default: 40)
 * @returns New pet state with updated stats
 */
export function cleanPet(pet: Pet, amount: number = 40): Pet {
  if (pet.isDead) return pet;
  validateAmount(amount, "amount");

  const bonus = getPersonalityModifiers(pet).actionBonusMult;
  const cleanlinessGain = amount * bonus;
  const happinessGain = 3 * bonus;

  const updatedPet = {
    ...pet,
    cleanliness: clamp(pet.cleanliness + cleanlinessGain, 0, 100),
    happiness: clamp(pet.happiness + happinessGain, 0, 100),
    timesCleaned: pet.timesCleaned + 1,
    experience: pet.experience + 2,
    lastUpdated: new Date().toISOString(),
  };

  const { achievements } = checkAchievements(updatedPet);
  return {
    ...updatedPet,
    achievements,
    mood: calculateMood(updatedPet),
  };
}

/**
 * Plays with the pet, increasing happiness.
 * @param pet - Current pet state
 * @param duration - Play duration multiplier (default: 1)
 * @returns New pet state with updated stats
 */
export function playWithPet(pet: Pet, duration: number = 1): Pet {
  if (pet.isDead) return pet;
  validateAmount(duration, "duration");

  const bonus = getPersonalityModifiers(pet).actionBonusMult;
  const happinessGain = 20 * duration * bonus;
  const energyCost = 10 * duration;

  const updatedPet = {
    ...pet,
    happiness: clamp(pet.happiness + happinessGain, 0, 100),
    energy: clamp(pet.energy - energyCost, 0, 100),
    timesPlayed: pet.timesPlayed + 1,
    experience: pet.experience + 5 * duration,
    lastUpdated: new Date().toISOString(),
  };

  const { achievements } = checkAchievements(updatedPet);
  return {
    ...updatedPet,
    achievements,
    mood: calculateMood(updatedPet),
  };
}

/**
 * Performs a specific activity with the pet, awarding distinct stat and XP combinations.
 *
 * - **Fetch**: High happiness gain, moderate energy cost, low XP.
 * - **Puzzle**: Moderate happiness gain, high energy cost, high XP.
 * - **Nap**: Restores energy, decreases hunger slightly; wakes pet if sleeping.
 * - **Training**: High XP reward, high energy cost, no happiness change.
 *
 * @param pet - Current pet state
 * @param activity - The activity type to perform
 * @returns New pet state with updated stats
 */
export function performActivity(pet: Pet, activity: ActivityType): Pet {
  if (pet.isDead) return pet;

  const bonus = getPersonalityModifiers(pet).actionBonusMult;
  let updatedPet: Pet;

  switch (activity) {
    case ActivityType.Fetch:
      updatedPet = {
        ...pet,
        happiness: clamp(pet.happiness + 25 * bonus, 0, 100),
        energy: clamp(pet.energy - 15, 0, 100),
        timesPlayed: pet.timesPlayed + 1,
        experience: pet.experience + 5,
        lastUpdated: new Date().toISOString(),
      };
      break;

    case ActivityType.Puzzle:
      updatedPet = {
        ...pet,
        happiness: clamp(pet.happiness + 15 * bonus, 0, 100),
        energy: clamp(pet.energy - 25, 0, 100),
        timesPlayed: pet.timesPlayed + 1,
        experience: pet.experience + 12,
        lastUpdated: new Date().toISOString(),
      };
      break;

    case ActivityType.Nap:
      updatedPet = {
        ...pet,
        energy: clamp(pet.energy + 30, 0, 100),
        hunger: clamp(pet.hunger - 5, 0, 100),
        isSleeping: false,
        lastUpdated: new Date().toISOString(),
      };
      break;

    case ActivityType.Training:
      updatedPet = {
        ...pet,
        energy: clamp(pet.energy - 30, 0, 100),
        timesPlayed: pet.timesPlayed + 1,
        experience: pet.experience + 20,
        lastUpdated: new Date().toISOString(),
      };
      break;

    default:
      return pet;
  }

  const { achievements } = checkAchievements(updatedPet);
  return {
    ...updatedPet,
    achievements,
    mood: calculateMood(updatedPet),
  };
}

/**
 * Simulates a social interaction between two pets.
 * Both pets gain happiness and XP; the amount depends on mood compatibility.
 * An angry or sick pet may reduce the other's happiness slightly.
 *
 * @param petA - First pet
 * @param petB - Second pet
 * @returns Updated states for both pets as [newPetA, newPetB]
 */
export function interactPets(petA: Pet, petB: Pet): [Pet, Pet] {
  if (petA.isDead || petB.isDead) return [petA, petB];

  const bonusA = getPersonalityModifiers(petA).actionBonusMult;
  const bonusB = getPersonalityModifiers(petB).actionBonusMult;

  // Compatibility: happy/neutral pets boost each other; sick/angry pets drag each other down
  const moodScoreA = petA.mood === PetMood.Happy ? 1 : petA.mood === PetMood.Neutral ? 0.5 : -0.5;
  const moodScoreB = petB.mood === PetMood.Happy ? 1 : petB.mood === PetMood.Neutral ? 0.5 : -0.5;

  const happinessChangeA = 10 * bonusA * moodScoreB;
  const happinessChangeB = 10 * bonusB * moodScoreA;
  const xpGain = 3;

  const updatedA = {
    ...petA,
    happiness: clamp(petA.happiness + happinessChangeA, 0, 100),
    experience: petA.experience + xpGain,
    timesPlayed: petA.timesPlayed + 1,
    lastUpdated: new Date().toISOString(),
  };

  const updatedB = {
    ...petB,
    happiness: clamp(petB.happiness + happinessChangeB, 0, 100),
    experience: petB.experience + xpGain,
    timesPlayed: petB.timesPlayed + 1,
    lastUpdated: new Date().toISOString(),
  };

  const { achievements: achA } = checkAchievements(updatedA);
  const { achievements: achB } = checkAchievements(updatedB);

  return [
    { ...updatedA, achievements: achA, mood: calculateMood(updatedA) },
    { ...updatedB, achievements: achB, mood: calculateMood(updatedB) },
  ];
}

/**
 * Puts the pet to sleep or wakes it up.
 * @param pet - Current pet state
 * @param shouldSleep - Whether to sleep (true) or wake up (false)
 * @returns New pet state
 */
export function toggleSleep(pet: Pet, shouldSleep: boolean): Pet {
  if (pet.isDead) return pet;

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
  if (pet.isDead) return pet;
  validateAmount(amount, "amount");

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
  if (pet.isDead) return pet;

  return {
    ...pet,
    location,
    lastUpdated: new Date().toISOString(),
  };
}
