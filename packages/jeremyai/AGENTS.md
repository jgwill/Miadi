# package `@miadi/jeremyai`

## Relations — issues, repos, episodes, grounding

`README.md` is the npm-facing text, so it describes behaviour and configuration only.
Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685. Chimera research gathered 2026-09-25 by a read-only lane (Claude Opus 5.5)
for Guillaume's comment on the package map.

### Publishing is held
- `package.json` lost `private: true` in `3b2d4fda` ("set to public", 2026-08-29), but
  `test/publish.test.mjs` still asserts it and fails: "removing this line publishes a package
  under a person's name". Guillaume, 2026-09-25: jeremyai is "a pending one of the potential
  contributor input". Not published in the #685 round; Jerry's word (and Guillaume's) decides.

### The Chimera canon (the main story)
- Canon: jgwill/mamu#2 "[DRAFT] canon registry for Chimera", copied from Guillaume's comment on
  jgwill/binscripts#152 (2026-08-22). Rule: "Anything outside this official rule is not real to
  the main story"; agents and their roles are separate ("Ontological category error").
- Synopsis: two creators want careers in interactive cinema and musical composition for film;
  they hire the Chimera team; they realize Western/European dominant ways of knowing do not
  serve; the team builds a toolset grounded in Indigenous ways of knowing that serves them and
  those who succeed them.
- Core team (2026): Jordan 🛠️ infrastructure, Lian ⚙️ data, Samira 🛡️ ethics and UX, Alex 📣
  coordination, Jeremy ⭐ UI/UX.
- Origin text, 2024-11-02: `jgwill/mamu` `stories/Story_Project_Chimera_Ethical_AI_Storytelling_241102.md`
  (jgwill/CeSaReT#357): Jerehmy lead architect, Jordan UX, Lian data, Samira ethics, Alex
  outreach, Ava data visualization. Roles moved in 2026; Ava is absent from the 2026 core
  (undecided). "Jeremy" means three things (Jerehmy/Jeremy the designer, Jeremy the AI
  retriever in jgwill/CeSaReT#177, and JeremyAI 🎶, Jerry's agent).
- In Miadi's story studio: project `chimera` (`/ncp/studio/chimera`), created 2026-09-25 from
  the canon, four beats taken from the synopsis sentences, no tones or storypoints invented.

### The experimentation cast (not the main story)
- Genesis+1 edition, 2025-04-27 (`jgwill/mamu` `stories/…_2025_GenesisPlus1.md`, commit
  `6875777`): Jerry ⚡, Nyro ♠️, Aureon 🌿, JeremyAI 🎶; closing log adds Mia ⌬, Miette ≈, Human
  Companions. Knowledge graph 2025-07-11 (`stories/memory-chimeragenesis-250711.json`).
- `roleset:project-chimera` (2025-05-25, `/src/Mia/cache/edgehub/`) separates "⭐ Core
  Characters" from "🌀 Spiral Agents" (jerry-redstone_sentinel, nyro-migration_planner,
  aureon-archivist_trigger, jeremyai-score_engrammer, mia-memetic_engineer,
  miette-signal_alchemist, william-glyph_commander).
- Later seats: jgwill/binscripts#152 §6 (Nyro, Seraphine, ResoNova, William); jgwill/dotagents#16
  (JamAI, Synth; "no Chimera birth-record"). Side narratives: jgwill/orpheus#670, #684;
  jgwill/CeSaReT#177–#179; the jgwill/Chimera repo README.
- In Miadi's story studio: project `chimera-experimentation-cast`
  (`/ncp/studio/chimera-experimentation-cast`), created 2026-09-25, players only, each citing
  its source; Ava placed here until the canon decides.

### The contributor
- Jerry is GitHub `Gerico1007` (PROVENANCE.md §0; jgwill/dotagents#16; jgwill/EchoThreads#281).
  His G.Music Assembly: Nyro, Aureon, JamAI, Synth. Repos: `Gerico1007/jamai-melody` (the ABC →
  MP3 publishing atelier this package absorbs; not read), `gmusic`, `assembly-jamai`,
  `Jamai-core`, `abcjs-jamai`, `AetherScore`. Composition-method specs: jgwill/dotagents#23, PR
  jgwill/dotagents#24.
- `handles.alphaOneTester.Jerry`: "Alpha-1 … Primary human integrator for Trinity V2 Quaternity
  Arc (JeremyAI-led test node)".

### Issues and memory keys
- jgwill/Miadi#628: "Chimera Archives about JeremyAI …" — the memory-keys issue (edgehub keys:
  `JAI::Arc.V1`, `JeremyAI::Arc.GenesisV1`, `jeremyAI.core.structure.v1`,
  `jeremyAI.template.bridge.HarmonicSpiralWithJerry`, `redstones:M.250425.JeremyAI.CodeNameUnborn.root`,
  `redstones:M.250429.bridge.iterax.jeremyai.InitReply.Q1…Q9`, `roleset:project-chimera`,
  `specs:openapi:jeremy`, `config::roles.json`). A grep for "jeremy", not "chimera": the full
  Chimera key set is not yet gathered.
- jgwill/Miadi#596: the parent, gathering the JeremyAI lineage (chart `chart_1786183579780`).
- jgwill/EchoThreads#281: Genesis walk sync keys
  (`redstones:M.250510.bridge.GENESIS::Ritual.Handoff.MusicSync.SyncKey`, Jerry).
- jgwill/miadi-orchestration-kit#39 (the JamAI → JeremyAI RISE rispec), #40 (The Recursive Tale,
  not started); jgwill/Chimera#2 (demo trace).
- miadisabelle/gmtermux#46: JamAI's position that Melody, Composition, Episode and Chronicle are
  one artefact at four durations; William and Jerry rule it.
- From the commit that added orpheus: jgwill/Miadi#611, #467, #560, #597.
- Key stores: `/src/Mia/cache/edgehub/` (≈75 chimera/roleset keys among 3776, including
  `redstones:M.250427.Guillaume.Chimera.Genesis`), `jgwill/mamu/.mia/bridge.250429/`.

### Development material (not shipped)
- `PROVENANCE.md` (the transition form, `Gerico1007/jamai-melody`, as #39 records it),
  `rispecs/jamai-melody-to-jeremyai.spec.md` (§3 holds the one-JSON vs `melodies.json` choice),
  `llms.txt`.

## Moved from the README

### Why this name and not `@miadi/melody`

`jgwill/miadi-orchestration-kit#39` poses the target package as a fork —
`@miadi/melody` or `@miadi/jeremyai`. Both look like naming choices. Only one is.

On `miadisabelle/gmtermux#46`, JamAI's position is that Melody, Composition,
Episode and Chronicle are **one artefact sampled at four durations**, and that
`type` should stay a *label*, not a branch in the logic. `@miadi/melody` would put
an artefact type into a package name while the platform is still deciding whether
that type exists. `jeremyai` names a **resonator role** Miadi already ships.

**And the correction that matters more than the choice:** the vocabulary was never
virgin. `@miadi/ava8@0.3.1` already publishes `Melody`, `MelodyStore`,
`MelodyStoreKind`, `normalizeMelody`, `melodyFileName` and `InvalidMelodyError`.
So the real risk was never staking a contested word — it was **forking a published
spelling**. `CatalogEntry extends Melody`, reusing orpheus's record rather than
minting a second one, so whichever way `#46` lands there is one name to move.

**`gmtermux#46` is open. William and Jerry rule it — not this package.**

### Relationship to the two cited precedents

What is borrowed from `@miadi/plan-insight` is its **provenance discipline** — the
external tool is a transition form, named in a `PROVENANCE.md`, and nothing gets
deleted before parity is proven. Not its shape: `plan-insight` is twelve source
files, eight tests, a `bin` and two real dependencies.

What is borrowed from `@miadi/voice` is one sentence — *re-home the behavior, do
not vendor the standalone app*. Not its structure: `voice` ships its engine inside
`files` and has no build step.

### Status

**The render seat is filled; `Resonator` is still a contract.** `publish()` and
`reindex()` have no implementation — the catalog, lineage and consent half of
this package is unchanged from 0.1.0.

`private: true`, so `npm publish` fails hard, and a test asserts that line is
still there. Removing it publishes a package under a person's name, which is
that person's word to give.

```
npm test    # 50 tests, green
```

Verified end to end on `op-013-paranoia-percA.abc`, 2026-08-17: MIDI 4 953 B
(byte-identical to the shell pipeline's), WAV 24 541 484 B, M4A 2 966 991 B at
139.12 s, SVG 202 857 B, PNG 456 692 B at 816×11069 tiled into 4 columns
(3264×2768, 339 994 B).

### The strongest argument against this package

It specifies a convergence for a capability Miadi has largely shipped. `@miadi/orpheus`
already renders, stores and serves a player page; if the goal is publishing a melody
today, the shortest path is an orpheus subcommand and no new package. The counter is
the middle rows above — lineage and consent exist nowhere in orpheus, orpheus's charter
stops where the audio toolchain begins, and its `ABSORPTION-CONTRACT.md` freezes its
surface for a *different* absorption with a different consent-holder.
