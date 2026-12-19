import { test, expect } from "@playwright/test";
import { PetSpecies, serializePet } from "../../src/index";
import { visit } from "../../app/src/controller";
import type { Repository } from "../../app/src/storage";

test("controller uses the supplied clock for adoption, catch-up and rollback", async () => {
  let saved: string | undefined;
  const repo: Repository = {
    async update(change) {
      const pet = change(saved);
      if (pet) saved = serializePet(pet);
      return pet;
    },
  };
  const start = () => new Date("2026-12-01T00:00:00Z");
  const later = () => new Date("2026-12-02T00:00:00Z");
  expect(await visit(repo, undefined, start)).toBeNull();
  const first = await visit(
    repo,
    { adopt: { name: "Clover", species: PetSpecies.Cat } },
    start,
  );
  const grown = await visit(repo, { activity: "Play" }, later);
  expect(grown!.ageMinutes).toBe(1440);
  expect(grown!.id).toBe(first!.id);
  const fed = await visit(repo, { activity: "Feed" }, start);
  expect(fed!.lastUpdated).toBe(later().toISOString());
  expect(fed!.ageMinutes).toBe(1440);
  expect(fed!.timesFed).toBe(1);
});
test("sleep commands remain explicit after catch-up and repeated requests", async () => {
  const start = () => new Date("2026-12-01T00:00:00Z");
  const later = () => new Date("2026-12-02T00:00:00Z");
  let saved: string | undefined;
  const repo: Repository = {
    async update(change) {
      const pet = change(saved);
      if (pet) saved = serializePet(pet);
      return pet;
    },
  };
  await visit(repo, { adopt: { name: "Clover", species: PetSpecies.Cat } }, start);
  expect((await visit(repo, { activity: "Rest", sleeping: true }, start))!.isSleeping).toBe(true);
  expect((await visit(repo, { activity: "Rest", sleeping: true }, start))!.isSleeping).toBe(true);
  expect((await visit(repo, { activity: "Rest", sleeping: false }, later))!.isSleeping).toBe(false);
});
