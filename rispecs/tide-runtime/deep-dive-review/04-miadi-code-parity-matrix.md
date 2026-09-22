# Miadi-Code to Miadi-Agent Parity Matrix

This matrix is intended for `rispecs/miadi-code/miadi-agent/SPEC.md`.

## Matrix

| Capability | Miadi-Code grounding | Runtime API / command target | Logs / traces | Ownership boundary | Proof status |
| --- | --- | --- | --- | --- | --- |
| Interactive conversation | `miadi chat`, session history in `miadi-code/src/session.ts` and `miadi-code/src/history.ts` | `POST /api/miadi-agent/conversation` or `task_request` with `intent: conversation_turn` | `conversation.turn.started`, `conversation.turn.completed`, session ID | Runtime owns conversation loop; Miadi owns session registry and UI surface | Spec needed |
| Prompt decomposition | `/pde decompose`, `/pde llm`, `/pde intents`, `/pde deps`, `/pde wheel`, `/pde plan` in `miadi-code/src/pde/*` | `task_request` with `intent: prompt_decomposition`; result payload follows PDE decomposition schema | `pde.decompose.started`, `pde.decompose.completed`, decomposition ID | Runtime may execute decomposition; Miadi owns storage and display | Implemented in Miadi-Code, not runtime |
| Three-perspective analysis | `miadi-code/src/perspectives/processor.ts`; `ThreePerspectiveState` in `miadi-code/src/types.ts`; `/perspective` focus command | `task_request.context.threePerspectiveFocus`; result includes `threePerspectiveState` | `perspective.analysis`, lead domain, coherence score | Runtime can produce analysis; Miadi owns canonical type and narrative integration | Implemented in Miadi-Code |
| STC workspace management | `/stc config/list/add/remove/load/status/observe/action/goal/issue/mastery/sync/commit`; platform `/api/stc/*` | Runtime calls Miadi platform STC APIs; no direct ownership of workspace registry | `stc.workspace.resolve`, `stc.chart.update`, repository | Miadi owns STC workspace registry and chart persistence; runtime owns tool-mediated operations | Implemented in Miadi-Code/platform |
| Chart listing and chart actions | `/charts`, `/chart create`, `/chart add-action`, `/chart complete`, `/chart telescope` | `task_request` with `intent: stc_chart_operation`; optional MCP/coaia bridge | `chart.operation.started/completed`, chart ID | Runtime dispatches chart operations through approved tools; Miadi owns chart registry | Partial; telescope planned |
| Multi-chart context | `/contexts`, `/focus`, `/registry`, `/link`, `/progress`, `/move`, `/merge`, `/deps`; `MultiChartContextManager` | `GET /api/miadi-agent/context/charts`; `task_request` for chart relation analysis | `context.chart.focus`, `context.chart.dependency`, `context.chart.progress` | Runtime reads context and proposes operations; Miadi owns registry and durable graph | Partial in Miadi-Code |
| Multi-domain context | New `.mia/multiverse-context-spec.md`; proposed `DomainContextState` | `GET /api/context/domains`, `POST /api/context/focus-domain`, A2A context refs | `context.detect`, `context.focus.requested`, `context.focus.completed` | Multi-domain daemon owns observed OS/window state; runtime reads/proposes | Not implemented |
| A2A/IA2A delegation | TS A2A broker/routes; Python IA2A receiver and `HermesIA2AAdapter` | `POST /api/a2a/message` for TS foundation; `/api/ia2a/*` for alpha adapter | `a2a.*`, `traceId` / `trace_id`, `replyTo` / `reply_to` | Miadi owns broker/envelope; runtime owns task execution and replies | TS simulated; Python alpha proof exists |
| Session inheritance | `newsessionuuid` routes, A2A `session_inheritance` docs | Startup inbox handshake; `session_inheritance_ack` | `session.inheritance.sent`, `session.inheritance.ack`, trace ID | Parent sends continuity; child/runtime must ack before independent work | Documented, not normalized |
| Engine execution | `miadi-code/src/engines/runner.ts`; feature matrix in `engines/features.ts` | Runtime launch command or worker process; `task_request.constraints.allowedActions` | `runtime.task.started`, `runtime.tool.call`, `runtime.task.completed` | Runtime owns execution lifecycle; Miadi owns policy and approval | Miadi-Code implemented; runtime boundary open |
| MCP/tool use | `mcp_server/*`, `miadi-code/src/mcp/*`, coaia clients | Runtime tool registry with allowed tools from proposal/constraints | `tool.call`, `tool.result`, tool name, redacted inputs | Runtime owns tool dispatch; Miadi owns permission envelope and published tool contracts | Implemented across existing surfaces |
| Dashboard/operator UI | `/dashboard`, `/ui`; `StructuralTensionDashboard` | Runtime reports state; UI renders it | `ui.dashboard.opened`, `ui.action.proposed` | Miadi UI owns rendering; runtime owns state/reporting only | Implemented in Miadi-Code |
| Trace and audit | `lib/a2a-tracer.ts`, `miadi-code/src/langchain/tracer.ts`, local trace log | Shared trace IDs in all envelopes and runtime events | `traceId`, `taskId`, `sessionId`, `domainId` | Miadi owns trace schema; runtime writes compliant events | Partial |

## Ownership Rules

1. Miadi platform owns public APIs, schemas, queue/broker semantics, session store, STC registry, policy, and approval UI.
2. Miadi-Agent runtime owns execution lifecycle, tool dispatch, local runtime memory, and conversion of runtime outputs into A2A result/continuation messages.
3. The multi-domain context daemon owns OS/window/terminal observation and focus primitives.
4. The runtime must not bypass approval-gated actions by directly sending terminal input through the context daemon.
5. Specs should mark a capability as "equivalent" only when runtime APIs, logs, and ownership are all defined.

## Acceptance Criteria for Parity

- Every row has a runtime API or explicit "deferred" status.
- Every mutating capability names its approval boundary.
- Every long-running capability has trace and continuation semantics.
- Every Miadi-Code command family has either a runtime equivalent or a documented reason it remains Miadi-Code-only.

## Addendum — multiplexer + presence parity (2026-07-21)

- **Multiplexer substrate (new).** The Studio/runtime reach terminals through a
  provider-neutral `MuxBackend` seam with two backends: **herdr** (default —
  `workspace → tab → pane`, `agent_status`, event subscription; live-verified on
  herdr 0.7.0) and **tmux** (fallback — geometry only, no agent-status/events).
  A read-only Python herdr client (`tide_runtime/herdr.py`) now mirrors the
  TypeScript `packages/tide/src/herdr.ts`, so runtime and client share one
  substrate. Ownership: runtime owns mux dispatch + observer read; the multi-domain
  context daemon still owns OS/window observation. Proof status: observer slice
  implemented (read-only); lifecycle mutation deferred behind
  `lifecycle_authorized: false`.
- **Presence / agent-status observation (new).** Detected-agent inventory with
  lifecycle status (idle/working/blocked/done) is a runtime read surface via
  herdr `agent list` + `wait agent-status`. Direction:
  [`../14-presence-first-studio.spec.md`](../14-presence-first-studio.spec.md).
  Proof status: read path implemented; event-stream/subscribe on the Python
  daemon side is deferred to the Level-C PresenceEngine.
