import {
  ActivityType,
  PetSpecies,
  cleanPet,
  createPet,
  feedPet,
  loadAndTick,
  performActivity,
  playWithPet,
  toggleSleep,
  type Pet,
} from "../../src/index";
import type { Repository } from "./storage";

export const activities = {
  Feed: feedPet,
  Groom: cleanPet,
  Play: playWithPet,
  Fetch: (pet: Pet) => performActivity(pet, ActivityType.Fetch),
  Puzzle: (pet: Pet) => performActivity(pet, ActivityType.Puzzle),
  Nap: (pet: Pet) => performActivity(pet, ActivityType.Nap),
  Training: (pet: Pet) => performActivity(pet, ActivityType.Training),
};
export type Activity = keyof typeof activities | "Rest";
export type Command =
  | { adopt: { name: string; species: PetSpecies } }
  | { activity: keyof typeof activities }
  | { activity: "Rest"; sleeping: boolean };

export function visit(
  repository: Repository,
  command?: Command,
  clock = () => new Date(),
) {
  return repository.update((saved) => {
    const now = clock().toISOString();
    if (saved === undefined) {
      if (command && "activity" in command)
        throw new Error("Choose a companion first.");
      if (!command || !("adopt" in command)) return null;
      const pet = createPet(command.adopt.name, command.adopt.species);
      return { ...pet, createdAt: now, lastUpdated: now };
    }
    const result = loadAndTick(saved, { now });
    if (!result.data) throw new Error(result.error);
    const pet = result.data;
    if (!command || !("activity" in command)) return pet;
    const updated =
      command.activity === "Rest"
        ? toggleSleep(pet, command.sleeping)
        : activities[command.activity](pet);
    return { ...updated, lastUpdated: pet.lastUpdated };
  });
}
