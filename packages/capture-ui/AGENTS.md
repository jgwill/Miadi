# package `@miadi/capture-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Vocabulary law: `rispecs/capture/capture-vocabulary.spec.md` (captures, takes, belongings, inbox).
- Hosts in view: miadisabelle/forgewright, the studio app, the Miadi app.
- "Frozen before the first await" is the Songbird rule; belonging timing (freeze at start /
  declare at stop / defer to inbox) is the timing ruling of the vocabulary law.

### Tests

`npm test` — builds, then `node --test test/*.test.mjs` against `dist/` with
jsdom + React 19, a mocked client, and no network anywhere: the same bench as
`packages/orpheus-react`. The belonging algebra (0/1/2, never xor), the timing
ruling (freeze at start / declare at stop / defer to inbox), and the id law
are asserted on the exact records that would travel.
