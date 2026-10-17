import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../dist/engine/index.js';

const makePet = () => engine.createPet('Test', engine.PetSpecies.Cat, engine.PetPersonality.Social);

test('creation rejects invalid runtime personalities and accepts all enum values', () => {
  for (const value of ['invalid', '', null, 42, {}, 'toString']) {
    assert.throws(() => engine.createPet('Test', engine.PetSpecies.Cat, value), /Invalid personality/);
  }
  for (const value of Object.values(engine.PetPersonality)) {
    assert.equal(engine.createPet('Test', engine.PetSpecies.Cat, value).personality, value);
  }
  assert.ok(Object.values(engine.PetPersonality).includes(engine.createPet('Test', engine.PetSpecies.Cat).personality));
});

test('cloning preserves personality and restores old death state without sharing collections', () => {
  const pet = { ...makePet(), isDead: true };
  const clone = engine.clonePet(pet);
  assert.equal(clone.personality, pet.personality);
  assert.equal(clone.isDead, false);
  assert.equal(clone.health, 100);
  clone.achievements.push('test');
  assert.deepEqual(pet.achievements, []);
  const { personality, isDead, ...legacy } = pet;
  assert.equal(engine.clonePet(legacy).isDead, false);
  assert.equal(engine.clonePet(legacy).personality, undefined);
});

test('signatures cover personality and death state', () => {
  const pet = makePet();
  const signed = { ...pet, signature: engine.generatePetSignature(pet, 'test-secret') };
  assert.equal(engine.verifyPetSignature(signed, 'test-secret'), true);
  for (const change of [{ personality: engine.PetPersonality.Lazy }, { isDead: true }]) {
    assert.equal(engine.verifyPetSignature({ ...signed, ...change }, 'test-secret'), false);
  }
});

test('equal-revision personality conflicts merge while legacy death is normalized away', () => {
  const pet = makePet();
  const incoming = { ...pet, personality: engine.PetPersonality.Lazy };
  const result = engine.importPet(incoming, engine.createServerIdentity('test', 'Test'), { storedPet: pet });
  assert.equal(result.merged, true);
  assert.equal(result.pet.meta.lastSourceId, 'merge');
  assert.equal(engine.mergePets(incoming, pet).personality, incoming.personality);
  const revived = engine.mergePets({ ...pet, isDead: true }, pet);
  assert.equal(revived.isDead, false);
  assert.equal(revived.health, 100);
});

test('all social visits are positive, including partners with legacy negative moods', () => {
  const pet = makePet();
  for (const mood of ['angry', 'sick', 'sad', engine.PetMood.Neutral, engine.PetMood.Happy]) {
    const [a, b] = engine.interactPets(pet, { ...pet, mood });
    assert.ok(a.happiness > pet.happiness);
    assert.ok(b.happiness > pet.happiness);
    assert.ok([engine.PetMood.Neutral, engine.PetMood.Happy].includes(a.mood));
  }
});

test('auto-wake applies awake decay for remaining tick time', () => {
  const pet = { ...makePet(), hunger: 100, isSleeping: true, energy: 99 };
  const sleepMinutes = engine.DEFAULT_PET_CONFIG.energyRecoveryRate;
  const result = engine.tickPetWithEvents(pet, sleepMinutes + 10);
  assert.equal(result.pet.isSleeping, false);
  assert.ok(result.pet.energy < 100);
  assert.ok(result.pet.hunger < pet.hunger);
  assert.equal(result.events.filter(event => event.type === 'autoWoke').length, 1);
  const sleeping = engine.tickPet(pet, sleepMinutes / 2);
  assert.equal(sleeping.isSleeping, true);
  assert.equal(sleeping.hunger, pet.hunger);
});

test('ticks reject nonfinite elapsed time and preserve existing evolution', () => {
  const pet = { ...makePet(), lifeStage: engine.LifeStage.Adult, experience: 0 };
  for (const dt of [NaN, Infinity, -Infinity]) assert.throws(() => engine.tickPet(pet, dt), /finite/);
  const result = engine.tickPetWithEvents(pet, 1);
  assert.equal(result.pet.lifeStage, engine.LifeStage.Adult);
  assert.equal(result.events.some(event => event.type === 'evolved'), false);
  assert.equal(engine.tickPet(pet, -1).ageMinutes, pet.ageMinutes);
});

test('legacy dead pets can immediately act and interact again', () => {
  const pet = { ...makePet(), isDead: true, health: 0, isSick: true, mood: 'sick' };
  const original = structuredClone(pet);
  for (const action of [engine.feedPet, engine.cleanPet, engine.playWithPet, engine.healPet,
    p => engine.toggleSleep(p, true), p => engine.movePet(p, engine.PetLocation.Home),
    ...Object.values(engine.ActivityType).map(activity => p => engine.performActivity(p, activity)),
    p => engine.tickPet(p, 10)]) {
    const result = action(pet);
    assert.equal(result.isDead, false);
    assert.equal(result.isSick, false);
    assert.equal(result.health, 100);
    assert.ok([engine.PetMood.Neutral, engine.PetMood.Happy].includes(result.mood));
  }
  const [a, b] = engine.interactPets(pet, makePet());
  assert.ok(a.timesPlayed > pet.timesPlayed);
  assert.equal(a.isDead, false);
  assert.equal(b.isDead, false);
  assert.deepEqual(pet, original);
});
