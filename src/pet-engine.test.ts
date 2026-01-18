/**
 * Tests for the Virtual Pet Engine
 * Uses Node.js built-in test runner
 */

import { describe, test } from 'node:test';
import assert from 'node:assert';
import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  serializePet,
  deserializePet,
  DEFAULT_PET_CONFIG,
  type Pet,
} from './pet-engine.js';

describe('Pet Engine', () => {
  describe('createPet', () => {
    test('creates a pet with default values', () => {
      const pet = createPet('Fluffy');
      
      assert.strictEqual(pet.name, 'Fluffy');
      assert.ok(pet.id);
      assert.strictEqual(pet.hunger, 30);
      assert.strictEqual(pet.cleanliness, 80);
      assert.strictEqual(pet.happiness, 70);
      assert.strictEqual(pet.age, 0);
      assert.ok(pet.createdAt > 0);
      assert.ok(pet.lastUpdated > 0);
    });

    test('creates a pet with custom id', () => {
      const pet = createPet('Buddy', 'custom-id-123');
      
      assert.strictEqual(pet.id, 'custom-id-123');
      assert.strictEqual(pet.name, 'Buddy');
    });

    test('creates different ids for different pets', () => {
      const pet1 = createPet('Pet1');
      const pet2 = createPet('Pet2');
      
      assert.notStrictEqual(pet1.id, pet2.id);
    });
  });

  describe('tickPet', () => {
    test('increases hunger over time', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 10); // 10 seconds
      
      assert.ok(updatedPet.hunger > pet.hunger);
      assert.strictEqual(updatedPet.hunger, pet.hunger + DEFAULT_PET_CONFIG.hungerRate * 10);
    });

    test('decreases cleanliness over time', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 10); // 10 seconds
      
      assert.ok(updatedPet.cleanliness < pet.cleanliness);
      assert.strictEqual(
        updatedPet.cleanliness,
        pet.cleanliness - DEFAULT_PET_CONFIG.cleanlinessRate * 10
      );
    });

    test('updates age', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 5);
      
      assert.strictEqual(updatedPet.age, 5);
    });

    test('clamps hunger at 100', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 1000); // Very long time
      
      assert.strictEqual(updatedPet.hunger, 100);
    });

    test('clamps cleanliness at 0', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 1000); // Very long time
      
      assert.strictEqual(updatedPet.cleanliness, 0);
    });

    test('updates happiness based on hunger and cleanliness', () => {
      const pet = createPet('Test');
      const updatedPet = tickPet(pet, 10);
      
      // Happiness should be calculated from hunger and cleanliness
      assert.ok(typeof updatedPet.happiness === 'number');
      assert.ok(updatedPet.happiness >= 0 && updatedPet.happiness <= 100);
    });

    test('does not mutate original pet (immutable)', () => {
      const pet = createPet('Test');
      const originalHunger = pet.hunger;
      const originalCleanliness = pet.cleanliness;
      
      tickPet(pet, 10);
      
      assert.strictEqual(pet.hunger, originalHunger);
      assert.strictEqual(pet.cleanliness, originalCleanliness);
    });

    test('updates lastUpdated timestamp', () => {
      const pet = createPet('Test');
      const originalLastUpdated = pet.lastUpdated;
      
      // Wait a bit to ensure timestamp changes
      const updatedPet = tickPet(pet, 1);
      
      assert.ok(updatedPet.lastUpdated >= originalLastUpdated);
    });
  });

  describe('feedPet', () => {
    test('decreases hunger', () => {
      const pet = createPet('Test');
      const fedPet = feedPet(pet);
      
      assert.ok(fedPet.hunger < pet.hunger);
      assert.strictEqual(fedPet.hunger, pet.hunger - DEFAULT_PET_CONFIG.feedAmount);
    });

    test('clamps hunger at 0', () => {
      const pet = createPet('Test');
      const fedPet1 = feedPet(pet);
      const fedPet2 = feedPet(fedPet1);
      const fedPet3 = feedPet(fedPet2);
      
      assert.strictEqual(fedPet3.hunger, 0);
    });

    test('increases happiness when fed', () => {
      let pet = createPet('Test');
      // Make pet very hungry first
      pet = tickPet(pet, 50);
      
      const fedPet = feedPet(pet);
      
      assert.ok(fedPet.happiness > pet.happiness);
    });

    test('does not mutate original pet (immutable)', () => {
      const pet = createPet('Test');
      const originalHunger = pet.hunger;
      
      feedPet(pet);
      
      assert.strictEqual(pet.hunger, originalHunger);
    });

    test('preserves other properties', () => {
      const pet = createPet('Test');
      const fedPet = feedPet(pet);
      
      assert.strictEqual(fedPet.id, pet.id);
      assert.strictEqual(fedPet.name, pet.name);
      assert.strictEqual(fedPet.age, pet.age);
      assert.strictEqual(fedPet.cleanliness, pet.cleanliness);
    });
  });

  describe('cleanPet', () => {
    test('increases cleanliness', () => {
      const pet = createPet('Test');
      const cleanedPet = cleanPet(pet);
      
      assert.ok(cleanedPet.cleanliness > pet.cleanliness);
      // Cleanliness gets clamped at 100
      const expectedCleanliness = Math.min(
        100,
        pet.cleanliness + DEFAULT_PET_CONFIG.cleanAmount
      );
      assert.strictEqual(cleanedPet.cleanliness, expectedCleanliness);
    });

    test('clamps cleanliness at 100', () => {
      const pet = createPet('Test');
      const cleanedPet1 = cleanPet(pet);
      const cleanedPet2 = cleanPet(cleanedPet1);
      
      assert.strictEqual(cleanedPet2.cleanliness, 100);
    });

    test('increases happiness when cleaned', () => {
      let pet = createPet('Test');
      // Make pet dirty first
      pet = tickPet(pet, 100);
      
      const cleanedPet = cleanPet(pet);
      
      assert.ok(cleanedPet.happiness > pet.happiness);
    });

    test('does not mutate original pet (immutable)', () => {
      const pet = createPet('Test');
      const originalCleanliness = pet.cleanliness;
      
      cleanPet(pet);
      
      assert.strictEqual(pet.cleanliness, originalCleanliness);
    });

    test('preserves other properties', () => {
      const pet = createPet('Test');
      const cleanedPet = cleanPet(pet);
      
      assert.strictEqual(cleanedPet.id, pet.id);
      assert.strictEqual(cleanedPet.name, pet.name);
      assert.strictEqual(cleanedPet.age, pet.age);
      assert.strictEqual(cleanedPet.hunger, pet.hunger);
    });
  });

  describe('serializePet and deserializePet', () => {
    test('serializes pet to JSON string', () => {
      const pet = createPet('Test');
      const json = serializePet(pet);
      
      assert.strictEqual(typeof json, 'string');
      assert.ok(json.includes('"name":"Test"'));
    });

    test('deserializes JSON string to pet', () => {
      const pet = createPet('Test', 'test-id');
      const json = serializePet(pet);
      const deserialized = deserializePet(json);
      
      assert.deepStrictEqual(deserialized, pet);
    });

    test('round-trip preserves all data', () => {
      const original = createPet('Fluffy', 'abc123');
      const updated = tickPet(original, 10);
      const fed = feedPet(updated);
      const cleaned = cleanPet(fed);
      
      const json = serializePet(cleaned);
      const restored = deserializePet(json);
      
      assert.deepStrictEqual(restored, cleaned);
    });

    test('throws error for invalid JSON', () => {
      assert.throws(() => {
        deserializePet('not valid json');
      }, /JSON/);
    });

    test('throws error for missing required fields', () => {
      assert.throws(() => {
        deserializePet('{"name":"Test"}');
      }, /Missing required field/);
    });

    test('throws error for invalid field types', () => {
      const invalidJson = JSON.stringify({
        id: 'test',
        name: 'Test',
        hunger: 'not a number', // Invalid type
        cleanliness: 50,
        happiness: 50,
        age: 0,
        createdAt: 123456,
        lastUpdated: 123456,
      });
      
      assert.throws(() => {
        deserializePet(invalidJson);
      }, /must be a number/);
    });

    test('serialized data is JSON-safe', () => {
      const pet = createPet('Test');
      const json = serializePet(pet);
      const parsed = JSON.parse(json);
      
      // Verify all values are JSON-safe types
      assert.strictEqual(typeof parsed.id, 'string');
      assert.strictEqual(typeof parsed.name, 'string');
      assert.strictEqual(typeof parsed.hunger, 'number');
      assert.strictEqual(typeof parsed.cleanliness, 'number');
      assert.strictEqual(typeof parsed.happiness, 'number');
      assert.strictEqual(typeof parsed.age, 'number');
      assert.strictEqual(typeof parsed.createdAt, 'number');
      assert.strictEqual(typeof parsed.lastUpdated, 'number');
    });
  });

  describe('Integration scenarios', () => {
    test('complete pet lifecycle', () => {
      // Create a new pet
      let pet = createPet('Lucky');
      assert.strictEqual(pet.name, 'Lucky');
      
      // Simulate 5 seconds passing
      pet = tickPet(pet, 5);
      assert.strictEqual(pet.age, 5);
      
      // Feed the pet
      const hungerBefore = pet.hunger;
      pet = feedPet(pet);
      assert.ok(pet.hunger < hungerBefore);
      
      // Clean the pet
      const cleanlinessBefore = pet.cleanliness;
      pet = cleanPet(pet);
      assert.ok(pet.cleanliness > cleanlinessBefore);
      
      // Save to JSON
      const json = serializePet(pet);
      
      // Restore from JSON
      const restored = deserializePet(json);
      assert.deepStrictEqual(restored, pet);
    });

    test('pet gets unhappy when neglected', () => {
      let pet = createPet('Sad');
      const initialHappiness = pet.happiness;
      
      // Neglect the pet for a long time
      pet = tickPet(pet, 200);
      
      // Should be less happy due to hunger and dirtiness
      assert.ok(pet.happiness < initialHappiness);
    });

    test('pet gets happy when cared for', () => {
      let pet = createPet('Happy');
      
      // Neglect the pet
      pet = tickPet(pet, 100);
      const unhappyLevel = pet.happiness;
      
      // Take care of the pet
      pet = feedPet(pet);
      pet = cleanPet(pet);
      
      // Should be happier now
      assert.ok(pet.happiness > unhappyLevel);
    });
  });
});
