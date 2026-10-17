# Urban Gigaquark

A relaxing, offline-first Tamagotchi-style virtual pet game engine in TypeScript. Your pet fits around your life: visit when you want, share a snack or an activity, and come back whenever you have time.

## The vision

- Pets never die or become sick, and their mood is always **neutral or happy**.
- Leave for hours, days, or longer: your pet stays comfortable and welcomes you back.
- Feeding, grooming, playing, and resting are optional ways to enjoy time together. There are no care emergencies, attendance streaks, neglect penalties, or care-quality grades.
- Growing older does not require XP or a regular care schedule. Elder is a lasting life stage, never an end-of-life countdown.
- Events celebrate growth, achievements, and waking up. The engine sends no distress or low-stat reminders.

These rules apply to every species, personality, location, and configuration preset. They are the game's foundation, rather than an optional easy setting.

## Getting started

```bash
npm install
npm test
npm run simulate
```

```typescript
import {
  createPet, feedPet, playWithPet, tickPet, PetSpecies,
} from 'urban-gigaquark';

let buddy = createPet('Buddy', PetSpecies.Dog);
buddy = playWithPet(feedPet(buddy));
buddy = tickPet(buddy, 60 * 24 * 5); // five days away is fine
console.log(buddy.mood); // neutral
console.log(buddy.health); // 100, always
```

The repository currently provides the reusable engine and command-line demonstrations. The browser/PWA and collection UI are future integrations; see [TODO](TODO.md).

## Comfortable simulation

`COMFORT_BASELINE` is 50. Hunger (fullness), happiness, cleanliness, and energy describe comfortable-to-extra-content states from 50 to 100. Optional care boosts those values; time gently returns bonuses toward 50, never below it. At 50, a pet is content, clean enough, and relaxed—not in need of rescue. Happiness at 70 or above gives a happy mood; otherwise the pet is neutral. Activity energy costs also stop at 50. No action is blocked by a low stat.

Species and personalities change how long bonuses last and how strongly pets enjoy activities. `EASY_MODE`, `NORMAL_MODE`, and `HARD_MODE` remain available for compatibility as bonus-pacing presets. Even `HARD_MODE` cannot enable distress. Positive custom rates and a finite nonnegative tick cap are validated at runtime.

`tickPet(pet, minutes, config?)` returns a new state; `tickPetWithEvents` also returns an event list. Sleeping is optional, restores energy, and automatically ends at full energy. Age advances whether sleeping or awake. Life stages never regress: Egg → Baby → Child → Teen → Adult → Elder. With the default `minutesPerStage` of 1440, stages begin at 0, 144, 720, 2160, 4320, and 11520 simulated minutes. XP and action counters are keepsakes of activities, not measures of adequate care. `experiencePerStage` is deprecated and no longer gates growth.

## Optional activities

- `feedPet(pet, amount?)`: share food; boosts fullness and happiness.
- `cleanPet(pet, amount?)`: groom together; boosts cleanliness and happiness.
- `playWithPet(pet, duration?)`: enjoy play and earn XP.
- `performActivity(pet, ActivityType.Fetch | Puzzle | Nap | Training)`: distinct stat/XP combinations.
- `interactPets(petA, petB)`: both pets enjoy a positive visit; neither makes the other unhappy.
- `toggleSleep(pet, shouldSleep)` and `movePet(pet, location)`: choose a rest or a setting.

Numeric action arguments must be finite and nonnegative. Functions return new objects without mutating their inputs. Creation uses randomness and action timestamps use the current clock; the engine does not promise deterministic IDs or timestamps.

## Saves and returning after a break

```typescript
import { loadAndTick, serializePet } from 'urban-gigaquark';

const result = loadAndTick(savedJson);
if (!result.success || !result.data) throw new Error(result.error);
const updatedJson = serializePet(result.data); // persist the catch-up timestamp
```

`loadAndTick(json, { now?: string, config?: PetConfig })` validates JSON, applies one capped tick, and returns `OperationResult<Pet>`. `now` accepts an explicit timestamp for reproducible catch-up. The default cap is one week of simulated time; excess time is discarded and the saved timestamp advances to `now`, so persisting the returned state prevents repeated catch-up. A zero cap pauses elapsed simulation. Equal or future save timestamps do not move backward. These caps affect simulation progress, never pet safety.

`deserializePet`, `decodePet`, and their collection equivalents validate saves and return failures for malformed fields, invalid timestamps, nonfinite/out-of-range numeric data, or invalid revisions. Legacy numeric stats in 0–49 are valid input and are upgraded to 50. `serializePet`, `encodePet`, `clonePet`, `normalizePet`, and sync outputs also apply comfortable state rules.

### Compatibility with earlier saves and integrations

Old pets marked dead, sick, sad, or angry become healthy and playable on load/import, even with a future timestamp. Identity, age, stage, XP, action counts, and travel history are retained. Obsolete `never_sick` achievements and `extended.hasEverBeenSick` tracking are removed; other achievements and extension data remain. No new pet is required.

`PetMood` now contains only `Happy` and `Neutral`. `PetEventType` contains only `evolved`, `achievementUnlocked`, and `autoWoke`; remove handlers for retired adverse events. Old mood strings remain accepted by the save reader for migration. `health` (always 100), `isSick` and `isDead` (always false), and `healPet` remain compatibility fields/API, not gameplay mechanics. `healPet` is a deprecated wellness-normalization helper; treatment is never needed.

Normalization drops signatures when it changes signed core fields. Direct `importPet` verifies an original supplied signature before upgrading legacy state; an upgraded/deserialized pet must be re-exported with a secret to obtain a new signature. Ordinary unsigned imports remain supported.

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

Higher revisions win; lower revisions are ignored. Equal identical revisions retain the stored pet. Equal divergent revisions select a primary by highest XP, then age, then most recent timestamp; exact ties favor the local argument. Comfort rules are applied before and after synchronization. Other core fields come from that primary; progression counters use maxima, achievements use a union, travel entries are deduplicated, and extension namespaces merge one object level with primary keys winning. A direct conflict merge increments the revision, sets source to `merge`, and clears the signature. Import records an arrival before a conflict merge and may therefore affect its timestamp tie-break; accepted transfers also increment revisions. Merge/import against a different stored ID throws.

This policy is not a commutative CRDT: exact ties depend on argument order, counters are not added, nested extension conflicts can lose secondary values, and local gameplay actions do not themselves increment sync revisions. Revision ordering describes transfers, not every offline action. A higher revision can supersede divergent local activity progress, but cannot reintroduce illness, death, or an unhappy mood. Signatures are verified when a secret is supplied and a signature is present; they are not a requirement for import. Save-format migrations and storage adapters remain separate work.

## Integration boundaries

The engine stores no files, opens no notification channels, and renders no UI. Examples use Node.js. The package currently uses `Buffer` and `node:crypto`; browser/runtime portability requires separate integration work. Future interfaces should use welcoming language, neutral baseline indicators, accessible controls, and opt-in celebrations. They should never label baseline stats as emergencies or ask players to return to prevent harm.

## Development

- `npm run build`: compile TypeScript and declarations into `dist`.
- `npm test`: build and run the Node regression suite.
- `npm run verify`: build and run engine smoke checks.
- `npm run simulate`: demonstrate optional care and a safe multi-day break.
- `npm run watch`: watch TypeScript sources.

See [QUICKSTART](QUICKSTART.md), [EXAMPLES](EXAMPLES.md), and [LICENSE](LICENSE).
