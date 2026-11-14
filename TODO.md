# Urban Gigaquark — Feature TODO

A roadmap for a relaxing Tamagotchi-style game. Pets never die, become sick, or fall below a neutral mood. Time away is safe, activities are optional, and the game never grades attendance or care. Every future feature must preserve this promise.

---

## 🔴 Core Engine

- [x] **Achievement system** — Celebrate shared activities and life stages, without sickness, streak, or perfect-care requirements.
- [x] **Lifelong companionship** — No death or sickness. Elder pets stay playable; older punitive saves recover automatically. Memorial/death flows are outside the vision.
- [x] **Species-specific bonus pacing** — Optional bonuses fade at species-specific rates toward a comfortable 50, never below it.
- [x] **Personality traits** — Six personalities shape bonus pacing and activity enjoyment without creating care obligations.
- [x] **Relaxed growth** — Life stages follow age, without care-quality or XP gates. Existing stages never regress.
- [ ] **Items and inventory** — Optional snacks, toys, and decorations with positive effects; no required medicine or upkeep.
- [ ] **Mini-games / activities** — Fetch, puzzle, nap, and training stat/XP actions exist; interactive mini-game interfaces remain.
- [ ] **Multi-pet interactions** — Positive visits already boost both pets. Add optional friendships; avoid rivalry penalties.
- [ ] **Breeding / offspring** — `breedPets(petA, petB)` returning a new egg with traits inherited from both parents
- [ ] **Weather / environmental effects** — Cozy settings and optional activity variety; no adverse weather penalties or healing requirements.
- [x] **Event / notification hooks** — Growth, achievement, and waking events only; no distress or low-stat warnings.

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
- [ ] **Optional celebrations** — User-controlled milestone notices only; no critical-stat, absence, or return-to-prevent-harm notifications.
- [ ] **QR code generation** — `encodePet` produces a base64 string but no bundled QR rendering; provide a thin optional helper or recommend a specific library
- [ ] **Camera QR scanner** — reference implementation for scanning a pet QR code using the device camera (WebRTC / `getUserMedia`)
- [ ] **PC hub UI** — a desktop/web interface to manage a collection of stored pets with drag-and-drop between storage and active slots
- [ ] **Sprite / animation assets** — each `PetSpecies` and `LifeStage` combination needs visual assets; define a naming convention and asset manifest format
- [ ] **Sound effects** — Optional gentle audio for activities, growth, and cozy ambience, with mute controls.

---

## 🔵 Polish & Long-Term

- [ ] **Personal memories** — Optional scrapbook of shared activities and milestones; no care grades or competitive care leaderboards.
- [ ] **Localization (i18n)** — mood names, species names, life-stage labels, and achievement text are English-only enum strings
- [ ] **Accessibility** — any UI integration needs keyboard navigation and screen-reader labels for all interactive elements
- [ ] **Activity pacing** — Optional animation/input pacing for a calm interface; activities remain available without mandatory cooldowns or attendance rewards.
- [ ] **Telemetry / analytics opt-in** — optional anonymous usage data to understand how pets are cared for across the player base
