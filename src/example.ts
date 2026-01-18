/**
 * Example usage of the Virtual Pet Engine
 * This demonstrates how to use the engine in both Node.js and browser contexts
 */

import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  serializePet,
  deserializePet,
  type Pet,
} from './index.js';

console.log('=== Virtual Pet Engine Demo ===\n');

// Create a new pet
let myPet = createPet('Buddy');
console.log('1. Created a new pet:', myPet.name);
console.log('   Initial state:', {
  hunger: myPet.hunger,
  cleanliness: myPet.cleanliness,
  happiness: myPet.happiness,
  age: myPet.age,
});

// Simulate 10 seconds passing
console.log('\n2. Simulating 10 seconds...');
myPet = tickPet(myPet, 10);
console.log('   After 10 seconds:', {
  hunger: myPet.hunger.toFixed(1),
  cleanliness: myPet.cleanliness.toFixed(1),
  happiness: myPet.happiness.toFixed(1),
  age: myPet.age,
});

// Feed the pet
console.log('\n3. Feeding the pet...');
myPet = feedPet(myPet);
console.log('   After feeding:', {
  hunger: myPet.hunger.toFixed(1),
  happiness: myPet.happiness.toFixed(1),
});

// Clean the pet
console.log('\n4. Cleaning the pet...');
myPet = cleanPet(myPet);
console.log('   After cleaning:', {
  cleanliness: myPet.cleanliness.toFixed(1),
  happiness: myPet.happiness.toFixed(1),
});

// Serialize to JSON (for saving)
console.log('\n5. Serializing pet to JSON...');
const savedData = serializePet(myPet);
console.log('   Saved data:', savedData);

// Deserialize from JSON (for loading)
console.log('\n6. Deserializing pet from JSON...');
const loadedPet = deserializePet(savedData);
console.log('   Loaded pet:', loadedPet.name);
console.log('   State matches:', JSON.stringify(loadedPet) === JSON.stringify(myPet));

// Demonstrate immutability
console.log('\n7. Demonstrating immutability...');
const petBefore = createPet('Test');
const petAfter = tickPet(petBefore, 5);
console.log('   Original pet age:', petBefore.age);
console.log('   Updated pet age:', petAfter.age);
console.log('   Original unchanged:', petBefore.age === 0);

console.log('\n=== Demo Complete ===');
