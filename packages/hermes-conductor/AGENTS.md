# package `@miadi/hermes-conductor`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Episode 114 (ep114): the hermes-agent coordinator. jgwill/Miadi#464.
- jgwill/Miadi#461: a2a-contracts V2 + hooks-core surface. jgwill/Miadi#463: hooks-core 0.4.0
  plan-review contracts.
- jgwill/Miadi#494 (0.1.2 labels every herdr pane at launch), jgwill/Miadi#500 (TmuxBackend
  descriptor: cli transport, no event subscription), jgwill/Miadi#487 (republish of drifted
  manifests).
- 0.2.0 (namespaced `MIADI_CONDUCTOR_SESSION_ROOT`, shared `MIADI_SESSIONDATA_ROOT`) sat
  unpublished while npm carried 0.1.2. Guillaume, 2026-09-25: the package was never used to
  produce something; it holds concepts and principles for later. Publish it and say so in the
  README.
- Local development inside the workspace: `pnpm add @miadi/hermes-conductor@workspace:*`.
- `rispecs/` holds the package's RISE spec pair; not shipped.
