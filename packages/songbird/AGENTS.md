# package `@miadi/songbird`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour only.
Pointers into this repo's issues and other repos live here (jgwill/Miadi#685).

- Lifted from miadisabelle/gmtermux `web/lib/songbird-capture.js` and the pure half of
  `web/lib/songbird-take-card.js` (gmtermux #51, #52, #53, #56, #57), as P5 of the
  composition reuse map in jgwill/eury `rispecs/gmtermux-migration/composition-reuse-map.md`.
  Work ticket: jgwill/Miadi#776.
- The default routes of `httpSongbirdTransport()` are the ones gmtermux's Pixel Recorder served.
- The live lane (`src/live.ts`) keeps the numbers of gmtermux's lane
  (`web/pixel/views/composition-detail.js`, `sbStartLiveLane`, miadisabelle/gmtermux#54). What a
  tuner reads comes from gmtermux's Songbird page (`processAudio`, miadisabelle/gmtermux#50):
  `LiveRead.holding` is what that page counted in its key histogram, and it switched to byte data
  after 15 reads in the same way.
- Consumes `@miadi/orpheus-core` (MIDI writer, quantiser) and `@miadi/orpheus-measure/voice`
  (`keyOf`, `NOTE_NAMES`). The transcription itself (`pitchFrames`, `segmentNotes`) is the
  host's `analyze`, which a server answers with `@miadi/orpheus-measure/voice` over
  `@miadi/capture-service`'s `decodeMonoF32`.
- Domain law: `packages/musical-composition/README.md`, "Songbird belongs here".

### Tests

`npm test` builds, then runs `node --test test/*.test.mjs` against `dist/`. The gmtermux
tests songbird-capture, songbird-chain and songbird-take-card are ported with fetch
mocked; the import route's naming test and the pixel views stay with gmtermux.
