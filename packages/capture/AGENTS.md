# package `@miadi/capture`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Abstracted from miadisabelle/gmtermux, where TLID had been implemented three times.
  Extraction contract: `gmtermux/rispecs/composition-recorder/composition-recorder-suite.spec.md` (the `recording`
  aspect) and `gmtermux/rispecs/composition-recorder/recording.spec.md`.
- "Captures include video": Guillaume, "I wanna be able to shoot video".
- Context freezing at `start()` is the Songbird rule (the Songbird act of
  `@miadi/musical-composition`).
- Episode 097 (the `ep097-ceremony` example). Consumers: gmtermux, `@miadi/episode-capture`,
  `@miadi/capture-service`, `@miadi/movement-conductor`.
- `rispecs/`: the package's RISE pair; not shipped.
