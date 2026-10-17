# Urban Gigaquark Usage Examples

This document provides practical examples for integrating the Urban Gigaquark pet engine into different types of applications.

## Table of Contents

1. [Basic Pet Management](#basic-pet-management)
2. [Browser PWA Integration](#browser-pwa-integration)
3. [PC Pet Hub (Multiple Pets)](#pc-pet-hub-multiple-pets)
4. [QR Code Synchronization](#qr-code-synchronization)
5. [Time-Based Updates](#time-based-updates)
6. [Advanced Patterns](#advanced-patterns)

---

## Basic Pet Management

### Creating and Managing a Pet

```typescript
import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  playWithPet,
  PetSpecies,
  type Pet
} from 'urban-gigaquark';

// Create a new pet
let myPet: Pet = createPet("Luna", PetSpecies.Cat);
console.log(`Created ${myPet.name}!`);

// Care for the pet
myPet = feedPet(myPet);
myPet = playWithPet(myPet);
myPet = cleanPet(myPet);

// Check pet status
console.log(`Mood: ${myPet.mood}, Health: ${myPet.health}`);
```

### Handling Time Gaps

```typescript
import { loadAndTick, serializePet } from 'urban-gigaquark';

const savedJson = readSavedJson(); // application storage
const result = loadAndTick(savedJson);
if (!result.success || !result.data) throw new Error(result.error);
writeSavedJson(serializePet(result.data)); // persist catch-up timestamp
```

---

## Browser PWA Integration

### Phone-Side App (Single Active Pet)

```typescript
// src/petManager.ts
import {
  createPet,
  tickPet,
  feedPet,
  cleanPet,
  playWithPet,
  serializePet,
  loadAndTick,
  PetSpecies,
  type Pet
} from 'urban-gigaquark';

class PetManager {
  private static STORAGE_KEY = 'activePet';
  
  // Load the active pet from localStorage
  static loadPet(): Pet | null {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (!saved) return null;
    
    const result = loadAndTick(saved);
    if (!result.success) {
      console.error('Failed to load pet:', result.error);
      return null;
    }
    
    const pet = result.data!;
    this.savePet(pet);
    return pet;
  }
  
  // Save the active pet to localStorage
  static savePet(pet: Pet): void {
    const json = serializePet(pet);
    localStorage.setItem(this.STORAGE_KEY, json);
  }
  
  // Create a new pet and make it active
  static createNewPet(name: string, species: PetSpecies): Pet {
    const pet = createPet(name, species);
    this.savePet(pet);
    return pet;
  }
  
  // Delete the active pet
  static deletePet(): void {
    localStorage.removeItem(this.STORAGE_KEY);
  }
}

export default PetManager;
```

### React Component Example

```tsx
// src/components/PetView.tsx
import React, { useState, useEffect } from 'react';
import { feedPet, cleanPet, playWithPet, type Pet } from 'urban-gigaquark';
import PetManager from '../petManager';

export const PetView: React.FC = () => {
  const [pet, setPet] = useState<Pet | null>(null);
  
  useEffect(() => {
    // Load pet on mount
    const loadedPet = PetManager.loadPet();
    setPet(loadedPet);
    
    // Set up auto-save interval
    const saveInterval = setInterval(() => {
      if (pet) {
        PetManager.savePet(pet);
      }
    }, 5000); // Save every 5 seconds
    
    return () => clearInterval(saveInterval);
  }, [pet]);
  
  const handleFeed = () => {
    if (pet) {
      const updated = feedPet(pet);
      setPet(updated);
      PetManager.savePet(updated);
    }
  };
  
  const handleClean = () => {
    if (pet) {
      const updated = cleanPet(pet);
      setPet(updated);
      PetManager.savePet(updated);
    }
  };
  
  const handlePlay = () => {
    if (pet) {
      const updated = playWithPet(pet);
      setPet(updated);
      PetManager.savePet(updated);
    }
  };
  
  if (!pet) {
    return <div>No active pet. Create one!</div>;
  }
  
  return (
    <div className="pet-view">
      <h2>{pet.name} the {pet.species}</h2>
      <div className="stats">
        <StatBar label="Hunger" value={pet.hunger} />
        <StatBar label="Happiness" value={pet.happiness} />
        <StatBar label="Cleanliness" value={pet.cleanliness} />
        <StatBar label="Health" value={pet.health} />
        <StatBar label="Energy" value={pet.energy} />
      </div>
      <div className="actions">
        <button onClick={handleFeed}>Feed</button>
        <button onClick={handleClean}>Clean</button>
        <button onClick={handlePlay}>Play</button>
      </div>
      <div className="info">
        <p>Age: {Math.floor(pet.ageMinutes / 60)} hours</p>
        <p>Mood: {pet.mood}</p>
        <p>Stage: {pet.lifeStage}</p>
      </div>
    </div>
  );
};
```

---

## PC Pet Hub (Multiple Pets)

### Storage Manager for Multiple Pets

```typescript
// src/petHub.ts
import {
  createPet,
  tickPet,
  serializePetCollection,
  deserializePetCollection,
  movePet,
  PetLocation,
  PetSpecies,
  type Pet
} from 'urban-gigaquark';

class PetHub {
  private pets: Pet[] = [];
  private static STORAGE_KEY = 'petCollection';
  
  constructor() {
    this.loadPets();
  }
  
  // Load all pets from storage
  private loadPets(): void {
    const saved = localStorage.getItem(PetHub.STORAGE_KEY);
    if (!saved) return;
    
    const result = deserializePetCollection(saved);
    if (result.success) {
      // Update all pets for elapsed time
      this.pets = result.data!.map(pet => {
        const lastUpdate = new Date(pet.lastUpdated).getTime();
        const now = Date.now();
        const minutesElapsed = (now - lastUpdate) / (1000 * 60);
        return tickPet(pet, minutesElapsed);
      });
    }
  }
  
  // Save all pets to storage
  savePets(): void {
    const json = serializePetCollection(this.pets);
    localStorage.setItem(PetHub.STORAGE_KEY, json);
  }
  
  // Add a new pet to the hub
  addPet(name: string, species: PetSpecies): Pet {
    const pet = createPet(name, species);
    const stored = movePet(pet, PetLocation.Storage);
    this.pets.push(stored);
    this.savePets();
    return stored;
  }
  
  // Import a pet from another device
  importPet(pet: Pet): void {
    // Update the pet's time
    const lastUpdate = new Date(pet.lastUpdated).getTime();
    const now = Date.now();
    const minutesElapsed = (now - lastUpdate) / (1000 * 60);
    const updated = tickPet(pet, minutesElapsed);
    
    // Move to storage and add to collection
    const stored = movePet(updated, PetLocation.Storage);
    this.pets.push(stored);
    this.savePets();
  }
  
  // Get a pet by ID
  getPet(id: string): Pet | undefined {
    return this.pets.find(p => p.id === id);
  }
  
  // Get all pets
  getAllPets(): Pet[] {
    return [...this.pets];
  }
  
  // Remove a pet
  removePet(id: string): boolean {
    const index = this.pets.findIndex(p => p.id === id);
    if (index === -1) return false;
    
    this.pets.splice(index, 1);
    this.savePets();
    return true;
  }
  
  // Update a specific pet
  updatePet(pet: Pet): void {
    const index = this.pets.findIndex(p => p.id === pet.id);
    if (index !== -1) {
      this.pets[index] = pet;
      this.savePets();
    }
  }
  
  // Get pets by location
  getPetsByLocation(location: PetLocation): Pet[] {
    return this.pets.filter(p => p.location === location);
  }
}

export default PetHub;
```

---

## QR Code Synchronization

### Exporting Pet to QR Code

```typescript
import { encodePet, type Pet } from 'urban-gigaquark';
import QRCode from 'qrcode'; // npm install qrcode

async function generatePetQR(pet: Pet): Promise<string> {
  // Encode pet as base64
  const encoded = encodePet(pet);
  
  // Generate QR code as data URL
  const qrDataUrl = await QRCode.toDataURL(encoded, {
    errorCorrectionLevel: 'M',
    width: 300,
  });
  
  return qrDataUrl;
}

// Usage in React
export const ExportPetButton: React.FC<{ pet: Pet }> = ({ pet }) => {
  const [qrCode, setQrCode] = useState<string>('');
  
  const handleExport = async () => {
    const qr = await generatePetQR(pet);
    setQrCode(qr);
  };
  
  return (
    <div>
      <button onClick={handleExport}>Export Pet</button>
      {qrCode && <img src={qrCode} alt="Pet QR Code" />}
    </div>
  );
};
```

### Importing Pet from QR Code

```typescript
import { decodePet } from 'urban-gigaquark';
import jsQR from 'jsqr'; // npm install jsqr

async function scanPetQR(imageData: ImageData): Promise<Pet | null> {
  // Scan QR code from image
  const code = jsQR(
    imageData.data,
    imageData.width,
    imageData.height
  );
  
  if (!code) {
    console.error('No QR code found');
    return null;
  }
  
  // Decode pet from scanned data
  const result = decodePet(code.data);
  if (!result.success) {
    console.error('Failed to decode pet:', result.error);
    return null;
  }
  
  return result.data!;
}
```

---

## Time-Based Updates

### Background Update System

```typescript
import { tickPet, type Pet } from 'urban-gigaquark';

class PetUpdateService {
  private pet: Pet | null = null;
  private updateInterval: number | null = null;
  
  start(pet: Pet, onUpdate: (pet: Pet) => void): void {
    this.pet = pet;
    let lastUpdate = Date.now();
    
    // Update every second
    this.updateInterval = window.setInterval(() => {
      if (!this.pet) return;
      
      const now = Date.now();
      const minutesElapsed = (now - lastUpdate) / (1000 * 60);
      
      // Only tick if at least some time has passed
      if (minutesElapsed > 0.01) { // ~0.6 seconds
        this.pet = tickPet(this.pet, minutesElapsed);
        lastUpdate = now;
        onUpdate(this.pet);
      }
    }, 1000);
  }
  
  stop(): void {
    if (this.updateInterval !== null) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }
}

export default PetUpdateService;
```

---

## Advanced Patterns

### Custom Configuration

```typescript
import { tickPet, DEFAULT_PET_CONFIG, type Pet, type PetConfig } from 'urban-gigaquark';

// Create a custom configuration for different difficulty levels
const EASY_MODE: PetConfig = {
  ...DEFAULT_PET_CONFIG,
  hungerDecayRate: 4,      // Slower hunger decay
  happinessDecayRate: 10,  // Slower happiness decay
  cleanlinessDecayRate: 20, // Slower cleanliness decay
};

const HARD_MODE: PetConfig = {
  ...DEFAULT_PET_CONFIG,
  hungerDecayRate: 1,      // Faster hunger decay
  happinessDecayRate: 2,   // Faster happiness decay
  cleanlinessDecayRate: 5, // Faster cleanliness decay
};

// Use custom config
const updatedPet = tickPet(pet, 30, EASY_MODE);
```

### Pet Analytics

```typescript
import type { Pet } from 'urban-gigaquark';

interface PetStats {
  avgHappiness: number;
  avgHealth: number;
  totalActions: number;
  playToFeedRatio: number;
  careScore: number;
}

function analyzePet(pet: Pet): PetStats {
  const totalActions = pet.timesFed + pet.timesCleaned + pet.timesPlayed;
  const playToFeedRatio = totalActions > 0 
    ? pet.timesPlayed / pet.timesFed 
    : 0;
  
  // Calculate care score (0-100)
  const statAvg = (pet.hunger + pet.happiness + pet.cleanliness + pet.health + pet.energy) / 5;
  const actionBonus = Math.min(totalActions, 50); // Max 50 bonus points
  const careScore = Math.min((statAvg + actionBonus), 100);
  
  return {
    avgHappiness: pet.happiness,
    avgHealth: pet.health,
    totalActions,
    playToFeedRatio,
    careScore,
  };
}
```

### Event System

```typescript
import type { Pet } from 'urban-gigaquark';

type PetEvent = 
  | { type: 'levelUp', stage: string }
  | { type: 'sick', reason: string }
  | { type: 'happy', reason: string }
  | { type: 'lowStat', stat: string, value: number };

function checkPetEvents(oldPet: Pet, newPet: Pet): PetEvent[] {
  const events: PetEvent[] = [];
  
  // Check for evolution
  if (oldPet.lifeStage !== newPet.lifeStage) {
    events.push({ type: 'levelUp', stage: newPet.lifeStage });
  }
  
  // Check for sickness
  if (!oldPet.isSick && newPet.isSick) {
    events.push({ type: 'sick', reason: 'Poor care conditions' });
  }
  
  // Check for happiness milestone
  if (oldPet.happiness < 80 && newPet.happiness >= 80) {
    events.push({ type: 'happy', reason: 'Very happy!' });
  }
  
  // Check for low stats
  const stats = ['hunger', 'happiness', 'cleanliness', 'health', 'energy'] as const;
  for (const stat of stats) {
    if (newPet[stat] < 20) {
      events.push({ type: 'lowStat', stat, value: newPet[stat] });
    }
  }
  
  return events;
}
```

---

## Best Practices

1. **Always save after actions**: Save pet state immediately after any action
2. **Handle time gaps**: Use `loadAndTick()` for validated offline catch-up and persist the returned save
3. **Validate imports**: Always check `success` field when deserializing
4. **Auto-save regularly**: Set up periodic saves to prevent data loss
5. **Keep UI reactive**: Update UI whenever pet state changes
6. **Test edge cases**: Handle scenarios like very old pets, zero stats, etc.

---

For more information, see the [main README](README.md).


### Collection imports and conflict policy

Use the ID-keyed `Map` upsert pattern in [README](README.md#sync-conflicts-and-duplicate-imports) for every QR scan; supply the existing pet through `storedPet` and persist the resulting collection. Decode failures must not modify the collection. Repeated scans of the same transfer retain one pet and one arrival. Conflict selection and limitations are documented alongside that example.

The browser examples are integration sketches: the current package still uses Node `Buffer` and `node:crypto`; browser bundling/runtime compatibility is separate work.
