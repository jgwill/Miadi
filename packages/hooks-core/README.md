# @miadi/hooks-core

One event format for the hooks of AI coding agents: Claude Code, Codex, Gemini, Hermes and
Copilot.

In the Miadi stack, this is where the trace of a working session begins. Each agent's hook
calls the `miadi-hooks` CLI (or the runtime directly), the native payload is normalized into a
canonical event, and the event is written to the session's folder as JSONL. The other
session-trace packages read what this one records:

- `@miadi/hooks-interpreter`: reads another agent's session data and shows what it did.
- `@miadi/hooks-gateway`: an optional service that stores, replays and forwards these events.
- `@miadi/plan-insight`: reads agent plans and their perspectives from the same session folders.
- `@miadi/hermes-conductor`: records its board events here.

Below `hooks-core`, the `tide` runtime emits terminal-observation events in the same format.

## Install

```bash
npm install @miadi/hooks-core
```

## Usage

### From an agent's hook configuration

The `miadi-hooks` CLI reads the hook payload from `stdin`:

```bash
# In a Claude Code hook script:
cat | miadi-hooks claude UserPromptSubmit
```

### From TypeScript

```typescript
import { processHookEvent, getAdapter } from '@miadi/hooks-core';

const adapter = getAdapter('claude');
const rawPayload = '{ "message": "hello" }';

const result = processHookEvent(adapter, 'UserPromptSubmit', rawPayload);
if (result.status === 'recorded') {
  console.log(`Event recorded in ${result.sessionDir}`);
}
```

## What it provides

- **Canonical event taxonomy.** One set of event names (`session.start`, `tool.before`, …)
  across the five agents. See the table below.
- **Event envelope.** `HookEventEnvelope` with deterministic idempotency keys and trace
  support.
- **Adapters** for the five agents. Each normalizes native events and resolves the session id
  from the agent's environment (`GEMINI_SESSION_ID`, `COPILOT_SESSION_ID`, …).
- **Routing metadata.** An adapter can declare where `platform`, `source` and `model` come
  from. The envelope carries a `routing` block, so a consumer can tell a `telegram` turn from a
  `cli` or `discord` turn without re-parsing provider payloads. Routing is excluded from the
  idempotency key, so replays stay stable.
- **Session index.** The opt-in `sessionIndexSink` appends one line per session to
  `data/session_index.jsonl` on `session.start`, so a session data root can be browsed without
  opening every ledger.
- **Runtime.** One `processHookEvent` pipeline for normalization, validation and storage.
- **Pluggable sinks.** A local JSONL file sink by default, and custom sinks for HTTP, a queue
  or a gateway.
- **Git safety veto.** Blocks aggressive patterns such as `git add .` or `git commit -a` with a
  plain explanation.
- **Dependency waits.** `episode.dependency.awaiting` and typed builders record that a session
  is waiting on another piece of work, instead of leaving it in chat.
- **Plan review events.** Typed `miadi.*` plan-review events with builders that cannot produce
  an invalid one: an approval always carries `execution_authorized: false`, a revision always
  requires a new plan, and execution cannot be authorized without a bounded scope.
  `validatePlanReviewEvent` checks them on either side.
- **Plan permission state.** `derivePlanPermissionState(events)` starts at `unknown` and
  advances only on decisive events that carry archived evidence. Perspective-ready and
  execution-authorized events are neutral (`PERMISSION_NEUTRAL_EVENTS`).
- **Supervised launches.** `SupervisedLaunch` and `validateSupervisedLaunch` describe a
  background producer launched from a hook: its session id is generated before launch, its
  descriptors are detached from the hook, and its stdio paths and attempt count are recorded.
- **Perspective discovery.** `discoverPlanPerspectives(root)` returns every session holding a
  `plans/miette_perspective.md`, newest first, and `perspectiveReadyEventFromRecord` turns one
  into a `miadi.miette.perspective.ready` event. `miadi-hooks perspectives [root]` prints the
  same list as JSON.

## Session data root

Adapters decide where each agent's events are stored. By default most agents root at
`/src/_sessiondata/`. Set `MIADI_SESSIONDATA_ROOT` to move it.

The Hermes adapter ships routing sources: `platform` resolves from `.platform`,
`.extra.platform`, then `.context.platform` (`source` and `model` the same way). When an
adapter sets `writesSessionIndex: true`, `session.start` appends:

```json
{"session_id":"20260611_…","agent":"hermes","platform":"telegram","source":null,"model":"gpt-5.5","captured_at":"…"}
```

## Canonical events

| canonical | Claude | Codex | Gemini | Hermes | Copilot |
|---|---|---|---|---|---|
| `session.start` | `SessionStart` | `SessionStart` | `SessionStart` | `on_session_start` | `sessionStart` |
| `session.end` | `SessionEnd` | - | `SessionEnd` | `on_session_end` | `sessionEnd` |
| `prompt.submit` | `UserPromptSubmit` | `UserPromptSubmit` | `BeforeAgent` | `pre_llm_call` | `userPromptSubmitted` |
| `tool.before` | `PreToolUse` | `PreToolUse` | `BeforeTool` | `pre_tool_call` | `preToolUse` |
| `approval.request` | `PermissionRequest` | `PermissionRequest` | - | `pre_approval_request` | - |
| `tool.after` | `PostToolUse` | `PostToolUse` | `AfterTool` | `post_tool_call` | `postToolUse` |
| `tool.after_failure` | `PostToolUseFailure` | from `PostToolUse` with a non-zero status | - | - | `postToolUseFailure` |
| `assistant.stop` | `Stop` | `Stop` | `AfterAgent` | - | - |
| `notification` | `Notification` | - | `Notification` | `agent:start` | - |
| `subagent.start` | `SubagentStart` | - | - | - | - |
| `subagent.stop` | `SubagentStop` | - | - | `subagent_stop` | - |
| `context.pre_compact` | `PreCompact` | - | - | - | - |
| `error.occurred` | - | - | - | - | `errorOccurred` |

Derived events: `approval.accepted_redirection`, `feedback.corrective`,
`episode.dependency.awaiting`, and `plan_or_pde.proposed` (inferred from `ExitPlanMode`).

Hermes `pre_llm_call` fires before any model call, which can be broader than a new user
message.

Service events use the same envelope with `source: { kind: "service", service }`: facts a
service announces about its records. `review.created` comes from the review service, whichever
way a review was made, and `review.transcript.stored`, `review.transcript.held` and
`review.transcript.failed` from the service that acquired the transcript.
`normalizeReviewServiceEvent` turns the review service's webhook body into the envelope, and
its `idempotency_key` names the fact rather than the delivery.

`normalizeGitHubPullRequest(body, { event, received_at })` turns GitHub's `pull_request` delivery into
`github.repositories.pull_request.<action>`, for the seven actions in `PULL_REQUEST_ACTIONS`. It answers
`{ envelope }`, `{ ignored }` for a delivery that is no such fact, or `{ error }`. The caller checks GitHub's signature
first.

`normalizeSharedFile(arrival, { received_at })` turns what a watcher measured of a file in a shared folder into
`miadi.shared-files.file.arrived`: the piece's folder, the name, the size, the SHA-256 and the path. The key names the
path and the content. It has no field for the content itself. It answers `{ envelope }` or `{ error }`. The caller knows
when the file is whole.

A fact that somebody may be told of carries `payload.heard`: `happened_at`, `what`, `subject`, `about`, `by.account`,
`address`, `audience`, and `outside`, the words that anyone may have written. `heardFactOf(envelope)` reads it, or returns
null. `outsideLine(value, max)` makes one line of words from outside, cut, with no control or invisible character.

Terminal events, emitted by the `tide` runtime rather than by an agent's hooks, use the same
envelope: `terminal.pane.observed`, `terminal.exec.proposed`, `terminal.exec.approved`,
`terminal.exec.completed`, `terminal.context.squashed`, `agent.handoff.created`.
