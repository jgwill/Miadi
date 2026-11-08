# package `@miadi/songbird-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm, so it describes behaviour only. Pointers live here
(jgwill/Miadi#685).

- Lifted from miadisabelle/gmtermux `web/lib/songbird-take-card.js` `renderTakeCard`
  (gmtermux #52, #53), as P5 of the composition reuse map in jgwill/eury
  `rispecs/gmtermux-migration/composition-reuse-map.md`. Work ticket: jgwill/Miadi#776.
- The geometry is `@miadi/songbird`'s `layoutTake`; this package only draws it.

### Tests

`npm test` builds, then runs `node --test test/*.test.mjs` against `dist/` with jsdom and
React 19 (the bench of `packages/capture-ui`), with a Web Audio stand-in.
