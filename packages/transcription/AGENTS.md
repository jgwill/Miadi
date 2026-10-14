# package `@miadi/transcription`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The `transcription` aspect of the composition-recorder suite
  (miadisabelle/gmtermux `rispecs/composition-recorder/composition-recorder-suite.spec.md`), and the partner of the
  `transcription-decomposer`. Its own specs: `rispecs/transcription.spec.md` and the RISE pair
  (no longer shipped; the code cites them in comments only).
- Legacy compositions are the five frozen gmtermux composition trees
  (`compositions-nyro/…`).
- The corpus figures (1064 segments, 86 labels, the correction table) were measured against
  those trees.
- The README's `npm i @miadi/transcription@alpha` installed 0.1.0-alpha.0 while `latest` was
  0.3.1; fixed 2026-09-25.

### History of the producing half (moved from the README)

The seam was not always there. `transcribeTake()` lived here until 0.2.0,
extracted from the recorder monolith's `transcribeAudio` on 2026-07-24 — three
weeks before `@miadi/capture-service` extracted the same contract from the same
monolith, because this package was sitting unmerged on a branch and could not be
found. Two packages then declared a type named `TranscriptionSidecar`. The
producing half is gone from here; `capture-service` owns it alone.

