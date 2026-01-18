# urban-gigaquark

A platform-agnostic, offline-first virtual pet engine with TypeScript.

## Overview

Urban Gigaquark is a modern Tamagotchi-style virtual pet engine designed to be reusable across different platforms (browser, Node.js, mobile apps). The core engine is implemented as pure TypeScript functions with no framework dependencies, making it easy to integrate into any JavaScript/TypeScript project.

### Key Features

- **Platform-Agnostic**: Works in Node.js, browsers, and any JavaScript runtime
- **Pure Functions**: All game logic is implemented as pure, side-effect-free functions
- **Offline-First**: No internet required; designed for local-first synchronization
- **Type-Safe**: Full TypeScript with explicit types and interfaces
- **JSON Serialization**: Easy save/load with JSON and base64 encoding for QR codes
- **Immutable Updates**: Functions return new state objects instead of mutating

## Project Structure

```
urban-gigaquark/
├── src/
│   ├── engine/           # Core pet engine (pure logic)
│   │   ├── types.ts      # Type definitions and enums
│   │   ├── pet.ts        # Pet creation and simulation functions
│   │   ├── serialization.ts  # JSON and base64 utilities
│   │   └── index.ts      # Main engine exports
│   ├── tools/            # Node-based utilities
│   │   └── simulate.ts   # Simulation demo script
│   └── index.ts          # Package entry point
├── dist/                 # Compiled JavaScript output
├── package.json
└── tsconfig.json
```

## Installation

```bash
npm install urban-gigaquark
```

Or for development:

```bash
git clone https://github.com/DaytonFishell/urban-gigaquark.git
cd urban-gigaquark
npm install
npm run build
```

## Quick Start

```typescript
import {
  createPet,
  tickPet,
  feedPet,
  playWithPet,
  PetSpecies,
  serializePet
} from 'urban-gigaquark';

// Create a new pet
let myPet = createPet("Buddy", PetSpecies.Dog);

// Simulate 30 minutes passing
myPet = tickPet(myPet, 30);

// Feed the pet
myPet = feedPet(myPet);

// Play with the pet
myPet = playWithPet(myPet);

// Save to JSON
const savedPet = serializePet(myPet, true);
console.log(savedPet);
```

## Core Concepts

### Pet State

Each pet has the following properties:

- **Identity**: `id`, `name`, `species`, `lifeStage`
- **Stats**: `hunger`, `happiness`, `cleanliness`, `health`, `energy` (0-100 scale)
- **Status**: `mood`, `isSick`, `isSleeping`, `location`
- **Progression**: `ageMinutes`, `experience`, action counters
- **Timestamps**: `createdAt`, `lastUpdated`

### Life Stages

Pets evolve through life stages based on age:
- **Egg** (0-10% of stage time)
- **Baby** (10-50%)
- **Child** (50-150%)
- **Teen** (150-300%)
- **Adult** (300-800%)
- **Elder** (800%+)

Default stage duration is 1440 minutes (24 hours).

### Pet Actions

- `feedPet(pet)` - Increases hunger, slightly boosts happiness
- `cleanPet(pet)` - Increases cleanliness, slightly boosts happiness
- `playWithPet(pet)` - Increases happiness, consumes energy
- `healPet(pet)` - Restores health, cures sickness
- `toggleSleep(pet, shouldSleep)` - Puts pet to sleep or wakes them up
- `movePet(pet, location)` - Changes pet's location

### Time Simulation

The `tickPet()` function simulates the passage of time:

```typescript
// Simulate 2 hours (120 minutes)
const updatedPet = tickPet(currentPet, 120);
```

During time simulation:
- Stats naturally decay (hunger, happiness, cleanliness, energy)
- Pet ages and may evolve to the next life stage
- Health decreases if pet is starving or very dirty
- Energy recovers while sleeping
- Pet auto-sleeps if energy reaches 0

## API Reference

### Type Definitions

#### `Pet`
Main pet interface with all state properties.

#### `PetSpecies`
Enum: `Dog`, `Cat`, `Bird`, `Fish`, `Lizard`

#### `PetLocation`
Enum: `Home`, `Park`, `Vet`, `Storage`

#### `PetMood`
Enum: `Happy`, `Neutral`, `Sad`, `Angry`, `Sick`

#### `LifeStage`
Enum: `Egg`, `Baby`, `Child`, `Teen`, `Adult`, `Elder`

### Core Functions

#### `createPet(name: string, species: PetSpecies): Pet`
Creates a new pet with default starting stats.

#### `tickPet(pet: Pet, dtMinutes: number, config?: PetConfig): Pet`
Simulates time passing and updates pet stats.

#### `feedPet(pet: Pet, amount?: number): Pet`
Feeds the pet (default: +30 hunger).

#### `cleanPet(pet: Pet, amount?: number): Pet`
Cleans the pet (default: +40 cleanliness).

#### `playWithPet(pet: Pet, duration?: number): Pet`
Plays with the pet (default: +20 happiness, -10 energy).

#### `healPet(pet: Pet, amount?: number): Pet`
Heals the pet (default: +50 health).

#### `toggleSleep(pet: Pet, shouldSleep: boolean): Pet`
Changes sleep state.

#### `movePet(pet: Pet, location: PetLocation): Pet`
Moves pet to a new location.

### Serialization Functions

#### `serializePet(pet: Pet, pretty?: boolean): string`
Converts pet to JSON string.

#### `deserializePet(json: string): OperationResult<Pet>`
Parses and validates pet from JSON.

#### `encodePet(pet: Pet): string`
Encodes pet as base64 (useful for QR codes).

#### `decodePet(encoded: string): OperationResult<Pet>`
Decodes pet from base64.

#### `serializePetCollection(pets: Pet[], pretty?: boolean): string`
Serializes multiple pets.

#### `deserializePetCollection(json: string): OperationResult<Pet[]>`
Deserializes multiple pets.

## Usage Examples

### Browser Integration

```typescript
// Save to localStorage
localStorage.setItem('myPet', serializePet(pet));

// Load from localStorage
const result = deserializePet(localStorage.getItem('myPet'));
if (result.success) {
  pet = result.data;
}
```

### QR Code Sync

```typescript
// Export pet as QR-friendly string
const encoded = encodePet(pet);
// Generate QR code from 'encoded' using your QR library

// Import from QR code
const decoded = decodePet(scannedData);
if (decoded.success) {
  pet = decoded.data;
}
```

### Simulation Loop

```typescript
let pet = createPet("Max", PetSpecies.Cat);
let lastUpdate = Date.now();

// In your game loop
function update() {
  const now = Date.now();
  const minutesElapsed = (now - lastUpdate) / (1000 * 60);
  
  pet = tickPet(pet, minutesElapsed);
  lastUpdate = now;
  
  // Render UI based on pet state
  updateUI(pet);
}

setInterval(update, 1000); // Update every second
```

## Development

### Build

```bash
npm run build        # Compile TypeScript
npm run watch        # Watch mode for development
npm run clean        # Remove build artifacts
```

### Run Simulation

```bash
npm run simulate     # Run the demo simulation
```

This will create a virtual pet and simulate a day in its life, demonstrating all the core features.

## Design Philosophy

### Pure Functions
All engine functions are pure and deterministic. Given the same inputs, they always produce the same outputs with no side effects.

### Immutability
Pet state is never mutated. All functions return new pet objects, making it easy to implement undo/redo and time travel debugging.

### Platform Agnostic
The core engine has no dependencies on DOM, localStorage, or any platform-specific APIs. These concerns are handled by the consuming application.

### JSON-First
All data structures are designed to be JSON-serializable, enabling easy persistence and synchronization.

## Future Enhancements

The engine is designed to be extensible. Potential additions:

- Personality traits that affect stat decay rates
- Items and inventory system
- Pet evolution based on care quality
- Multi-pet interactions
- Breeding system
- Mini-games and activities
- Weather and environmental effects

## License

See [LICENSE](LICENSE) file for details.

## Contributing

This is a personal project, but suggestions and feedback are welcome via GitHub issues.