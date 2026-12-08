# Hooks Core Event Taxonomy

Phase 0 inventory source:

- `/src/scripts/claude_hooks`
- `/src/scripts/codex_hooks`
- `/src/scripts/gemini_hooks`
- `/src/scripts/hermes_hooks`
- `/src/scripts/copilot_hooks`

This document names the canonical "mother-tongue" event set for `@miadi/hooks-core`
and maps each agent's native event names onto it. It is an inventory artifact only:
no legacy hook suite is modified by this work.

It now also reserves the terminal-observation event set emitted below
`hooks-core` by `tide-runtime`. That terminal layer is grounded by
`/src/Miadi/foundations/tide-runtime-tmuxai/`: tmux pane roles, capture,
observe->approve->exec->recapture, prepare/watch modes, squash/budget, and risk
scoring. TmuxAI is treated as a proof pattern for the harness, not a dependency.

## Canonical Event Matrix

| Canonical event | Claude native | Codex native | Gemini native | Hermes native | Copilot native | Notes |
|---|---|---|---|---|---|---|
| `session.start` | `SessionStart` | `SessionStart` | `SessionStart` | `on_session_start` | `sessionStart` | Opens or resumes a hook-visible session. |
| `session.end` | `SessionEnd` | - | `SessionEnd` | `on_session_end` | `sessionEnd` | Codex has `Stop`, but no configured session-end event in this suite. |
| `prompt.submit` | `UserPromptSubmit` | `UserPromptSubmit` | `BeforeAgent` | `pre_llm_call` | `userPromptSubmitted` | Gemini and Hermes expose this as "before agent/model" rather than a literal user-submit name. |
| `tool.before` | `PreToolUse` | `PreToolUse` | `BeforeTool` | `pre_tool_call` | `preToolUse` | Tool proposal / pre-execution gate. |
| `approval.request` | `PermissionRequest` | `PermissionRequest` | unconfigured `permission_request_hook.sh` | `pre_approval_request` | - | Gemini has a script but no entry in `hooks.json`; Copilot suite has no equivalent. |
| `approval.accepted_redirection` | synthetic `AcceptedRedirection` under `UserPromptSubmit` | synthetic `AcceptedRedirection` under `UserPromptSubmit` | synthetic `AcceptedRedirection` under `BeforeAgent` | `post_approval_response` | - | Ledger event, not a first-class native event for Claude/Codex/Gemini. |
| `tool.after` | `PostToolUse` | `PostToolUse` | `AfterTool` | `post_tool_call` | `postToolUse` | Tool result capture after execution. |
| `tool.after_failure` | `PostToolUseFailure` | synthetic alias from `PostToolUse` when tool status is non-zero | - | - | `postToolUseFailure` | Codex approximates failure from the post-tool payload. |
| `assistant.stop` | `Stop` | `Stop` | `AfterAgent` | - | - | Gemini's `AfterAgent` is the closest "assistant turn complete" event. |
| `notification` | `Notification` | - | `Notification` | `agent:start` | - | Hermes `agent:start` is an outlier: it is wired to `notification_hook.sh`, but its native name sounds like lifecycle start. |
| `subagent.start` | `SubagentStart` | - | - | - | - | Claude-only in the inventoried suites. |
| `subagent.stop` | `SubagentStop` | - | - | `subagent_stop` | - | Hermes has a native stop event but no start pair in this config. |
| `context.pre_compact` | `PreCompact` | - | - | - | - | Claude-only in the inventoried suites. |
| `error.occurred` | - | - | - | - | `errorOccurred` | Copilot-only in the inventoried suites. |
| `feedback.corrective` | synthetic `CorrectiveFeedback` under `UserPromptSubmit` | synthetic `CorrectiveFeedback` under `UserPromptSubmit` | synthetic `CorrectiveFeedback` under `BeforeAgent` | synthetic `corrective_feedback` under `pre_llm_call` | - | Ledger event derived from transcript/tool feedback review. |
| `episode.dependency.awaiting` | derived consumer event | derived consumer event | derived consumer event | derived consumer event | derived consumer event | A chronicle/package/session is intentionally waiting on another endeavor result before resuming; payload contract lives in `src/dependencies.ts`. |
| `plan_or_pde.proposed` | inferred from `ExitPlanMode` tool use | inferred from `ExitPlanMode` tool use | inferred from plan-like tool use if present | unknown | unknown | Open question: should this canonical event be a plan-event or a PDE-event? Human decision required before API wiring. |

## Terminal Observation Event Set

These events are canonical `hooks-core` events, but they are not emitted by the
provider hook suites above. They are emitted by a terminal sensor/harness such
as `tide-runtime` after it observes tmux panes and enforces its own risk and
approval lifecycle.

| Canonical event | Emitting layer | Notes |
|---|---|---|
| `terminal.pane.observed` | `tide-runtime` sensor/harness | A tmux pane snapshot was captured with pane role, domain, window, command/output anchors, and redaction metadata when applicable. |
| `terminal.exec.proposed` | `tide-runtime` sensor/harness | A command or action was proposed for an isolated exec pane after observation and risk scoring. |
| `terminal.exec.approved` | `tide-runtime` sensor/harness | A human or configured policy approved a proposed terminal action. This should carry approver/policy provenance. |
| `terminal.exec.completed` | `tide-runtime` sensor/harness | The approved action completed and the exec pane was recaptured with exit status and output anchors. |
| `terminal.context.squashed` | `tide-runtime` sensor/harness | A budget-driven terminal/session summary was created as a derived read-model, not an authority over the raw event stream. |
| `agent.handoff.created` | `tide-runtime`, `hooks-interpreter`, or worker | A structured handoff anchor was created for another agent or instance, including observation IDs, exec results, summaries, and next-step intent. |

Terminal events should use the same envelope, idempotency, file sink, and
optional HTTP sink as agent hook events. `hooks-core` owns their canonical shape;
`tide-runtime` owns tmux capture, approval UX, command execution, and recapture.

## Service Event Set

A service announces facts about its own records in the same envelope, with
`source: { kind: "service", service: <name> }` (jgwill/Miadi#995, `src/service-events.ts`).
The producer announces what happened; each subscriber decides what to do with it.

| canonical | announced by | when | idempotency subject |
|---|---|---|---|
| `review.created` | `review-service` | a review exists, whichever way it was made: the site, the API, a Shortcut, the connector | the review id |
| `review.transcript.stored` | `miadi-connector` | the review holds a transcript, stored and read back, or already held | review, job, digest |
| `review.transcript.held` | `miadi-connector` | the review's source is registered as withheld; nothing is read or stored | review, job, attempt |
| `review.transcript.failed` | `miadi-connector` | no transcript could be stored; the payload names the remedy and its owner | review, job, failure, attempt |
| `mail.received` | `factory-mail` | an email arrived in a mailbox the factory reads; the payload holds the sender, the subject, the message and thread ids and the attachment names, never the body | mailbox, the mailbox's number for the message, its Message-ID |
| `mentorship.opened`, `mentee.said`, `mentee.turn_ended`, `mentor.supplied`, `mentor.steer_sent`, `mentee.feedback_written`, `mentor.landed`, `mentor.message_sent`, `mentorship.step_reached`, `mentorship.lesson_recorded` | `miadi-mentorship` | a mentor seat took one step beside another user's session; the payload is the seat's CloudEvent, whole | the CloudEvent's `source` and `id` |
| `composition.delivered` | `composition-delivery` | a composer's platform delivered a piece to an episode: the episode, the purpose in the composer's words, and each file by name, size and sha256; the files are kept by the receiver, `stored` says where | the CloudEvent's `source` and `id` |

The review service's webhook body is its native event. Miadi's ingress
(`/api/factory/review-events`) checks its signature and freshness, normalizes it with
`normalizeReviewServiceEvent`, records the envelope in the event ledger, then hands it to
the subscribers' inboxes (`@miadi/hooks-gateway`). The envelope `id` names one delivery;
the `idempotency_key` names the fact, so a redelivery is recognised and runs nothing twice.
Every event about one review shares `trace_id: miadi-review:<id>`.

`mail.received` (jgwill/Miadi#1024) is announced by the watcher that reads the factory mailbox
(`skills/miadi-factory-mail/scripts/mail_events.mjs`), normalized with `normalizeMailEvent`. The body
stays in the mailbox: a subscriber that was prepared to copy it reads it there by `uid`. The From
line is not authenticated (jgwill/Miadi#1015), so no subscriber starts an agent on this fact.
Every event about one conversation shares `trace_id: mail-thread:<the mailbox's thread id>`, or
`mail-message:<digest of the thread's first Message-ID>` when the mailbox names no thread.

The mentorship events come from a mentor seat (`claude/miadi-mentorship` in
jgwill/miadi-orchestration-kit), one CloudEvents 1.0 envelope per step, POSTed to Miadi's
`/api/mentorship/events` with a bearer token and normalized with `normalizeMentorshipEvent`. The
CloudEvent stays whole in the payload. A late event is accepted, because a seat resends what its
webhook did not take, and the key makes the resend a duplicate. Every event about one mentee session
shares `trace_id: mentorship:session:<id>`. A mentee's words are in the payload only when the seat ran
`mentee-watch --with-text`, after the mentee agreed.

## Hermes Outliers

`pre_llm_call` maps to canonical `prompt.submit`, but the native event is not a
literal user prompt submission. It means "before the model call", so it may fire
for contexts that are broader than a new user message.

`agent:start` is wired to `notification_hook.sh` and maps to canonical
`notification` for the current suite. The native name reads like lifecycle start,
so it should be reviewed before any generated templates treat it as equivalent to
Claude/Gemini `Notification`.

## Open Question: PDE Event vs Plan Event

The legacy plan-insight reaction is triggered by `ExitPlanMode` appearing inside
a tool event, not by a native hook event. The canonical taxonomy needs a human
decision before Phase 4:

- `plan.proposed`: treats `ExitPlanMode` as a plan lifecycle event.
- `pde.proposed` or `pde.plan_exit`: treats the event as part of PDE ceremony.

Phase 1 does not wire `ExitPlanMode` to any API.

## Shared `lib.sh` Inventory

Claude has no `lib.sh` in `/src/scripts/claude_hooks`; its hooks inline the read,
session-dir, and JSONL-write behavior. The other four suites share this helper
shape:

| Helper surface | Codex | Gemini | Hermes | Copilot | Diff notes |
|---|---|---|---|---|---|
| read stdin | `codex_read_input` | `gemini_read_input` | `hermes_read_input` | `copilot_read_input` | Codex/Gemini/Copilot exit on invalid JSON; Hermes wraps non-JSON as `{raw}`. Copilot exits on empty stdin. |
| stamp payload | `captured_at`, `captured_by: "codex_hooks"` | `captured_at`, `captured_by: "gemini_hooks"` | `captured_at`, `captured_by: "hermes_hooks"` | `captured_at`, `captured_by: "copilot_hooks"` | Same invariant across the four libraries. |
| JSON accessor | `codex_json_value`, `codex_json_compact` | `gemini_json_value` | `hermes_json_value` | `copilot_json_value` | Only Codex has `json_compact`. Hermes reads from the stamped JSON, not the raw input. |
| session id | `.session_id` | env `GEMINI_SESSION_ID`, then `.session_id` | env `HERMES_SESSION_ID`, `.session_id`, then `.context.session_id` | env `COPILOT_SESSION_ID`, `.sessionId`, then `.session_id` | Fallbacks differ: Codex/Gemini/Copilot use `unknown-session`; Hermes uses `unknown-hermes-session`. |
| session root | `/src/_sessiondata` | `/src/_sessiondata` | `/src/_sessiondata` | `/a/src/_sessiondata` | Copilot root is the only path outlier. |
| event write | `_agent_EVENT.jsonl`, `last_agent_EVENT.json`, `_agent_hooks_all.jsonl` | same shape | same shape plus global `data/hermes_hooks_all.jsonl` | same shape | Hermes writes an additional global ledger line. |
| alias write | yes | yes | no | yes | Hermes lacks `record_alias`. |
| trace helper | yes | yes | yes | yes | Same timestamped append pattern. |
| transcript capture | full Codex transcript copy plus assistant extraction | latest transcript copy only | none | none | Codex has the richest transcript handling. |
| tool artifacts | Bash command stream, proposed edit artifacts, `ExitPlanMode` plan file | plan files from tool hooks | none in `lib.sh` | none in `lib.sh` | Codex helper includes Phase 4-adjacent plan capture; this Phase 1 work does not port it. |
| latest tool lookup | `codex_latest_tool_json` | none | none | none | Used by Codex corrective/accepted-redirection hooks. |

## Native Event Names Observed

| Agent | Native names from config |
|---|---|
| Claude | `Stop`, `UserPromptSubmit`, `SessionStart`, `PreToolUse`, `PostToolUse`, `Notification`, `SubagentStop`, `PreCompact`, `SessionEnd`, `PermissionRequest`, `PostToolUseFailure`, `SubagentStart` |
| Codex | `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PermissionRequest`, `PostToolUse`, `Stop` |
| Gemini | `SessionStart`, `BeforeAgent`, `BeforeTool`, `AfterTool`, `AfterAgent`, `Notification`, `SessionEnd` |
| Hermes | `on_session_start`, `on_session_end`, `pre_tool_call`, `post_tool_call`, `subagent_stop`, `pre_approval_request`, `post_approval_response`, `pre_llm_call`, `agent:start` |
| Copilot | `sessionStart`, `sessionEnd`, `userPromptSubmitted`, `preToolUse`, `postToolUse`, `postToolUseFailure`, `errorOccurred` |
