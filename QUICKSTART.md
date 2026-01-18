# Quick Start Guide

Get up and running with Urban Gigaquark in 5 minutes.

## Installation

```bash
npm install urban-gigaquark
```

## Basic Usage

```typescript
import { createPet, tickPet, feedPet, PetSpecies } from 'urban-gigaquark';

// 1. Create a pet
let myPet = createPet("Buddy", PetSpecies.Dog);

// 2. Simulate time passing (30 minutes)
myPet = tickPet(myPet, 30);

// 3. Perform actions
myPet = feedPet(myPet);

// 4. Check status
console.log(`${myPet.name} is ${myPet.mood} (health: ${myPet.health})`);
```

## Save & Load

```typescript
import { serializePet, deserializePet } from 'urban-gigaquark';

// Save to localStorage
localStorage.setItem('pet', serializePet(myPet));

// Load from localStorage
const result = deserializePet(localStorage.getItem('pet'));
if (result.success) {
  myPet = result.data;
}
```

## QR Code Sync

```typescript
import { encodePet, decodePet } from 'urban-gigaquark';

// Export for QR code
const qrData = encodePet(myPet);
// Generate QR from qrData...

// Import from QR code
const result = decodePet(scannedData);
if (result.success) {
  myPet = result.data;
}
```

## Pet Stats (0-100 scale)

- **Hunger**: 0 = starving, 100 = full
- **Happiness**: 0 = miserable, 100 = ecstatic
- **Cleanliness**: 0 = filthy, 100 = pristine
- **Health**: 0 = critical, 100 = perfect
- **Energy**: 0 = exhausted, 100 = energized

## Available Actions

```typescript
import {
  feedPet,      // +30 hunger, +5 happiness
  cleanPet,     // +40 cleanliness, +3 happiness
  playWithPet,  // +20 happiness, -10 energy
  healPet,      // +50 health, cure sickness
  toggleSleep,  // Put to sleep or wake up
  movePet,      // Change location
} from 'urban-gigaquark';
```

## Time-Based Updates

```typescript
function gameLoop() {
  const now = Date.now();
  const elapsed = (now - lastUpdate) / (1000 * 60); // minutes
  
  myPet = tickPet(myPet, elapsed);
  lastUpdate = now;
  
  updateUI(myPet);
}

setInterval(gameLoop, 1000); // Update every second
```

## Life Stages

Pets evolve through stages based on age:
- Egg → Baby → Child → Teen → Adult → Elder

Default: 1440 minutes (24 hours) per stage

## More Info

- See [README.md](README.md) for full documentation
- See [EXAMPLES.md](EXAMPLES.md) for integration patterns
- Run `npm run simulate` to see a demo
- Run `npm run verify` to run tests
