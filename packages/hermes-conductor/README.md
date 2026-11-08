# @miadi/hermes-conductor

Coordinate several agents on one board: a plan, tasks, roles, file locks, and questions that
wait for a person.

This is an early coordination kernel. It was written for the Hermes agent and has not yet run
real work. What it holds are ideas that are implemented and tested: a board that survives a
restart, roles written as plain functions, file locks between builders, and a steering request
that waits for a person's decision before a task goes on. Treat it as a starting point for a
conductor, not as a finished service.

In the Miadi stack it belongs with the packages that steer agents. Where it meets the others:

| package | relation |
|---|---|
| `@miadi/hooks-core` | receives the board's terminal events as hook session data |
| `@miadi/tide` | reads and steers the agents in their terminal panes. Both drive tmux and herdr, and the board's multiplexer backends could hand their panes to tide |
| `@miadi/attention-core` | a human steering request is the same idea as an attention item, a question that waits for a person, and could be answered through that panel |
| `@miadi/a2a-contracts` | the board and task shapes follow its agent-to-agent interfaces |
| `@miadi/tide-contract` | board events could be carried through the tide runtime; `TerminalBindingRecord` is the append-only identity line Tide 0.9.35+ reads for Hermes and other agents |

## Session lifecycle and terminal identity

```ts
import { appendTerminalBinding, makeTerminalBinding } from "@miadi/hermes-conductor";

const record = makeTerminalBinding({
  event: "session.start",
  sessionId: "hermes-session-id",
  platform: "cli",
  tmux: { session: "miadi", window: 0, pane: 1, pane_id: "%7", socket: "/tmp/tmux-1007/default" }
});
appendTerminalBinding(record, process.env.MIADI_SESSIONDATA_ROOT ?? "/src/_sessiondata");
```

`tmux` is optional by design. Messaging and gateway sessions are real sessions
without terminal coordinates; adapters must not invent a pane for them. The
append-only line is compatible with IronSilk/Tide's agent continuity reader.

## Goals

- **Hermes-agent is the thinker, the conductor is the orchestrator.** Hermes-agent remains the
  reasoning agent; task routing, multi-agent coordination and the board lifecycle live here.
- **Typed contracts first.** Task and board payloads are typed (`TaskContract`,
  `ConductorState`, `TerminalEventContract`). No ad-hoc JSON is exposed to agents in the
  terminal.
- **Multiplexed terminals.** tmux and herdr share one backend contract while keeping their own
  pane identities.
- **hooks-core integration.** Terminal events are recorded into `@miadi/hooks-core` session
  data JSONL files, so any tool that reads hook events can consume them.

### What it is not yet

It is not a hosted orchestration service. It does not launch reasoning agents by itself,
provide a database or checkpointer, implement LangGraph, or subscribe to multiplexer events.
Those are future integration work.

## Installation

```bash
npm install @miadi/hermes-conductor
```

---

## Quick start

```ts
import { Board, makeAgent, makeTask, conductorCycle, builderCycle, reviewerCycle, staticPlanner } from "@miadi/hermes-conductor";

// 1. Create the board
const board = new Board({
  planId: "plan-1",
  goal: "Build @miadi/hermes-conductor",
  endingCondition: "package published and all tests green",
  createdAt: new Date().toISOString()
});

// 2. Register agents
const builder = makeAgent("builder", ["typescript", "pnpm"]);
board.registerAgent(builder);

// 3. Subscribe to terminal events (for your multiplexer panes)
board.on("terminal", (event) => {
  process.stdout.write(`[${event.channel}] ${event.message}\n`);
});

// 4. Start the board
board.start();

// 5. Conductor cycle: plan tasks and assign builders
await conductorCycle(board, {
  agentId: "conductor-1",
  plan: staticPlanner([
    { title: "Scaffold package", description: "Create package.json, tsconfig, src/", priority: "high" },
    { title: "Write core types",  description: "types.ts with TaskContract etc.",   priority: "normal" }
  ])
});

// 6. Builder cycle: execute assigned task
const result = await builderCycle(board, {
  agentId: builder.agentId,
  execute: async (task) => {
    // ... do real work, return completion artifacts
    return [{ kind: "diff", path: "packages/hermes-conductor/src/types.ts", summary: "+200 lines" }];
  }
});

// 7. Reviewer cycle: approve or reject
await reviewerCycle(board, {
  agentId: "reviewer-1",
  review: async (_task, _artifacts) => true   // auto-approve; add real logic here
});
```

---

## Architecture

```
ConductorState (board)
  ├── plan:          PlanContract
  ├── tasks:         TaskContract[]
  ├── assignments:   agentId → taskId
  ├── agents:        AgentProfile[]
  ├── fileLocks:     filepath → FileLock
  ├── humanSteering: requestId → HumanSteeringRequest
  ├── boardMetrics:  BoardMetrics
  └── terminalEvents: TerminalEventContract[]  ←── multiplexer streams

Role nodes (pure functions operating on the board):
  conductorCycle()  — plan tasks, assign builders
  builderCycle()    — execute task, lock files, report artifacts
  reviewerCycle()   — approve/reject, human-in-the-loop gate
  scoutCycle()      — scale builders up/down based on queue depth
```

### Event channels

| Channel | Events |
|---------|--------|
| `board`  | `board_started`, `board_stopped`, `plan_updated`, `tasks_planned`, `board_metrics_changed` |
| `agent`  | `builder_started_task`, `builder_completed_task`, `reviewer_approved`, `scout_scaled_builders`, `human_input_required`, … |
| `file`   | `file_locked`, `file_unlocked`, `lock_conflict_detected`, `lock_expired` |

---

## Durable state and human steering

```ts
const store = new FileBoardStateStore("/var/lib/hermes-conductor/board.json");
const board = Board.open(plan, store); // restores an existing run when present

const request = board.requestHumanSteering(taskId, "Approve or revise?", "reviewer-1");
// The process may stop here. The request, assignments, locks, and events persist.
const restored = Board.open(plan, store);
restored.respondToHuman(request.requestId, { decision: "approve" });
restored.resumeHumanSteering(request.requestId);
```

Every event carries a stable `runId`; task events also share the task's
`correlationId`. State files are written atomically with owner-only permissions.

## Multiplexer backends

`createMuxBackend("tmux" | "herdr")` returns the same `MuxBackend` interface.
Call `launch()` with a `MuxCommandRunner` that executes the supplied executable
and argument array without a shell. Herdr uses structured JSON returned by
`workspace create` and `tab create`; IDs are never inferred from labels.

---

## CLI

```bash
hermes-conductor help       # show help
hermes-conductor status     # print board snapshot
hermes-conductor events     # list event log files in the session dir
hermes-conductor mux        # emit a tmux setup script (pipe to bash)
```

### Multiplexer setup

```bash
# Generate and run a tmux layout with board/agent/file panes:
CONDUCTOR_SESSION_ID=my-board hermes-conductor mux | bash
```

---

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `MIADI_CONDUCTOR_SESSION_ROOT` | `/src/_sessiondata` | sessiondata root (hooks-core compatible). **Preferred** namespaced variable. |
| `CONDUCTOR_SESSION_ROOT` | `/src/_sessiondata` | Legacy alias for the session root, still supported for backward compatibility. Used only when `MIADI_CONDUCTOR_SESSION_ROOT` is unset or empty. |
| `MIADI_SESSIONDATA_ROOT` | `/src/_sessiondata` | Shared ecosystem override (also honored by hooks-core and plan-insight). Used only when both conductor variables are unset or empty, so the conductor writes to the same root as the hooks perspectives under a global redirect. |
| `CONDUCTOR_SESSION_ID`   | `conductor-default` | session id for the board |
| `CONDUCTOR_LOG_DIR`      | `$MIADI_CONDUCTOR_SESSION_ROOT/$CONDUCTOR_SESSION_ID` | per-pane event log directory |

Session-root resolution precedence: `MIADI_CONDUCTOR_SESSION_ROOT` (if set and non-empty) → `CONDUCTOR_SESSION_ROOT` (if set and non-empty) → `MIADI_SESSIONDATA_ROOT` (shared, if set and non-empty) → default `/src/_sessiondata`.

---

## License

MIT
