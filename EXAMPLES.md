# Enjoying Urban Gigaquark

These TypeScript/Node examples demonstrate optional activities and safe returns after a break. UI/storage functions are application-provided. The package currently uses Node `Buffer` and `node:crypto`; browser compatibility is separate integration work.

## Optional time together

```typescript
import {
  createPet, feedPet, cleanPet, performActivity, interactPets,
  PetSpecies, PetPersonality, ActivityType,
} from 'urban-gigaquark';

let luna = createPet('Luna', PetSpecies.Cat, PetPersonality.Shy);
let buddy = createPet('Buddy', PetSpecies.Dog, PetPersonality.Playful);
luna = cleanPet(feedPet(luna));
buddy = performActivity(buddy, ActivityType.Puzzle);
[luna, buddy] = interactPets(luna, buddy); // a positive visit for both
// Activities are available even at the comfortable baseline. No treatment is needed.
```

## Returning after days away

```typescript
import { createPet, serializePet, loadAndTick, PetSpecies } from 'urban-gigaquark';

const pet = createPet('Pip', PetSpecies.Bird);
const saved = serializePet(pet);
const fiveDaysLater = new Date(Date.parse(pet.lastUpdated) + 5 * 24 * 60 * 60 * 1000).toISOString();
const result = loadAndTick(saved, { now: fiveDaysLater });
if (!result.success || !result.data) throw new Error(result.error);
console.log(result.data.mood); // neutral
console.log(result.data.health); // 100
const updatedSave = serializePet(result.data); // persist this before the next load
```

The default tick cap is one week; excess elapsed time is discarded, rather than replayed on the next load. Mood cannot fall below neutral even with repeated ticks, a custom cap, or a long absence. Sleeping is optional and growth does not require regular visits.

## Store a collection without duplicate QR imports

```typescript
import {
  decodePet, importPet, createServerIdentity, serializePetCollection,
  deserializePetCollection, type Pet,
} from 'urban-gigaquark';

const server = createServerIdentity('hub', 'Home');
const pets = new Map<string, Pet>();

function restoreCollection(json: string): void {
  const result = deserializePetCollection(json);
  if (!result.success || !result.data) throw new Error(result.error);
  pets.clear();
  for (const pet of result.data) pets.set(pet.id, pet);
}

function scanPet(encoded: string): string {
  const decoded = decodePet(encoded);
  if (!decoded.success || !decoded.data) throw new Error(decoded.error);
  const incoming = decoded.data;
  const storedPet = pets.get(incoming.id);
  const result = importPet(incoming, server, storedPet ? { storedPet } : {});
  pets.set(result.pet.id, result.pet);
  return serializePetCollection([...pets.values()]); // persist in the application
}
```

Repeated scans of the same transfer keep one entry without repeated arrival history or revision bumps. All import/merge paths preserve comfortable state, including old sick or dead saves. See [sync policy](README.md#sync-conflicts-and-duplicate-imports) for winner selection and signature/migration limitations. When importing signed legacy objects directly, pass `signatureSecret` to verify before normalization; deserialization may remove a signature invalidated by upgrading core fields.

## Celebrate without reminders to provide care

```typescript
import { tickPetWithEvents, NORMAL_MODE, type Pet } from 'urban-gigaquark';

function update(pet: Pet, elapsedMinutes: number): Pet {
  const result = tickPetWithEvents(pet, elapsedMinutes, NORMAL_MODE);
  for (const event of result.events) {
    if (event.type === 'evolved') console.log('A new chapter together!', event.payload);
    if (event.type === 'achievementUnlocked') console.log('A shared memory!', event.payload);
    if (event.type === 'autoWoke') console.log('Enjoying a restful day.');
  }
  return result.pet;
}
```

No sickness, death, or low-stat events exist. In a UI, offer optional celebrations without urgency, missed-day messages, or care scores. A neutral pet is content; activities are invitations, not obligations.

## Adjust bonus pacing

```typescript
import { tickPet, EASY_MODE, HARD_MODE } from 'urban-gigaquark';

const longerLastingBonuses = tickPet(pet, 30, EASY_MODE);
const shorterLastingBonuses = tickPet(pet, 30, HARD_MODE);
```

The preset names are retained for compatibility. Every preset shares the same comfortable floor and stable wellness; no configuration enables punishment.
