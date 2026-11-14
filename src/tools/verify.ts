/**
 * Basic verification script to test core functionality.
 * This is a simple smoke test to ensure the engine works correctly.
 */

import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  playWithPet,
  healPet,
  toggleSleep,
  movePet,
  serializePet,
  deserializePet,
  encodePet,
  decodePet,
  PetSpecies,
  PetLocation,
  type Pet,
} from "../engine/index.js";

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    testsPassed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    testsFailed++;
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  assert(actual === expected, `${message} (expected: ${expected}, got: ${actual})`);
}

console.log("🧪 Running Urban Gigaquark Engine Tests\n");

// Test 1: Pet Creation
console.log("Test Suite: Pet Creation");
const pet = createPet("TestPet", PetSpecies.Cat);
assert(pet.name === "TestPet", "Pet name is set correctly");
assert(pet.species === PetSpecies.Cat, "Pet species is set correctly");
assert(pet.ageMinutes === 0, "New pet starts at age 0");
assert(pet.hunger === 50, "New pet starts with hunger 50");
assert(pet.health === 100, "New pet starts with health 100");
console.log("");

// Test 2: Time Simulation
console.log("Test Suite: Time Simulation");
let testPet = createPet("TimePet", PetSpecies.Dog);
const initialHunger = testPet.hunger;
testPet = tickPet(testPet, 60); // 1 hour
assert(testPet.ageMinutes === 60, "Pet age increases correctly");
assert(testPet.hunger === initialHunger, "Comfort remains at its neutral baseline");
assert(testPet.health === 100 && !testPet.isSick && !testPet.isDead, "Time away is safe");
console.log("");

// Test 3: Pet Actions
console.log("Test Suite: Pet Actions");

// Test feeding
let feedPet1 = createPet("FeedPet", PetSpecies.Bird);
feedPet1 = { ...feedPet1, hunger: 30 }; // Set low hunger for testing
const beforeFeed = feedPet1.hunger;
feedPet1 = feedPet(feedPet1);
assert(feedPet1.hunger > beforeFeed, "Feeding increases hunger");
assert(feedPet1.timesFed === 1, "Feed counter increments");

// Test cleaning
let cleanPet1 = createPet("CleanPet", PetSpecies.Bird);
cleanPet1 = { ...cleanPet1, cleanliness: 50 }; // Set low cleanliness for testing
const beforeClean = cleanPet1.cleanliness;
cleanPet1 = cleanPet(cleanPet1);
assert(cleanPet1.cleanliness > beforeClean, "Cleaning increases cleanliness");
assert(cleanPet1.timesCleaned === 1, "Clean counter increments");

// Test playing
let playPet1 = createPet("PlayPet", PetSpecies.Bird);
playPet1 = { ...playPet1, happiness: 50 }; // Set moderate happiness for testing
const beforePlay = playPet1.happiness;
playPet1 = playWithPet(playPet1);
assert(playPet1.happiness > beforePlay, "Playing increases happiness");
assert(playPet1.timesPlayed === 1, "Play counter increments");
console.log("");

// Test 4: Sleep
console.log("Test Suite: Sleep");
testPet = createPet("SleepPet", PetSpecies.Fish);
testPet = toggleSleep(testPet, true);
assert(testPet.isSleeping === true, "Pet can be put to sleep");
testPet = toggleSleep(testPet, false);
assert(testPet.isSleeping === false, "Pet can be woken up");
console.log("");

// Test 5: Legacy wellness compatibility
console.log("Test Suite: Legacy Wellness");
testPet = createPet("HealPet", PetSpecies.Lizard);
testPet.health = 40;
testPet.isSick = true;
testPet = healPet(testPet);
assert(testPet.health > 40, "Old low-health state returns to full wellness");
assert(testPet.isSick === false, "Old sickness state is cleared without treatment requirements");
console.log("");

// Test 6: Location
console.log("Test Suite: Location");
testPet = createPet("LocationPet", PetSpecies.Dog);
testPet = movePet(testPet, PetLocation.Park);
assert(testPet.location === PetLocation.Park, "Pet location can be changed");
console.log("");

// Test 7: Serialization
console.log("Test Suite: Serialization");
testPet = createPet("SerializePet", PetSpecies.Cat);
testPet.hunger = 75;
testPet.happiness = 85;
testPet.ageMinutes = 100;

const serialized = serializePet(testPet);
assert(typeof serialized === "string", "Serialization returns a string");
assert(serialized.length > 0, "Serialized string is not empty");

const deserialized = deserializePet(serialized);
assert(deserialized.success === true, "Deserialization succeeds");
assert(deserialized.data?.name === "SerializePet", "Deserialized pet has correct name");
assert(deserialized.data?.hunger === 75, "Deserialized pet has correct hunger");
assert(deserialized.data?.ageMinutes === 100, "Deserialized pet has correct age");
console.log("");

// Test 8: Base64 Encoding
console.log("Test Suite: Base64 Encoding");
testPet = createPet("EncodePet", PetSpecies.Bird);
const encoded = encodePet(testPet);
assert(typeof encoded === "string", "Encoding returns a string");
assert(encoded.length > 0, "Encoded string is not empty");

const decoded = decodePet(encoded);
assert(decoded.success === true, "Decoding succeeds");
assert(decoded.data?.name === "EncodePet", "Decoded pet has correct name");
assert(decoded.data?.id === testPet.id, "Decoded pet has correct ID");
console.log("");

// Test 9: Invalid Deserialization
console.log("Test Suite: Error Handling");
const invalidJson = deserializePet("invalid json");
assert(invalidJson.success === false, "Invalid JSON fails gracefully");
assert(invalidJson.error !== undefined, "Error message is provided");

const invalidStructure = deserializePet('{"name": "test"}');
assert(invalidStructure.success === false, "Invalid structure fails validation");
console.log("");

// Test 10: Immutability
console.log("Test Suite: Immutability");
const originalPet = createPet("ImmutablePet", PetSpecies.Dog);
const originalId = originalPet.id;
const modifiedPet = feedPet(originalPet);
assert(originalPet.id === originalId, "Original pet is not mutated");
assert(modifiedPet.id === originalId, "Modified pet has same ID");
assert(originalPet.timesFed === 0, "Original pet feed count unchanged");
assert(modifiedPet.timesFed === 1, "New pet has updated feed count");
console.log("");

// Summary
console.log("=".repeat(60));
console.log(`Test Results: ${testsPassed} passed, ${testsFailed} failed`);
console.log("=".repeat(60));

if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log("\n✨ All tests passed! ✨\n");
  process.exit(0);
}
