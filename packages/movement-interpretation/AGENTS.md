# package `@miadi/movement-interpretation`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers live here (jgwill/Miadi#685).

- Specification of record: jgwill/miadi-orchestration-kit
  `rispecs/orpheus-episode-companion/04-live-movement-interpretation.spec.md` (the Orpheus episode
  companion's interpretation layer). The land side: jgwill/eury `rispecs/lan-capture-companion/04-movement-capture.spec.md`.
- Grounding: `foundations/live-movement-interpretation/` (stub, lanes LMI1 to LMI5 to run) and
  `foundations/movement-capture-and-networked-musical-expression/`.
- Pairs with `@miadi/movement-conductor` (frames, `WekinatorOutputListener`) without depending on it:
  frames are taken by shape (`values`, `at`).
- Zero runtime dependencies on purpose: it must run in node in Termux on the phones.
- Latency figures in the spec come from `scripts/bench.mjs`. Re-run it on a device before quoting a
  phone figure.
