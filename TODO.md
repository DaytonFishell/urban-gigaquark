# Urban Gigaquark — Feature TODO

A prioritized list of features needed to make this a fully functional virtual pet game/platform.

---

## 🔴 Core Engine (Missing Logic)

- [ ] **Achievement system** — `achievements` field exists on `Pet` but no logic awards them; implement achievement checks (e.g. "Fed 100 times", "Reached Elder stage", "Never got sick")
- [ ] **Pet death / retirement** — no handling when `health` reaches 0; define what happens (death animation, memorial, restart flow)
- [ ] **Species-specific stat decay** — all species share identical decay rates; each species (`Dog`, `Cat`, `Bird`, `Fish`, `Lizard`) should have unique hunger/happiness/energy multipliers
- [ ] **Personality traits** — add a `personality` field that modifies decay rates and action bonuses (e.g. lazy, energetic, shy)
- [ ] **Care-quality-based evolution** — current evolution is purely age-gated; tie `lifeStage` progression to care history / experience thresholds so neglected pets evolve differently
- [ ] **Items and inventory** — add `inventory` field to `Pet`; implement consumable items (food types, toys, medicine) with varying stat effects
- [ ] **Mini-games / activities** — `playWithPet` is a single function; add distinct activity types (fetch, puzzle, nap) that award different stat/XP combinations
- [ ] **Multi-pet interactions** — implement `interactPets(petA, petB)` for friendship/rivalry mechanics and stat effects
- [ ] **Breeding / offspring** — `breedPets(petA, petB)` returning a new egg with traits inherited from both parents
- [ ] **Weather / environmental effects** — location-based modifiers (Park in rain drains cleanliness faster; Vet visit accelerates healing)
- [ ] **Event / notification hooks** — the example code in `EXAMPLES.md` shows a `checkPetEvents` pattern; promote this into a first-class engine API (`onTick` callbacks or returned event list from `tickPet`)

---

## 🟠 Persistence & Sync

- [ ] **Conflict resolution strategy** — `sync.ts` has revision tracking but no documented merge strategy when two devices both modify the same pet offline
- [ ] **Server-side storage adapter** — provide a reference adapter interface (IndexedDB, SQLite, REST) so integrators don't have to write one from scratch
- [ ] **Auto-tick on load** — document and/or export a helper (`loadAndTick`) that handles the common pattern of catching up elapsed time on deserialization (repeated in `EXAMPLES.md` in multiple places)
- [ ] **Import deduplication** — prevent duplicate pets appearing in a collection when the same QR code is scanned twice
- [ ] **Export format versioning** — plan a migration path for when `Pet` schema changes; `engineVersion` exists but no upgrade migration code

---

## 🟡 Developer Experience

- [ ] **Test suite** — no automated tests; add unit tests for `tickPet`, `feedPet`, `healPet`, serialization round-trips, and edge cases (zero stats, max age, NaN guards)
- [ ] **Validation on `createPet` inputs** — no guards against empty name or invalid species value at runtime
- [ ] **`tickPet` cap on `dtMinutes`** — extremely large time gaps (e.g. months offline) produce unrealistic stat floors instantly; add an optional max-tick-per-call cap
- [ ] **`PetConfig` presets** — export named difficulty presets (`EASY_MODE`, `NORMAL_MODE`, `HARD_MODE`) as part of the public API rather than leaving them to example code only
- [ ] **JSDoc / TypeDoc site** — all public functions have JSDoc comments but no generated documentation site

---

## 🟢 Platform Integrations (Out of Engine Scope, But Needed for Full Product)

- [ ] **Browser PWA shell** — service worker, manifest, offline caching for a playable phone-side app
- [ ] **Push notifications** — alert the user when a stat is critically low while the app is in the background
- [ ] **QR code generation** — `encodePet` produces a base64 string but no bundled QR rendering; provide a thin optional helper or recommend a specific library
- [ ] **Camera QR scanner** — reference implementation for scanning a pet QR code using the device camera (WebRTC / `getUserMedia`)
- [ ] **PC hub UI** — a desktop/web interface to manage a collection of stored pets with drag-and-drop between storage and active slots
- [ ] **Sprite / animation assets** — each `PetSpecies` and `LifeStage` combination needs visual assets; define a naming convention and asset manifest format
- [ ] **Sound effects** — optional audio feedback for actions (feed, clean, play, level-up, death)

---

## 🔵 Polish & Long-Term

- [ ] **Leaderboards / care scoring** — `analyzePet` exists in examples; expose a canonical `careScore` in the engine and define a leaderboard API
- [ ] **Localization (i18n)** — mood names, species names, life-stage labels, and achievement text are English-only enum strings
- [ ] **Accessibility** — any UI integration needs keyboard navigation and screen-reader labels for all interactive elements
- [ ] **Rate-limiting actions** — nothing prevents calling `feedPet` in a tight loop to max out stats instantly; add a cooldown or diminishing-returns mechanic
- [ ] **Telemetry / analytics opt-in** — optional anonymous usage data to understand how pets are cared for across the player base
