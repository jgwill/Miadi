# package `@miadi/story-format`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Issues: jgwill/Miadi#1160 (the name and zod, decided by Guillaume on 2026-12-01), jgwill/Miadi#1157
  (the story lane, step N2). The episode's side of the relation is jgwill/Miadi#1161, in
  `packages/episodic-memory-schema/src/episode-story.ts`.
- Where it came from: miadisabelle/story-architect-foundational-package, the studio made with v0.
  `src/schema.ts` and `src/markdown.ts` are its `src/story/document.ts`. `src/ncp-convert.js` is
  its `scripts/ncp-to-story.mjs` without the command line. `test/` holds its two test files and its
  examples as fixtures. Its specification is `rispecs/story-format/` there. `rispecs/` here names it.
- Episodes: Episode 120 (miadi-chronicle://120) places the story lane before P4 of its film phases.
  Episode 560 (miadi-chronicle://560) holds the author's desk.

## Two places hold the shape until the studio consumes this package

The studio still carries its own `src/story/document.ts`. Until it imports this package, a change
to the format is made in both places in the same piece of work, and `test/ncp.test.mjs` holds the
converter to the studio's committed example byte for byte. When the fixtures here and the examples
there differ, one of the two has moved alone.

## Not in this package

- `@miadi/story-format/store`, the read-only store over `sa_stories` (A2 of the studio's
  `05-absorption.spec.md`). Step N5 of jgwill/Miadi#1157.
- A dependency on `@miadi/ncp-story-studio`. The converter reads a project as plain data and
  refuses what is not one, so NCP's types are not needed to call it.

## Check

```bash
cd packages/story-format && npm test
```
