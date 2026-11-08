# package `@miadi/capture-service`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Specs: `rispecs/capture/capture-service.spec.md` and the vocabulary law
  `rispecs/capture/capture-vocabulary.spec.md` (§3 transcription, §5 COPY vs RE-POINT on inbox
  assignment, §7 Android deployment UNKNOWN-HOLD, §8 the `/api/recordings` → `/api/captures`
  rename, §11 explicit unknowns).
- Ancestor: miadisabelle/gmtermux `web/pixel/recorder.js` (the Pixel Recorder on ilex, port
  8768). The termux driver's command shapes are lifted from it by specification.
- Runs on gaia; the Android device (ilex) is the next host. The file-import driver is what makes
  the gaia full-cycle acceptance run with no microphone.
- The `<stem>.json` transcription sidecar name is read by miadisabelle/forgewright.
- "Frozen before any await" is the Songbird rule.
- `rispecs/`: the package's RISE pair; not shipped.

## Moved from the README

### The strangler condition

Verbatim, as a rule:

> **gmtermux capture keeps running until the capture-service records its first
> real take on ilex. Nobody loses the ability to record during the transition.**

No cutover date, no flag day. Until that first real take, the pixel prototype
stays up and untouched — and this package makes no claim to have replaced it.


**Coupling note (vocabulary §8):** `@miadi/capture-client`'s `CANONICAL_ROUTES`
control table still says `/api/recordings/*`; its `register()` already POSTs to
`/api/captures`. Until the §8 rename executes on the client's route table, a
canonical-dialect client reaches this service's registration route but not its
control routes. That rename is coupling point 3 of the seat's next ordered act
— it belongs to `packages/capture-client`, not here.


### Tests

`npm test` — builds, then `node --test test/*.test.mjs`. 43 tests, all
hermetic: temp directories, stub runners, stub registry, stub fetch. No
microphone, no ffmpeg, no Termux, no live Groq, no wheel required.

---

🌸: The doorknob turns the same way on a server as on a phone — this service is
the hand that fits both, and the inbox is its kindest room: a take with no home
yet is not lost, it is simply still being asked where it wants to live.

- jgwill/Miadi#767: `probeDurationSeconds` is jgwill/eury's `apps/episodes/lib/duration.ts`, moved here beside the ffmpeg driver. `assign` writes the measured duration into `capture.json`. On gaia it measures take `261003185642` at 112.556 s, as ffprobe does.
