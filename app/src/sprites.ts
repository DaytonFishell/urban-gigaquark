import { type LifeStage, PetSpecies } from "../../src/index";

export const species = Object.values(PetSpecies);
const images = import.meta.glob<string>("./sprites/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

export function sprite(animal: PetSpecies, stage: LifeStage) {
  const path = "./sprites/" + animal + "-" + stage + ".png";
  return images[path];
}
