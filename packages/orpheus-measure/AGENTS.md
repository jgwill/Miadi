# package `@miadi/orpheus-measure`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Renamed from `@miadi/ava8-measure` on 2026-12-25 (jgwill/Miadi#1420).
- `./recording` (0.3.0) comes from `claude/orpheus-companion/music/recording.mjs` of jgwill/miadi-orchestration-kit, where Orpheus
  still reads its own copy until this version is on npm: jgwill/miadi-orchestration-kit#300 and
  jgwill/miadi-orchestration-kit#306. The plugin's copy goes when the plugin takes this package. Until then a change to one is made in both.
- `keepsNotes` and the `keeps` claim: jgwill/Miadi#1432.
- The manifest names no author yet: leave the field empty. The name comes with a later patch release.
- Source prototype: `jgwill/Ava8@3cf080a` (private). The family's contracts ship no longer:
  `packages/orpheus/rispecs/ABSORPTION-CONTRACT.md` (the four-package API surface and testing
  bar), `ava8-umbrella.spec.md`, `MIGRATION-from-Ava8-app.md`.
- Guillaume, 2026-09-25: the orpheus packages have not yet delivered anything concrete toward the
  musical composition platform (the symphonic part of relational production). A contributor
  and audience, Jerry (GitHub Gerico1007, the G.Music Assembly: Nyro, Aureon, JamAI, Synth), has
  worked in this universe; his input is pending. `@miadi/jeremyai` builds on every orpheus
  package. See `packages/jeremyai/AGENTS.md` for the Chimera canon and the related issues.
- In the Chimera story era, Ava8 appears as the glyph orchestrator
  (`roleset:project-chimera`, `ava8-glyph_orchestrator`) and as a horizon platform ("JamAI
  platform / Ava8 (~2027)", jgwill/dotagents#16).
