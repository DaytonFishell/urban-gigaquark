# Quick Start

Urban Gigaquark is a relaxing Tamagotchi-style engine. Your pet is always safe, never sick or dead, and never less than neutral. Days away are welcome; there is no care schedule to maintain.

```bash
npm install
npm test
npm run simulate
```

## Meet a pet

```typescript
import {
  createPet, feedPet, performActivity, tickPet, PetSpecies, ActivityType,
} from 'urban-gigaquark';

let pet = createPet('Buddy', PetSpecies.Dog);
pet = feedPet(pet); // an optional shared snack
pet = performActivity(pet, ActivityType.Fetch);
pet = tickPet(pet, 5 * 24 * 60); // return after five days
console.log(pet.mood); // neutral, never sad
```

Hunger (fullness), happiness, cleanliness, and energy range from a comfortable 50 to a bonus-filled 100. Bonuses fade toward 50 with time. Pets stay healthy and grow with age without requiring activity XP. There is no loss condition, even at Elder stage.

## Save and return

```typescript
import { serializePet, loadAndTick } from 'urban-gigaquark';

const saved = serializePet(pet); // put this JSON in your chosen storage
const result = loadAndTick(saved);
if (!result.success || !result.data) throw new Error(result.error);
pet = result.data;
const caughtUpSave = serializePet(pet); // persist this to avoid repeated catch-up
```

Existing saves with unhappy, sick, or dead pets automatically load as comfortable, healthy pets with their identity and progress intact. For collections and QR transfers, use an ID-keyed upsert, described in [EXAMPLES](EXAMPLES.md). Runtime compatibility and sync limitations are in [README](README.md).
