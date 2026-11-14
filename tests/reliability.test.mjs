import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as e from '../dist/index.js';
const make = () => e.createPet('猫 Buddy 🐾', e.PetSpecies.Cat, e.PetPersonality.Social);
const config = { ...e.NORMAL_MODE };
const saved = () => ({ ...make(), lastUpdated: '2026-01-01T00:00:00.000Z' });

test('creation validates runtime names and species', () => {
  for (const name of ['', '  ', null, 12, {}]) assert.throws(() => e.createPet(name, e.PetSpecies.Cat));
  for (const species of ['', 'wolf', null, 42]) assert.throws(() => e.createPet('Pet', species));
});

test('actions validate amounts, preserve inputs, and restore legacy wellbeing', () => {
  for (const action of [e.feedPet, e.cleanPet, e.playWithPet, e.healPet]) {
    const pet = { ...make(), health: 20, isSick: true };
    const original = structuredClone(pet);
    for (const amount of [NaN, Infinity, -Infinity, -1]) assert.throws(() => action(pet, amount), /finite and nonnegative/);
    const result = action(pet, 1000);
    for (const stat of ['hunger', 'happiness', 'cleanliness', 'health', 'energy']) assert.ok(result[stat] >= 0 && result[stat] <= 100);
    assert.deepEqual(pet, original);
    const dead = { ...pet, isDead: true };
    assert.throws(() => action(dead, NaN), /finite and nonnegative/);
    assert.equal(action(dead).isDead, false);
  }
  const pet = { ...make(), hunger: 10, cleanliness: 10, happiness: 10, health: 10, isSick: true };
  assert.ok(e.feedPet(pet).hunger > 10);
  assert.ok(e.cleanPet(pet).cleanliness > 10);
  assert.ok(e.playWithPet(pet).happiness > 10);
  assert.equal(e.healPet(pet).isSick, false);
});

test('tick validates configuration and bounds elapsed time', () => {
  const pet = make();
  for (const key of Object.keys(config).filter(key => key !== 'maxDtMinutes')) {
    for (const value of [0, -1, NaN, Infinity]) assert.throws(() => e.tickPet(pet, 1, { ...config, [key]: value }), /positive/);
  }
  for (const value of [-1, NaN, Infinity]) assert.throws(() => e.tickPet(pet, 1, { ...config, maxDtMinutes: value }), /nonnegative/);
  assert.equal(e.tickPet(pet, -2).ageMinutes, 0);
  assert.equal(e.tickPet(pet, 0).ageMinutes, 0);
  assert.equal(e.tickPet(pet, 100, { ...config, maxDtMinutes: 0 }).ageMinutes, 0);
  assert.equal(e.tickPet(pet, 10000, { ...config, maxDtMinutes: 3 }).ageMinutes, 3);
  const result = e.tickPet({ ...pet, hunger: 0, happiness: 0, cleanliness: 0, health: 0, energy: 0 }, 1);
  assert.equal(result.isDead, false);
  for (const stat of ['hunger', 'happiness', 'cleanliness', 'health', 'energy']) assert.ok(Number.isFinite(result[stat]) && result[stat] >= 0);
  assert.equal(e.tickPet({ ...pet, ageMinutes: Number.MAX_SAFE_INTEGER }, 1).lifeStage, e.LifeStage.Elder);
});

test('achievements occur once and time never emits adverse events', () => {
  const pet = { ...make(), timesFed: 99 };
  const fed = e.feedPet(pet);
  assert.ok(fed.achievements.includes('fed_100'));
  assert.equal(e.feedPet(fed).achievements.filter(id => id === 'fed_100').length, 1);
  const dying = e.tickPetWithEvents({ ...make(), health: 0, hunger: 0 }, 1);
  assert.equal(dying.events.some(event => ['died', 'becameSick', 'lowStat'].includes(event.type)), false);
  assert.deepEqual(e.tickPetWithEvents(dying.pet, 10).events, []);
});

test('serialization preserves Unicode and legacy defaults and rejects corrupt saves', () => {
  const pet = make();
  assert.deepEqual(e.deserializePet(e.serializePet(pet)).data, e.normalizePet(pet));
  assert.deepEqual(e.decodePet(e.encodePet(pet)).data, e.normalizePet(pet));
  assert.equal(e.deserializePetCollection(e.serializePetCollection([pet])).data.length, 1);
  const { achievements, travelHistory, meta, extended, engineVersion, personality, isDead, ...legacy } = pet;
  const result = e.deserializePet(JSON.stringify(legacy));
  assert.equal(result.success, true);
  assert.deepEqual(result.data.achievements, []);
  assert.equal(result.data.isDead, false);
  for (const change of [{ id: '' }, { name: ' ' }, { hunger: 101 }, { energy: -1 }, { experience: -1 },
    { ageMinutes: -1 }, { lastUpdated: 'bad' }, { createdAt: '' }, { meta: { revision: 0.5, lastSourceId: 'x' } },
    { meta: { revision: -1, lastSourceId: 'x' } }, { meta: { revision: 1, lastSourceId: '' } },
    { travelHistory: [{ serverId: '', arrivalTimestamp: 'bad', engineVersion: '1' }] }]) {
    const json = JSON.stringify({ ...pet, ...change });
    assert.equal(e.deserializePet(json).success, false, json);
    assert.equal(e.deserializePetCollection(`[${json}]`).success, false);
  }
  assert.equal(e.deserializePet(e.serializePet(pet).replace('"ageMinutes":0', '"ageMinutes":1e999')).success, false);
  for (const json of ['{', 'null', '[]']) assert.equal(e.deserializePet(json).success, false);
  assert.equal(e.decodePet('not a save').success, false);
});

test('clone deeply isolates extension JSON and other mutable fields', () => {
  const pet = { ...make(), extended: { nested: { array: [{ value: 1 }] } }, travelHistory: [{ serverId: 'a', arrivalTimestamp: '2026-01-01T00:00:00Z', engineVersion: '1' }] };
  const clone = e.clonePet(pet);
  clone.extended.nested.array[0].value = 2;
  clone.travelHistory[0].serverId = 'b';
  clone.meta.revision = 20;
  clone.achievements.push('x');
  assert.equal(pet.extended.nested.array[0].value, 1);
  assert.equal(pet.travelHistory[0].serverId, 'a');
  assert.equal(pet.meta.revision, 0);
  assert.deepEqual(pet.achievements, []);
});

test('sync preserves revision policy and documents local winner on exact ties', () => {
  const pet = make();
  const server = e.createServerIdentity('hub', 'Hub');
  const newer = { ...pet, hunger: 20, meta: { ...pet.meta, revision: 3 } };
  assert.equal(e.importPet(newer, server, { storedPet: pet }).replaced, true);
  assert.equal(e.importPet(pet, server, { storedPet: newer }).ignored, true);
  assert.equal(e.importPet(pet, server, { storedPet: pet }).merged, false);
  const conflicting = { ...pet, hunger: 10, achievements: ['remote'], signature: 'old' };
  const merged = e.mergePets(pet, conflicting);
  assert.equal(merged.hunger, pet.hunger);
  assert.ok(merged.achievements.includes('remote'));
  assert.equal(merged.meta.revision, 1);
  assert.equal(merged.signature, undefined);
  const maxRevisionPet = { ...pet, meta: { ...pet.meta, revision: Number.MAX_SAFE_INTEGER } };
  const maxRevisionConflict = { ...maxRevisionPet, name: 'Remote' };
  const maxRevisionMerged = e.mergePets(maxRevisionPet, maxRevisionConflict);
  assert.equal(maxRevisionMerged.meta.revision, Number.MAX_SAFE_INTEGER);
  assert.equal(maxRevisionMerged.meta.lastSourceId, 'merge');
  const older = { ...maxRevisionMerged, name: 'Older', meta: { ...maxRevisionMerged.meta, revision: Number.MAX_SAFE_INTEGER - 1 } };
  assert.equal(e.mergePets(maxRevisionMerged, older).name, maxRevisionMerged.name);
  assert.equal(e.importPet(conflicting, server, { storedPet: pet }).merged, true);
  const other = { ...pet, id: 'other' };
  assert.throws(() => e.mergePets(pet, other), /different ID/);
  assert.throws(() => e.importPet(other, server, { storedPet: pet }), /different ID/);
  const signed = { ...pet, signature: e.generatePetSignature(pet, 'secret') };
  assert.equal(e.importPet({ ...signed, hunger: 1 }, server, { signatureSecret: 'secret' }).tampered, true);
});

test('repeated scans upsert one pet without repeated arrival or revision changes', () => {
  const incoming = make();
  const server = e.createServerIdentity('hub', 'Hub');
  const pets = new Map();
  for (let i = 0; i < 3; i++) {
    const result = e.importPet(incoming, server, { storedPet: pets.get(incoming.id), arrivalTimestamp: `2026-01-0${i + 1}T00:00:00Z` });
    pets.set(result.pet.id, result.pet);
  }
  assert.equal(pets.size, 1);
  assert.equal(pets.get(incoming.id).travelHistory.length, 1);
  assert.equal(pets.get(incoming.id).meta.revision, 1);
});

test('loadAndTick uses supplied clock once, caps gaps, preserves future timestamps and restores legacy saves', () => {
  const pet = saved();
  const now = '2026-01-01T00:10:00.000Z';
  const loaded = e.loadAndTick(e.serializePet(pet), { now });
  assert.equal(loaded.success, true);
  assert.equal(loaded.data.ageMinutes, 10);
  assert.equal(loaded.data.lastUpdated, now);
  assert.deepEqual(e.loadAndTick(e.serializePet(loaded.data), { now }).data, loaded.data);
  const capped = e.loadAndTick(e.serializePet(pet), { now, config: { ...config, maxDtMinutes: 2 } }).data;
  assert.equal(capped.ageMinutes, 2);
  assert.equal(capped.lastUpdated, now);
  for (const clock of [pet.lastUpdated, '2025-12-31T23:00:00Z']) assert.equal(e.loadAndTick(e.serializePet(pet), { now: clock }).data.lastUpdated, pet.lastUpdated);
  const dead = { ...pet, isDead: true, health: 0 };
  const restored = e.loadAndTick(JSON.stringify(dead), { now }).data;
  assert.equal(restored.isDead, false);
  assert.equal(restored.health, 100);
  assert.equal(restored.ageMinutes, 10);
  assert.equal(e.loadAndTick('{}', { now }).success, false);
  assert.equal(e.loadAndTick(e.serializePet(pet), { now: 'bad' }).success, false);
  assert.equal(e.loadAndTick(e.serializePet(pet), { now, config: { ...config, hungerDecayRate: 0 } }).success, false);
  const zeroCap = e.loadAndTick(e.serializePet(pet), { now, config: { ...config, maxDtMinutes: 0 } }).data;
  assert.equal(zeroCap.ageMinutes, 0);
  assert.equal(zeroCap.lastUpdated, now);
});

test('species and personalities shape optional bonuses while growth has no care gate', () => {
  const pet = { ...make(), hunger: 100 };
  const dog = e.tickPet({ ...pet, species: e.PetSpecies.Dog }, 10);
  const lizard = e.tickPet({ ...pet, species: e.PetSpecies.Lizard }, 10);
  assert.ok(dog.hunger < lizard.hunger);
  const energetic = e.tickPet({ ...pet, personality: e.PetPersonality.Energetic }, 10);
  const lazy = e.tickPet({ ...pet, personality: e.PetPersonality.Lazy }, 10);
  assert.ok(energetic.energy < lazy.energy);
  const original = structuredClone(pet);
  for (const activity of Object.values(e.ActivityType)) {
    const result = e.performActivity({ ...pet, energy: 80 }, activity);
    assert.ok(result.experience >= pet.experience);
    if (activity === e.ActivityType.Nap) assert.ok(result.energy > 80);
    else assert.ok(result.energy < 80);
  }
  assert.deepEqual(pet, original);
  const old = { ...pet, ageMinutes: 20000, experience: 0 };
  assert.equal(e.tickPet(old, 0).lifeStage, e.LifeStage.Elder);
  const elder = e.tickPetWithEvents({ ...old, experience: 10000 }, 0);
  assert.equal(elder.pet.lifeStage, e.LifeStage.Elder);
  assert.ok(elder.pet.achievements.includes('elder'));
  assert.equal(elder.pet.achievements.includes('never_sick'), false);
  assert.ok(elder.events.some(event => event.type === 'evolved'));
});
