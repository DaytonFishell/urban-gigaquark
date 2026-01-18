# urban-gigaquark

An offline-first virtual pet system built in TypeScript. This is a pure engine module with no I/O dependencies, designed to be reusable in both browser and Node.js environments.

## Features

- **Pure Engine Module**: No I/O operations, no framework dependencies
- **Cross-Platform**: Works in both browser and Node.js environments
- **Offline-First**: All data is JSON-safe and can be easily serialized/deserialized
- **Immutable Updates**: All operations return new objects without mutating the original
- **TypeScript**: Fully typed with comprehensive type definitions
- **Tested**: Comprehensive test suite with 31 tests covering all functionality

## Installation

```bash
npm install
npm run build
```

## Usage

### Creating a Pet

```typescript
import { createPet } from './dist/index.js';

const myPet = createPet('Buddy');
// Pet created with default stats:
// - hunger: 30
// - cleanliness: 80
// - happiness: 70
// - age: 0
```

### Updating Pet State Over Time

```typescript
import { tickPet } from './dist/index.js';

// Simulate 10 seconds passing
const updatedPet = tickPet(myPet, 10);
// Pet's hunger increases, cleanliness decreases, happiness adjusts accordingly
```

### Feeding the Pet

```typescript
import { feedPet } from './dist/index.js';

const fedPet = feedPet(myPet);
// Reduces hunger by 30, increases happiness
```

### Cleaning the Pet

```typescript
import { cleanPet } from './dist/index.js';

const cleanedPet = cleanPet(myPet);
// Increases cleanliness by 40, increases happiness
```

### Saving and Loading Pet Data

```typescript
import { serializePet, deserializePet } from './dist/index.js';

// Save to JSON
const jsonData = serializePet(myPet);
localStorage.setItem('myPet', jsonData); // Browser
// or
fs.writeFileSync('pet.json', jsonData); // Node.js

// Load from JSON
const loadedPet = deserializePet(jsonData);
```

## API Reference

### Types

#### `Pet`
```typescript
interface Pet {
  readonly id: string;
  readonly name: string;
  readonly hunger: number;        // 0 (full) to 100 (starving)
  readonly cleanliness: number;   // 0 (dirty) to 100 (clean)
  readonly happiness: number;     // 0 (sad) to 100 (happy)
  readonly age: number;           // age in seconds
  readonly createdAt: number;     // timestamp in milliseconds
  readonly lastUpdated: number;   // timestamp in milliseconds
}
```

#### `PetConfig`
```typescript
interface PetConfig {
  readonly hungerRate: number;      // hunger increase per second
  readonly cleanlinessRate: number; // cleanliness decrease per second
  readonly feedAmount: number;      // hunger decrease when fed
  readonly cleanAmount: number;     // cleanliness increase when cleaned
}
```

### Functions

#### `createPet(name: string, id?: string): Pet`
Creates a new pet with initial values.

#### `tickPet(pet: Pet, dt: number, config?: PetConfig): Pet`
Updates pet state based on elapsed time (in seconds). Returns a new pet object.

#### `feedPet(pet: Pet, config?: PetConfig): Pet`
Feeds the pet, reducing hunger. Returns a new pet object.

#### `cleanPet(pet: Pet, config?: PetConfig): Pet`
Cleans the pet, increasing cleanliness. Returns a new pet object.

#### `serializePet(pet: Pet): string`
Serializes a pet to a JSON string.

#### `deserializePet(json: string): Pet`
Deserializes a JSON string to a pet object. Throws error if invalid.

### Constants

#### `DEFAULT_PET_CONFIG`
Default configuration values for pet behavior.

## Running the Example

```bash
npm run example
```

This will run a demonstration showing all the features of the pet engine.

## Browser Demo

Open `demo.html` in a web browser to see an interactive demonstration of the pet engine. The demo includes:
- Real-time pet stat updates
- Feed and clean buttons
- LocalStorage persistence
- Visual stat bars

To run the browser demo:
1. Build the project: `npm run build`
2. Serve the directory with a local web server (required for ES modules):
   ```bash
   npx serve .
   # or
   python3 -m http.server
   ```
3. Open `http://localhost:3000/demo.html` (or appropriate port)

## Running Tests

```bash
npm test
```

All 31 tests should pass, covering:
- Pet creation
- Time-based updates (tickPet)
- Feeding behavior
- Cleaning behavior
- Serialization/deserialization
- Immutability guarantees
- Integration scenarios

## Design Principles

1. **No I/O**: The engine performs no I/O operations, making it testable and reusable
2. **JSON-Safe**: All data uses primitive types that can be safely serialized to JSON
3. **Immutable**: All update operations return new objects without mutating inputs
4. **Pure Functions**: All functions are pure with no side effects
5. **Framework-Free**: No dependencies on specific frameworks or libraries
6. **Cross-Platform**: Works in any JavaScript/TypeScript environment

## License

MIT
