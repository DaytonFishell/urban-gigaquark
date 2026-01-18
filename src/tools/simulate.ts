/**
 * Pet simulation tool for testing the engine.
 * Demonstrates creating pets, simulating time, and performing actions.
 */

import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  playWithPet,
  toggleSleep,
  healPet,
  serializePet,
  deserializePet,
  encodePet,
  decodePet,
  PetSpecies,
} from "../engine/index.js";
import type { Pet } from "../engine/index.js";

/**
 * Pretty prints a pet's current state.
 */
function printPetStatus(pet: Pet): void {
  console.log("\n" + "=".repeat(60));
  console.log(`🐾 ${pet.name} the ${pet.species}`);
  console.log("=".repeat(60));
  console.log(`ID: ${pet.id}`);
  console.log(`Life Stage: ${pet.lifeStage} | Age: ${pet.ageMinutes.toFixed(0)} minutes`);
  console.log(`Location: ${pet.location} | Mood: ${pet.mood}`);
  console.log(`Sleeping: ${pet.isSleeping ? "Yes" : "No"} | Sick: ${pet.isSick ? "Yes" : "No"}`);
  console.log("\nStats:");
  console.log(`  Hunger:      ${"█".repeat(Math.floor(pet.hunger / 5))}${"░".repeat(20 - Math.floor(pet.hunger / 5))} ${pet.hunger.toFixed(1)}/100`);
  console.log(`  Happiness:   ${"█".repeat(Math.floor(pet.happiness / 5))}${"░".repeat(20 - Math.floor(pet.happiness / 5))} ${pet.happiness.toFixed(1)}/100`);
  console.log(`  Cleanliness: ${"█".repeat(Math.floor(pet.cleanliness / 5))}${"░".repeat(20 - Math.floor(pet.cleanliness / 5))} ${pet.cleanliness.toFixed(1)}/100`);
  console.log(`  Health:      ${"█".repeat(Math.floor(pet.health / 5))}${"░".repeat(20 - Math.floor(pet.health / 5))} ${pet.health.toFixed(1)}/100`);
  console.log(`  Energy:      ${"█".repeat(Math.floor(pet.energy / 5))}${"░".repeat(20 - Math.floor(pet.energy / 5))} ${pet.energy.toFixed(1)}/100`);
  console.log(`\nExperience: ${pet.experience} XP`);
  console.log(`Actions: Fed ${pet.timesFed}x | Cleaned ${pet.timesCleaned}x | Played ${pet.timesPlayed}x`);
  console.log(`Last Updated: ${new Date(pet.lastUpdated).toLocaleString()}`);
  console.log("=".repeat(60) + "\n");
}

/**
 * Simulates a day in the life of a pet.
 */
function simulateDay(): void {
  console.log("🌟 Urban Gigaquark Pet Simulation 🌟\n");

  // Create a new pet
  let myPet = createPet("Sparky", PetSpecies.Dog);
  console.log("Created a new pet!");
  printPetStatus(myPet);

  // Simulate 1 hour passing
  console.log("⏰ Simulating 1 hour passing...");
  myPet = tickPet(myPet, 60);
  printPetStatus(myPet);

  // Feed the pet
  console.log("🍖 Feeding Sparky...");
  myPet = feedPet(myPet);
  printPetStatus(myPet);

  // Play with the pet
  console.log("🎾 Playing with Sparky...");
  myPet = playWithPet(myPet);
  printPetStatus(myPet);

  // Simulate 2 more hours
  console.log("⏰ Simulating 2 more hours...");
  myPet = tickPet(myPet, 120);
  printPetStatus(myPet);

  // Clean the pet
  console.log("🛁 Giving Sparky a bath...");
  myPet = cleanPet(myPet);
  printPetStatus(myPet);

  // Simulate 4 hours
  console.log("⏰ Simulating 4 hours (pet getting tired)...");
  myPet = tickPet(myPet, 240);
  printPetStatus(myPet);

  // Put pet to sleep
  console.log("😴 Putting Sparky to bed...");
  myPet = toggleSleep(myPet, true);
  printPetStatus(myPet);

  // Simulate sleeping for 6 hours
  console.log("⏰ Simulating 6 hours of sleep...");
  myPet = tickPet(myPet, 360);
  printPetStatus(myPet);

  // Wake up the pet
  console.log("☀️ Waking Sparky up...");
  myPet = toggleSleep(myPet, false);
  printPetStatus(myPet);

  // Test serialization
  console.log("\n📦 Testing Serialization...");
  const serialized = serializePet(myPet, true);
  console.log("Pet serialized to JSON:");
  console.log(serialized.substring(0, 200) + "...\n");

  // Test deserialization
  console.log("📦 Testing Deserialization...");
  const deserialized = deserializePet(serialized);
  if (deserialized.success && deserialized.data) {
    console.log("✅ Successfully deserialized pet!");
    console.log(`Pet name matches: ${deserialized.data.name === myPet.name}`);
    console.log(`Pet stats match: ${deserialized.data.hunger === myPet.hunger}\n`);
  } else {
    console.log(`❌ Deserialization failed: ${deserialized.error}\n`);
  }

  // Test encoding (for QR codes)
  console.log("🔐 Testing Base64 Encoding...");
  const encoded = encodePet(myPet);
  console.log(`Encoded length: ${encoded.length} characters`);
  console.log(`First 100 chars: ${encoded.substring(0, 100)}...\n`);

  // Test decoding
  console.log("🔓 Testing Base64 Decoding...");
  const decoded = decodePet(encoded);
  if (decoded.success && decoded.data) {
    console.log("✅ Successfully decoded pet!");
    console.log(`Pet ID matches: ${decoded.data.id === myPet.id}\n`);
  } else {
    console.log(`❌ Decoding failed: ${decoded.error}\n`);
  }

  // Simulate neglect
  console.log("⚠️ Simulating 12 hours of neglect...");
  myPet = tickPet(myPet, 720);
  printPetStatus(myPet);

  if (myPet.isSick) {
    console.log("💊 Pet is sick! Healing...");
    myPet = healPet(myPet, 60);
    printPetStatus(myPet);
  }

  // Final stats
  console.log("\n✨ Simulation Complete! ✨");
  console.log(`Final pet age: ${myPet.ageMinutes} minutes (${(myPet.ageMinutes / 60).toFixed(2)} hours)`);
  console.log(`Total actions: ${myPet.timesFed + myPet.timesCleaned + myPet.timesPlayed}`);
  console.log(`Experience earned: ${myPet.experience} XP\n`);
}

// Run the simulation
simulateDay();
