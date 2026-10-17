import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as e from '../dist/index.js';

const comfortFields = ['hunger', 'happiness', 'cleanliness', 'energy'];
const positiveEvents = ['evolved', 'achievementUnlocked', 'autoWoke'];
const make = (species = e.PetSpecies.Cat, personality = e.PetPersonality.Social) => e.createPet('Welcome home', species, personality);
const oldPet = () => ({
  ...make(), hunger: 0, happiness: 0, cleanliness: 0, energy: 0, health: 0,
  mood: 'sick', isSick: true, isDead: true,
  lastUpdated: '2026-01-01T00:00:00.000Z', ageMinutes: 321,
  experience: 123, timesFed: 5, timesCleaned: 6, timesPlayed: 7,
  achievements: ['fed_10', 'never_sick'],
  extended: { hasEverBeenSick: true, custom: { favorite: 'sunbeams' } },
});
function assertComfort(pet) {
  for (const field of comfortFields) assert.ok(pet[field] >= e.COMFORT_BASELINE && pet[field] <= 100, `${field}: ${pet[field]}`);
  assert.equal(pet.health, 100);
  assert.equal(pet.isSick, false);
  assert.equal(pet.isDead, false);
  assert.ok(['happy', 'neutral'].includes(pet.mood), pet.mood);
  assert.equal(pet.achievements.includes('never_sick'), false);
  assert.equal(Object.hasOwn(pet.extended, 'hasEverBeenSick'), false);
}

test('all species, personalities, presets and sleep states welcome days or months away', () => {
  const configs = [e.DEFAULT_PET_CONFIG, e.EASY_MODE, e.NORMAL_MODE, e.HARD_MODE,
    { ...e.NORMAL_MODE, maxDtMinutes: 525600 },
    { ...e.NORMAL_MODE, hungerDecayRate: 0.001, happinessDecayRate: 0.001, cleanlinessDecayRate: 0.001, energyDecayRate: 0.001 }];
  for (const species of Object.values(e.PetSpecies)) {
    for (const personality of Object.values(e.PetPersonality)) {
      for (const config of configs) {
        for (const isSleeping of [false, true]) {
          const initial = { ...make(species, personality), hunger: 100, happiness: 100, cleanliness: 100, energy: 100, isSleeping };
          const original = structuredClone(initial);
          for (const minutes of [0, -1, 3 * 1440, 30 * 1440, 365 * 1440]) {
            const result = e.tickPetWithEvents(initial, minutes, config);
            assertComfort(result.pet);
            assert.ok(result.events.every(event => positiveEvents.includes(event.type)));
            assert.deepEqual(initial, original);
            if (minutes >= 3 * 1440) assert.equal(result.pet.mood, e.PetMood.Neutral);
          }
        }
      }
    }
  }
});

test('frequent ticks and repeated multi-day loads never accumulate harm or care debt', () => {
  let pet = make();
  for (let day = 0; day < 60; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const result = e.tickPetWithEvents(pet, 60);
      assertComfort(result.pet);
      assert.ok(result.events.every(event => positiveEvents.includes(event.type)));
      pet = result.pet;
    }
  }
  assert.equal(pet.lifeStage, e.LifeStage.Elder);
  assert.equal(pet.timesFed + pet.timesPlayed + pet.timesCleaned, 0);
  assert.equal(pet.mood, e.PetMood.Neutral);
  for (let visit = 0; visit < 12; visit++) {
    const now = new Date(Date.parse(pet.lastUpdated) + 30 * 1440 * 60000).toISOString();
    const result = e.loadAndTick(e.serializePet(pet), { now });
    assert.equal(result.success, true);
    pet = result.data;
    assertComfort(pet);
    assert.equal(pet.lifeStage, e.LifeStage.Elder);
  }
});

test('every optional activity remains available at baseline and after a long absence', () => {
  const baseline = e.tickPet(make(), 10080);
  assert.equal(baseline.mood, e.PetMood.Neutral);
  const original = structuredClone(baseline);
  for (const action of [e.feedPet, e.cleanPet, e.playWithPet, e.healPet,
    p => e.playWithPet(p, 100000),
    p => e.toggleSleep(p, true), p => e.toggleSleep(p, false),
    ...Object.values(e.PetLocation).map(location => p => e.movePet(p, location)),
    ...Object.values(e.ActivityType).map(activity => p => e.performActivity(p, activity))]) {
    assertComfort(action(baseline));
    assertComfort(action(oldPet()));
  }
  const [a, b] = e.interactPets(baseline, oldPet());
  assertComfort(a);
  assertComfort(b);
  assert.ok(a.happiness > baseline.happiness);
  assert.ok(b.timesPlayed > 7);
  assert.deepEqual(baseline, original);
  const played = e.playWithPet(baseline);
  assert.ok(played.happiness > baseline.happiness);
  assert.ok(played.experience > baseline.experience);
});

test('all save boundaries upgrade old unhappy/sick/dead states without losing identity or progress', () => {
  for (const mood of ['sad', 'angry', 'sick']) {
    const old = { ...oldPet(), mood };
    const snapshot = structuredClone(old);
    const json = JSON.stringify(old);
    const encoded = Buffer.from(json).toString('base64');
    const results = [e.normalizePet(old), e.clonePet(old), e.deserializePet(json).data,
      e.decodePet(encoded).data, e.deserializePetCollection(`[${json}]`).data[0],
      JSON.parse(e.serializePet(old)), JSON.parse(e.serializePetCollection([old]))[0],
      e.decodePet(e.encodePet(old)).data];
    for (const pet of results) {
      assertComfort(pet);
      for (const field of ['id', 'name', 'species', 'personality', 'lifeStage', 'createdAt', 'lastUpdated',
        'ageMinutes', 'experience', 'timesFed', 'timesCleaned', 'timesPlayed']) assert.deepEqual(pet[field], old[field]);
      assert.deepEqual(pet.extended.custom, old.extended.custom);
      assert.ok(pet.achievements.includes('fed_10'));
      assert.deepEqual(pet.meta, old.meta);
      assert.deepEqual(pet.travelHistory, old.travelHistory);
    }
    assert.deepEqual(old, snapshot);
  }
});

test('future and equal save timestamps still restore legacy wellbeing without time regression', () => {
  const old = oldPet();
  for (const now of ['2025-12-01T00:00:00Z', old.lastUpdated]) {
    const result = e.loadAndTick(JSON.stringify(old), { now });
    assert.equal(result.success, true);
    assertComfort(result.data);
    assert.equal(result.data.lastUpdated, old.lastUpdated);
    assert.equal(result.data.ageMinutes, old.ageMinutes);
  }
  const now = '2026-10-17T00:00:00Z';
  const result = e.loadAndTick(JSON.stringify(old), { now });
  assertComfort(result.data);
  assert.equal(result.data.lastUpdated, now);
  assert.ok(result.data.ageMinutes > old.ageMinutes);
  assert.deepEqual(e.loadAndTick(e.serializePet(result.data), { now }).data, result.data);
});

test('sync, travel and custom version translators cannot restore punitive state', () => {
  const server = e.createServerIdentity('cozy', 'Cozy home');
  const old = oldPet();
  const original = structuredClone(old);
  for (const revision of [0, 1, 2]) {
    const incoming = { ...old, meta: { ...old.meta, revision } };
    const storedPet = { ...old, meta: { ...old.meta, revision: 1 } };
    for (const pet of [e.importPet(incoming, server, { storedPet }).pet,
      e.mergePets(storedPet, incoming), e.mergePets(incoming, storedPet)]) assertComfort(pet);
  }
  for (const pet of [e.recordPetArrival(old, server), e.recordPetDeparture(old, server),
    e.exportPet(old, server), e.importPet(old, server).pet]) assertComfort(pet);
  e.registerVersionTranslator('legacy-cozy-test', e.ENGINE_VERSION, pet => ({ ...pet, health: 0, isSick: true, isDead: true, mood: 'angry', happiness: 0 }));
  assertComfort(e.importPet({ ...old, engineVersion: 'legacy-cozy-test' }, server).pet);
  assert.deepEqual(old, original);
});

test('legacy signatures are verified before migration and changed core data is never kept signed', () => {
  const old = oldPet();
  const signed = { ...old, signature: e.generatePetSignature(old, 'secret') };
  const server = e.createServerIdentity('signed-home', 'Home');
  const imported = e.importPet(signed, server, { signatureSecret: 'secret' });
  assert.equal(imported.tampered, false);
  assertComfort(imported.pet);
  assert.equal(imported.pet.signature, undefined);
  const tampered = e.importPet({ ...signed, timesPlayed: 20 }, server, { signatureSecret: 'secret' });
  assert.equal(tampered.tampered, true);
  assertComfort(tampered.pet);
  assert.equal(e.deserializePet(JSON.stringify(signed)).data.signature, undefined);
  const exported = e.exportPet(imported.pet, server, { signatureSecret: 'secret' });
  assert.equal(e.verifyPetSignature(exported, 'secret'), true);
  assert.equal(e.verifyPetSignature(e.deserializePet(e.serializePet(exported)).data, 'secret'), true);
  assert.equal(e.playWithPet(exported).signature, undefined);
});

test('new public mood vocabulary and emitted events contain no distress states', () => {
  assert.deepEqual(Object.values(e.PetMood).sort(), ['happy', 'neutral']);
  const result = e.tickPetWithEvents({ ...oldPet(), ageMinutes: 20000 }, 1);
  assertComfort(result.pet);
  assert.ok(result.events.some(event => event.type === 'evolved'));
  assert.ok(result.events.every(event => positiveEvents.includes(event.type)));
});
