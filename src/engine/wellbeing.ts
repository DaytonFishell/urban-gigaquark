/** Shared comfort rules used by simulation, actions, saves, and synchronization. */
import type { Pet } from "./types.js";
import { PetMood } from "./types.js";

/** A comfortable neutral baseline, never a care emergency. */
export const COMFORT_BASELINE = 50;

export function comfortStat(value: number): number {
  return Number.isFinite(value) ? Math.max(COMFORT_BASELINE, Math.min(100, value)) : COMFORT_BASELINE;
}

/** Upgrade old punitive state without changing identity, progress, or timestamps. */
export function normalizeWellbeing(pet: Pet): Pet {
  const extended = { ...pet.extended };
  delete extended.hasEverBeenSick;
  const result: Pet = {
    ...pet,
    hunger: comfortStat(pet.hunger),
    happiness: comfortStat(pet.happiness),
    cleanliness: comfortStat(pet.cleanliness),
    energy: comfortStat(pet.energy),
    health: 100,
    isSick: false,
    isDead: false,
    mood: pet.happiness >= 70 ? PetMood.Happy : PetMood.Neutral,
    achievements: (pet.achievements ?? []).filter(id => id !== "never_sick"),
    extended,
  };
  // A legacy signature must not attest to different, upgraded core data.
  if (["hunger", "happiness", "cleanliness", "energy", "health", "isSick", "mood"]
      .some(key => pet[key as keyof Pet] !== result[key as keyof Pet]) ||
      Boolean(pet.isDead) || (pet.achievements ?? []).includes("never_sick")) {
    delete result.signature;
  }
  return result;
}
