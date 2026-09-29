# RISPEC: @miadi/tide-contract

RISE = Reverse-engineer, Intent-extract, Specify, Export.

**Desired outcome:** when the Python runtime changes the shape of an answer, the difference
shows up here first, before any TypeScript caller breaks.

**Current reality:** 0.3.2. `schema/tide-api.schema.json` and hand-written types in
`src/index.ts`; a test fails when the two disagree. Constants `TIDE_CLI_COMMAND`,
`TIDE_STATE_ROOT_ENV`, `TIDE_DEFAULT_STATE_ROOT`, `TIDE_DAEMON_CONTRACT_VERSION`
(`miadi.tide.daemon.v2`) are mirrored in the schema's `x-tide`.

**Contract:** live context, terminals and detection, peek and steer results, herdr inventory and
agent status, episode lanes. Results that differ by multiplexer are discriminated by
`multiplexer` (absent means `tmux`).

**Pane agents:** from 0.3.2, `TerminalContext` declares the `agent`, `window_index` and
`pane_index` that ironsilk 0.9.35+ sends (`rispecs/tide-runtime/15-agent-continuity.spec.md`).
The 0.3.1 schema's `additionalProperties: false` rejected all 52 terminals of gaia's live
snapshot on 2026-09-29 (commit 83dec8c8).

**Specification:** `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md`.
**Authority:** `package.json`, `schema/`, `src/`, `test/` and the published version remain truth.
**Verify:** `cd packages/tide-contract && npm test`.
