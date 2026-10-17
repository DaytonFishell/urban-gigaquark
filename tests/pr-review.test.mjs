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

test('cloning preserves personality and death without sharing mutable collections', () => {
  const pet = { ...makePet(), isDead: true };
  const clone = engine.clonePet(pet);
  assert.equal(clone.personality, pet.personality);
  assert.equal(clone.isDead, true);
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

test('equal-revision conflicts detect personality-only and death-only changes', () => {
  const pet = makePet();
  for (const change of [{ personality: engine.PetPersonality.Lazy }, { isDead: true }]) {
    const incoming = { ...pet, ...change, lastUpdated: pet.lastUpdated };
    const result = engine.importPet(incoming, engine.createServerIdentity('test', 'Test'), { storedPet: pet });
    assert.equal(result.merged, true);
    assert.equal(result.pet.meta.lastSourceId, 'merge');
    assert.equal(engine.mergePets(incoming, pet).isDead, incoming.isDead);
    assert.equal(engine.mergePets(incoming, pet).personality, incoming.personality);
  }
});

test('negative partner moods reduce happiness and positive moods increase it', () => {
  const pet = makePet();
  for (const mood of [engine.PetMood.Angry, engine.PetMood.Sick]) {
    assert.ok(engine.interactPets(pet, { ...pet, mood })[0].happiness < pet.happiness);
  }
  assert.ok(engine.interactPets(pet, { ...pet, mood: engine.PetMood.Happy })[0].happiness > pet.happiness);
});

test('auto-wake applies awake decay for remaining tick time', () => {
  const pet = { ...makePet(), isSleeping: true, energy: 99 };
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

test('dead pets cannot act or interact', () => {
  const pet = { ...makePet(), isDead: true, health: 0 };
  for (const action of [engine.feedPet, engine.cleanPet, engine.playWithPet, engine.healPet,
    p => engine.toggleSleep(p, true), p => engine.movePet(p, engine.PetLocation.Home),
    ...Object.values(engine.ActivityType).map(activity => p => engine.performActivity(p, activity)),
    p => engine.tickPet(p, 10)]) assert.equal(action(pet), pet);
  const living = makePet();
  assert.deepEqual(engine.interactPets(pet, living), [pet, living]);
  assert.deepEqual(engine.interactPets(living, pet), [living, pet]);
});
