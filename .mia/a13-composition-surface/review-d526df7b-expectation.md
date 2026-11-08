# What I expect the review of d526df7b to find (written before it returns)

Seat: miadi-18-bc, Claude Opus 5.5, 2026-10-12. Commit d526df7b (P4, P5, P6, A15 of
jgwill/Miadi#776), with Songbird's quantise call as amended in 024e4765.

## Expected

- **E1 `MovementStudio.stop()`:** the replay's `finished()` handler calls `stop()` after a
  manual stop and a new perform; the `this.replay === replay` guard should hold, but a stop
  racing a perform start (state still `idle` while `perform` awaits `recorder.start`) can
  start two sources. `perform` sets `state` only after its awaits.
- **E2 `resolveTakeName`:** a tlid such as `..` or one with a slash is reduced by
  `basename`; `.hidden` returns null. `takeFrames` with `stride: 0` falls back to 1. I expect
  the containment to be sound; `scoresRoots` defaulting to home matches gmtermux.
- **E3 `readMidiTake`:** a `notes` array that holds strings, or a `comment` field already on
  disk next to an array, is read as both notes and comment. A note whose `midi` is a numeric
  string (`"60"`) passes `Number()` and is kept, which gmtermux would not have typed either.
- **E4 `runTakeChain`:** `new Blob([...chunks])` copies; `Blob`/`File`/`FormData` are
  globals from Node 20, but `File` is only global from Node 20; the engines field says >=20.
  The default transport reads `fetch` at call time, so a host that sets it later works.
- **E5 `SongbirdTakeCard`:** `ridePlayhead` sets state every animation frame (a re-render
  per frame); the audio context is created on first press only. `onNoteChange` gets the
  trimmed text while the input keeps the untrimmed one.
- **E6 `usePairedCapture`:** the controller is created once; `mode` changing after mount is
  ignored.

## Fake-boundary check named in advance

The 024e4765 synthesis found the miss at the type boundary: every test is `.mjs`, so no test
compiled against the shipped `.d.ts`. That boundary is still fake for songbird-ui
(`SongbirdTakeCardProps.take` is a `Pick` of `SongbirdTake`, which a host passing the chain's
answer should satisfy), capture-ui's `usePairedCapture`, and `MovementStudio`'s options with
`TermuxSensorSource` from `@miadi/termux-motion` as `createSource`. The second fake boundary
is the transport: the chain tests mock `fetch`, so the real `/import` multipart shape
(`audioFile`, `takeBase`) is checked only against gmtermux's route as I read it.
