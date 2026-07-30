---
name: hermes-conductor
description: Drive @miadi/hermes-conductor to coordinate multiple agents — an in-process Board state machine, role nodes (Conductor / Builder / Reviewer / Scout), durable JSON snapshots, hooks-core terminal-event streams, and tmux/herdr multiplexer layouts. Use when embedding the conductor, driving its Board API, wiring role cycles, tailing terminal events, or running its CLI.
version: 0.3.0
license: MIT
---

# hermes-conductor

`@miadi/hermes-conductor` is a lightweight, embeddable coordination **kernel** for multi-agent work. It owns a board-level state machine and typed role nodes; it does **not** launch reasoning agents by itself. Reach for it when you need to hold and advance shared task/agent state, record terminal events, and lay out a multiplexer.

## Install

```bash
npm install @miadi/hermes-conductor
# then, to teach an agent how to use it, install this skill into the agent's skills dir:
npx hermes-conductor install-skills            # -> ./.claude/skills/hermes-conductor
npx hermes-conductor install-skills --dry-run  # preview, write nothing
npx hermes-conductor install-skills --dir ~/.claude/skills
npx hermes-conductor install-skills --force     # overwrite a skill you have since evolved
```

## CLI

```bash
hermes-conductor status          # print the current board-state snapshot
hermes-conductor events          # list terminal-event JSONL files in the session dir
hermes-conductor mux --session X # emit a tmux setup script (pipe to bash)
hermes-conductor install-skills  # install the teaching skill(s) into .claude/skills
hermes-conductor help
```

Environment: `CONDUCTOR_SESSION_ROOT`, `CONDUCTOR_SESSION_ID`, `CONDUCTOR_LOG_DIR`.

## Programmatic API (public barrel)

```ts
import {
  Board,                         // state machine + typed event emitter
  makeAgent, makeTask, makeTerminalEvent,
  conductorCycle, builderCycle, reviewerCycle, scoutCycle,
  FileBoardStateStore, parseConductorState,   // durable persistence
  recordTerminalEvent,           // hooks-core sink (JSONL)
  defaultLayout, filterEventsForPane, tmuxScript,
  shellQuote, paneEventLogPaths, paneTailCommand,   // multiplexer helpers
  resolveSessionRoot,
  installSkills                  // install these teaching skills programmatically
} from "@miadi/hermes-conductor";
```

## Coordination model

The **Conductor** plans and routes: it reads `board.getState()`, turns intent into `TaskContract`s (`makeTask`), and assigns each pending task to an idle **Builder**. All routing is **in-process** over a single `Board` — there is no built-in cross-process transport.

Real task progression — a Builder finishing does **not** mean done; the Reviewer must approve:

`pending → assigned → in_progress → review_requested → review_approved → done`

Rejection returns the task to `pending`; a lock conflict leaves it `blocked`; execution failure leaves it `failed`.

```ts
const plan = {
  planId: "plan-540",
  goal: "wire the receiver",
  endingCondition: "task reviewed and done",
  createdAt: new Date().toISOString()
};
// Constructor is plan-first — NOT `new Board({ store })`.
const board = new Board(plan, undefined, {
  runId: "run-540",
  store: new FileBoardStateStore(snapshotPath)
});
board.registerAgent(makeAgent("builder"));
board.start();
// makeTask has no `role` field — use title/description/priority.
board.addTasks([makeTask({ title: "wire the receiver", description: "…", priority: "normal" })]);
await conductorCycle(board, { /* planner opts */ });   // async — returns a Promise
```

Note: the package exports only `.` — `require("@miadi/hermes-conductor/package.json")` fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`; use `npm ls` / `npm view` for version evidence.

## Durability

State is persisted as atomic JSON snapshots. On load, `parseConductorState` **validates rigorously** — tasks, board/agent/file events, completion artifacts, and human-steering responses are type-checked, so a corrupt or malformed snapshot is refused rather than silently trusted.

## Terminal events & multiplexer

`recordTerminalEvent` writes typed `TerminalEventContract`s into hooks-core sessiondata JSONL; `tmuxScript` / `defaultLayout` / `filterEventsForPane` render a per-pane layout. `shellQuote`, `paneEventLogPaths`, and `paneTailCommand` build safe per-pane tail commands.

## Agent-to-agent (A2A) — read before wiring

The package **advertises** A2A routing but does not yet wire it: its only cross-package import is `@miadi/hooks-core`. A2A exists elsewhere in the monorepo (web app v1 Redis broker, web app v2 typed coordinator). ⚠️ The Python `miadi_py` IA2A receiver is **deprecated / unmaintained — do not build on it.** The intended first connection ("the one wire") is a poll-and-ingest bridge into the Board (`makeTask` → `board.addTasks()`) fed from a *maintained* A2A surface — the typed v2 path (`/api/a2a/v2/send`, backed by `@miadi/a2a-contracts`) is the candidate; confirm it is current before wiring.

See the shipped map at `node_modules/@miadi/hermes-conductor/docs/a2a-landscape.html` for the full landscape and the two integration seams (in-process lifecycle harness + the A2A wire).
