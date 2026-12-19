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

## Play in the browser

Use Node 22.12 or newer and the pinned pnpm 10.28 toolchain. From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL, choose one of the five species, and name your companion. The React app saves each visit and activity on this browser. Use the production preview to try offline play:

```sh
pnpm build:app
pnpm preview
```

Serve the contents of `app/dist/` from a stable HTTPS origin for phone installation. Open the app online once to cache the shell, icons and sprites. Once installed, close and reopen it in airplane mode and try an activity. A waiting worker activates after the previous app windows close. Browser data belongs to the origin and browser profile; clearing site storage removes the local pet.

### Local persistence and recovery

IndexedDB database `urban-gigaquark` stores JSON strings in `pets`, keyed by pet ID. The `settings` entry `activePetId` selects the companion. Adoption commits the pet and selection together. On open, foreground return and care actions, the controller reads the latest committed record, catches up once, and commits the updated pet in the same transaction. Concurrent tabs serialize their writes. Clock rollback retains the saved timestamp.

If storage access fails, restore access and use **Retry save access**. For a malformed or newer save, preserve the original JSON from the browser's IndexedDB inspector before repair. A newer save requires a reader that supports its version. The app reports the error and leaves the record in place.

### Placeholder sprites

The app resolves `app/src/sprites/<species>-<stage>.png` through `app/src/sprites.ts`. Each of the 30 combinations uses a transparent pixel sprite and shared CSS animations. Reduced motion displays a still frame. Replace individual PNGs to update the artwork. To regenerate the original placeholders, meadow and install icons, run `python app/tools/placeholders.py`.

### Browser verification

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
```

The suite exercises a production build in desktop Chromium, Firefox and WebKit, plus Android and iPhone viewport profiles. Device installation is a separate release check: install the HTTPS build from a physical iPhone and Android browser, adopt a pet, quit, relaunch offline, perform an activity and verify it survives another launch.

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

Each serialized pet includes `saveFormatVersion: 1` beside its existing fields. Collections remain arrays of such records. Readers validate and normalize unversioned records, then write v1 on the next save. Unknown and malformed versions produce an error. Save-format, engine and database versions are independent.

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

This policy is not a commutative CRDT: exact ties depend on argument order, counters are not added, nested extension conflicts can lose secondary values, and local gameplay actions do not themselves increment sync revisions. Revision ordering describes transfers, not every offline action. A higher revision can supersede divergent local activity progress, but cannot reintroduce illness, death, or an unhappy mood. Signatures are verified when a secret is supplied and a signature is present; they are not a requirement for import. The browser app uses IndexedDB for local saves.

## Integration boundaries

The public engine entry works in Node and browser bundles. UTF-8 Base64 and synchronous HMAC-SHA256 preserve existing transfers. The React app owns browser storage, rendering and service worker registration.

## Development

- `npm run build`: compile TypeScript and declarations into `dist`.
- `npm test`: build and run the Node regression suite.
- `npm run verify`: build and run engine smoke checks.
- `npm run simulate`: demonstrate optional care and a safe multi-day break.
- `npm run watch`: watch TypeScript sources.

See [QUICKSTART](QUICKSTART.md), [EXAMPLES](EXAMPLES.md), and [LICENSE](LICENSE).

## Docker test deployment

Build the PWA and start its static web container from the repository root:

```sh
npm run build:app
docker compose -p urban-gigaquark up --build -d
```

The service joins the existing external Docker network `accessup` with the alias `urban-gigaquark`. The existing Caddy proxy can route a dedicated path with:

```caddyfile
redir /urban-gigaquark /urban-gigaquark/ 308
handle_path /urban-gigaquark/* {
    reverse_proxy urban-gigaquark:80
}
```

Rebuild and run the same Compose command after app changes. The service worker and its cache operate within the deployment path. If Cloudflare Rocket Loader is enabled on the test domain, exclude the PWA path so cached HTML can start its scripts offline.
