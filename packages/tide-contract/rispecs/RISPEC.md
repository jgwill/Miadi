# RISPEC: @miadi/tide-contract

RISE = Reverse-engineer, Intent-extract, Specify, Export.

**Desired outcome:** when the Python runtime changes the shape of an answer, the difference
shows up here first, before any TypeScript caller breaks.

**Current reality:** 0.3.1. `schema/tide-api.schema.json` and hand-written types in
`src/index.ts`; a test fails when the two disagree. Constants `TIDE_CLI_COMMAND`,
`TIDE_STATE_ROOT_ENV`, `TIDE_DEFAULT_STATE_ROOT`, `TIDE_DAEMON_CONTRACT_VERSION`
(`miadi.tide.daemon.v2`) are mirrored in the schema's `x-tide`.

**Contract:** live context, terminals and detection, peek and steer results, herdr inventory and
agent status, episode lanes. Results that differ by multiplexer are discriminated by
`multiplexer` (absent means `tmux`).

**Tension held open:** ironsilk 0.9.35 adds `agent`, `window_index` and `pane_index` to each
terminal of a snapshot (`rispecs/tide-runtime/15-agent-continuity.spec.md`). `TerminalContext`
does not declare them yet.

**Specification:** `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md`.
**Authority:** `package.json`, `schema/`, `src/`, `test/` and the published version remain truth.
**Verify:** `cd packages/tide-contract && npm test`.
