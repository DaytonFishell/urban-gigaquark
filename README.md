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

Pets advance through life stages using age and XP thresholds; an existing stage never regresses. Age thresholds are:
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
## Reliable saves and offline catch-up

`deserializePet` and `deserializePetCollection` return `OperationResult` failures for malformed saves, invalid timestamps, nonfinite or out-of-range stats, negative progression, and invalid revisions. Missing legacy optional fields receive defaults. Numeric action arguments must be finite and nonnegative; simulation rates and progression thresholds must be finite and positive. `maxDtMinutes` accepts finite nonnegative values (zero disables elapsed simulation). Invalid direct action/config inputs throw; dead-pet operations remain no-ops.

```typescript
import { loadAndTick, serializePet, NORMAL_MODE } from 'urban-gigaquark';

const result = loadAndTick(savedJson, { config: NORMAL_MODE });
if (!result.success || !result.data) throw new Error(result.error);
const updatedJson = serializePet(result.data); // persist this after loading
```

`loadAndTick(json, { now?: string, config?: PetConfig })` returns `OperationResult<Pet>`. It applies one tick, capped at `maxDtMinutes` (default one week), discards excess elapsed time, and advances the saved timestamp to `now`. Supply an ISO timestamp for reproducible simulation. Equal/future save timestamps do not advance or move backward; dead saves remain unchanged. Invalid save/clock or tick configuration errors become failed results. No simulation/config validation is needed when a dead pet or a nonpositive time gap skips ticking. Saving the returned state prevents repeated catch-up.

## Sync conflicts and duplicate imports

Use a collection keyed by pet ID and pass the existing entry as `storedPet` on every import. Importing the same transfer repeatedly then retains one entry without extra arrivals or revision changes. Appending every result to an array will still create duplicates.

```typescript
import { decodePet, importPet, createServerIdentity, type Pet } from 'urban-gigaquark';

const server = createServerIdentity('hub', 'My Hub');
const pets = new Map<string, Pet>(); // initialize from persisted collection
function scan(encoded: string): void {
  const decoded = decodePet(encoded);
  if (!decoded.success || !decoded.data) throw new Error(decoded.error);
  const incoming = decoded.data;
  const storedPet = pets.get(incoming.id);
  const result = importPet(incoming, server, storedPet ? { storedPet } : {});
  pets.set(result.pet.id, result.pet); // persist Array.from(pets.values())
}
```

Higher revisions win; lower revisions are ignored. Equal identical revisions retain the stored pet. Equal divergent revisions select a primary by highest XP, then age, then most recent timestamp; exact ties favor the local argument. Core stats and identity/status fields come from that primary; progression counters use maxima, achievements use a union, travel entries are deduplicated, and extension namespaces merge one object level with primary keys winning. A direct conflict merge increments the revision, sets source to `merge`, and clears the signature. Import records an arrival before a conflict merge and may therefore affect its timestamp tie-break; accepted transfers also increment revisions. Merge/import against a different stored ID throws.

This policy is not a commutative CRDT: exact ties depend on argument order, counters are not added, nested extension conflicts can lose secondary values, and local gameplay actions do not themselves increment sync revisions. Revision ordering describes transfers, not every offline action. A higher revision can supersede divergent local care. Signatures are verified when a secret is supplied and a signature is present; they are not a requirement for import. Save-format migrations and storage adapters remain separate work.

## Verification

Run `npm test` for the TypeScript build and Node regression suite, then `node dist/tools/verify.js` for the engine smoke checks.
