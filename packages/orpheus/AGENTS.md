# package `@miadi/orpheus`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Renamed from `@miadi/ava8` on 2026-12-25 (jgwill/Miadi#1420). Consumers' code and stylesheets hold the
  `Ava8…` exports, the `ava8-cursor` class and the `data-ava8-*` attributes, so those keep their names.
- 0.6.0 (the tempo of a score, what could not be read, half a MIDI file, exit 2): jgwill/Miadi#1432.
- 0.5.2 (`orpheus midi`'s answer, `verify --keeps`, the node range): jgwill/Miadi#1432. The range is jsdom's own, and
  `test/publish.test.mjs` fails when the two differ, so a jsdom bump carries the new range here.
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

## Moved from the README

### Absorbed from

Source prototype: `jgwill/Ava8@3cf080a` (branch `main`), plus the CLI exploration on
`origin/codex/explore-creating-distributable-package-with-cli-2025-06-21-22-18-57`
(`bin/chaosophia.js`, `SPECIFICATIONS.md`). The prototype is read only — nothing in
these packages writes back to it.

Rendering existed twice in the prototype and the two copies disagreed:
`components/abc-notation-renderer.tsx` loaded abcjs from a jsdelivr `<Script>` pinned at
`6.2.2`, `components/music-notation.tsx` dynamic-imported the npm module (declared
`"abcjs": "latest"`). The absorption reconciles them into one renderer with a pluggable
loader strategy.

Four defects found in the prototype are closed on the way in: `noteToMidiNumber`
throwing instead of returning `NaN`, the playback end-timer being cleared on stop, the
iOS audio-unlock listeners no longer accumulating, and melody storage no longer
answering a missing credential, a malformed melody and a network outage with the same
HTTP 500.

Moving the `jgwill/Ava8` app itself onto these packages, file by file:
`rispecs/MIGRATION-from-Ava8-app.md`.

### Documents

Every one of these ships inside the published tarball.

| Document | Holds |
| --- | --- |
| `rispecs/ABSORPTION-CONTRACT.md` | the four-package API surface and the testing bar |
| `rispecs/ava8-umbrella.spec.md` | why this package exists: the distribution the prototype had no way to offer |
| `rispecs/MIGRATION-from-Ava8-app.md` | prototype file → replacement import, one row per file |
| `example/README.md` | how to run the three consumers |

The sibling READMEs are on npm:
[`@miadi/orpheus-core`](https://www.npmjs.com/package/@miadi/orpheus-core),
[`@miadi/orpheus-abcjs`](https://www.npmjs.com/package/@miadi/orpheus-abcjs),
[`@miadi/orpheus-react`](https://www.npmjs.com/package/@miadi/orpheus-react),
[`@miadi/orpheus-atelier`](https://www.npmjs.com/package/@miadi/orpheus-atelier),
[`@miadi/orpheus-measure`](https://www.npmjs.com/package/@miadi/orpheus-measure).

### Build and test

```bash
npm run build   # tsc -p tsconfig.build.json, strict
npm test        # build, then node --test test/*.test.mjs
```

Every CLI verb is exercised as a real child process, with assertions on exit codes and
on the bytes that reach stdout and disk. The server is driven over real HTTP. The
storage layer runs against a real filesystem. `example/node/compose.mjs` is run as a
consumer and its output files are parsed back.

