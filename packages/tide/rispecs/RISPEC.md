# RISPEC: @miadi/tide

RISE = Reverse-engineer, Intent-extract, Specify, Export.

**Desired outcome:** any Miadi surface sees what every agent on the machine is doing and
answers the one that waits, and no keystroke reaches a pane without consent.

**Current reality:** 0.6.1, pinning `@miadi/tide-contract` 0.3.2. Reads context over the daemon socket (`miadi.tide.daemon.v2`) with
the `tide` CLI as fallback; sends through tmux `send-keys` or the herdr CLI with argument
arrays, never a shell; drives `plannotator-tui` for reply annotation. Types come from
`@miadi/tide-contract`.

**Contract:**
- Read verbs: `getContext`, `getTerminals`, `detect`, `peek`, `pingDaemon`, `describeTransport`.
- Steer verbs: `sendKeys`, `send`, `steerProposal`, the herdr verbs; plan builders are not gated.
- Steer gate on every executing send: live target, controller posture with an unexpired lease,
  interactive terminal. `humanConsentSteerGate(name)` is the only gate option accepted from
  outside, for routes that authenticated a person.
- Annotate: `fetchReply`, `listBlocks`, `mark`, `exportReview`, `deliver` (bound to the source pane).
- Configuration by environment: `TIDE_BIN`, `TIDE_SOCKET`, `MIADI_HOME`, `TIDE_TMUX_BIN`,
  `TIDE_HERDR_BIN`, `TIDE_ALLOW_NON_INTERACTIVE_RUN`, the `PLANNOTATOR_*` paths.

**Specification:** `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md`.
**Authority:** `package.json`, `src/`, `test/` and the published version remain truth.
**Verify:** `cd packages/tide && npm test`.
