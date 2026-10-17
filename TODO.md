# Urban Gigaquark — Feature TODO

A prioritized list of features needed to make this a fully functional virtual pet game/platform.

---

## 🔴 Core Engine

- [x] **Achievement system** — Implemented milestone checks after ticks and care actions, including feeding, Elder stage, and sickness history.
- [ ] **Pet death / retirement** — Engine sets isDead and blocks subsequent actions; death animation, memorial, retirement, and restart UI remain.
- [x] **Species-specific stat decay** — Species multipliers modify hunger, happiness, cleanliness, and energy decay.
- [x] **Personality traits** — Six personalities modify decay and care bonuses; legacy saves may omit personality.
- [x] **Care-quality-based evolution** — Progression uses age and XP thresholds and never regresses an existing life stage.
- [ ] **Items and inventory** — add `inventory` field to `Pet`; implement consumable items (food types, toys, medicine) with varying stat effects
- [ ] **Mini-games / activities** — Fetch, puzzle, nap, and training stat/XP actions exist; interactive mini-game interfaces remain.
- [ ] **Multi-pet interactions** — interactPets applies mood-based happiness and XP effects; persistent friendship/rivalry tracking remains.
- [ ] **Breeding / offspring** — `breedPets(petA, petB)` returning a new egg with traits inherited from both parents
- [ ] **Weather / environmental effects** — location-based modifiers (Park in rain drains cleanliness faster; Vet visit accelerates healing)
- [x] **Event / notification hooks** — tickPetWithEvents returns typed events for evolution, death, sickness, achievements, low stats, and waking.

---

## 🟠 Persistence & Sync

- [x] **Conflict resolution strategy** — Existing revision and equal-revision merge policy is documented and regression tested; see README limitations.
- [ ] **Server-side storage adapter** — provide a reference adapter interface (IndexedDB, SQLite, REST) so integrators don't have to write one from scratch
- [x] **Auto-tick on load** — loadAndTick validates JSON, catches up once with the configured cap, and supports an explicit clock.
- [x] **Import deduplication** — Documented ID-keyed upserts using storedPet prevent duplicate collection entries; repeated-scan regression test included.
- [ ] **Export format versioning** — engineVersion and a version-translator registry exist; explicit save-format migrations and unsupported-version policy remain.

---

## 🟡 Developer Experience

- [x] **Test suite** — Node test suite covers engine actions, numeric boundaries, serialization, cloning, sync, and offline catch-up.
- [x] **Validation on `createPet` inputs** — Runtime guards reject empty/non-string names and invalid species or personalities.
- [x] **`tickPet` cap on `dtMinutes`** — Finite nonnegative maxDtMinutes caps each call; defaults to one week. Numeric config validation included.
- [x] **`PetConfig` presets** — EASY_MODE, NORMAL_MODE, and HARD_MODE are exported with DEFAULT_PET_CONFIG.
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
