# The steering contract: `miadi.steering/1`

A person controlling a mission sends one correction. It reaches that mission's running agent at the earliest continuation that agent supports, and what the model received and did is read from the agent's own record. The runtime owns delivery to the model.

## Who owns what

| layer | owns | never does |
|---|---|---|
| Person, or the assistant they speak through | one correction, naming the mission | watch tools, wait for idle, retry |
| Connector (`runtime-steer.ts`, `steering-adapters.ts`) | admission, identity, grant, mission → session → provider, one durable envelope, reading delivery back | watch tools, type into an adapted session, choose the moment |
| Factory runner (`factory-runner/src/steering.js`, `adapters.js`) | the session's lifecycle: which session took a brief, and one prompt for an idle seat that cannot start a turn itself | read a correction's words |
| Adapter (jgwill/miadi-orchestration-kit) | the inbox, its order, every check again at consumption, the door into its agent | decide who may steer |
| The agent's own runtime | when its model reads it | |

## The states

`authorized → forwarded_to_runtime → queued_at_runtime → delivered_to_agent_context → acknowledged → behavior_adjusted`, or `unsupported`, `expired`, `blocked`, `unknown`.

| state | who says so | what it proves |
|---|---|---|
| `queued_at_runtime` | the connector's write, the inbox file | the correction is durable. It proves nothing about the model |
| `delivered_to_agent_context` | the agent's own record | the agent wrote it among what it gave its model |
| `acknowledged` | the agent's own record | the model's later text names the steer back |
| `behavior_adjusted` | the agent's own record | one of the next five tool inputs after delivery holds the words the steer named in `expect_next_action`. Words are evidence, not intent: a `grep` for them reads the same, so the page shows the action for a person to read |
| `unknown` | the connector | a claim with no record. It is not sent again |

A pane echo, a spinner, an inbox file and a hook's stdout prove none of the middle three. Without `expect_next_action`, whether the next actions follow the correction is a person's judgment, and the state stays at `acknowledged` with `behavior: not_judged`.

`acknowledged` can be skipped. A Claude Code transcript does not always hold text written just before a tool call, as on the production baseline (see Related), where the model's "received" never reached the file and `behavior_adjusted` still did. Its absence shows nothing either way.

## The inbox

`<root>/<session_id>/`, owned by one Unix account, mode 0700. `<root>` is `<factory>/steering` for the account that owns the factory folder, and `~/.miadi/steering` for every other account, so each local account's sessions have one (jgwill/Miadi#942). `MIADI_STEERING_DIR` names another.

| path | written by | meaning |
|---|---|---|
| `adapter.json` | adapter, at session start, or at the next prompt of a session that started before its adapter | this session loaded its adapter: `protocol`, `contract`, `accepts`, `provider`, `adapter`, `adapter_version`, `session_id`, `transcript_path`, `pid`, `pane`, `tmux_socket`, `guarantee` |
| `pending/<order>-<steer>.json` | connector, by one rename after fsync | the envelope: `protocol`, `steer`, `grant`, `session_id`, `provider`, `instruction`, `instruction_sha256`, `from`, `queued_at`, `expires_at`, `decided`, `transcript_path`, `transcript_offset` |
| `claimed/` | adapter, by one rename | taken for delivery, exactly once, never replayed |
| `expired/`, `withdrawn/`, `rejected/` | adapter or connector | never shown to the model, each with its receipt |
| `revoked/<id>` | connector | checked at consumption |
| `receipts.jsonl` | adapter, runner, connector | what each did, with source and time |
| `seat.json` | a hook adapter with no registry to read | `idle` or `busy`, for the runner |

What this keeps:

- **One address.** The runner's receipt names the session and pane. A provider with no registry is found by its pane on this tmux server, because a pane number is unique only within its server, among living adapters of that provider. None is `unsupported`, two is `wrong_pane`, a dead pid is `stale_binding`, another provider, another server or a moved pane is `wrong_pane`.
- **Nothing lost, nothing twice.** A steer's id keeps it single across a retry or a connector restart. A dropped client changes nothing. A session that dies keeps its pending envelopes until it resumes or they expire. A door that refuses the hand-off (Pi during compaction, a rejected Copilot send) returns the envelope to the inbox, and it is tried again. A claim whose fate is unknown is never replayed.
- **Whose mission.** A grant covers the person who asked for the run, the person who approved it and the host's service token. Anyone else with the write tier gets `awaiting_approval`, and a person decides that one steer.
- **Authority.** The grant and its budget are checked at admission. Expiry, revocation, session, protocol and hash are checked again at consumption. The text names who sent it, says it carries no new permissions, and cannot close its own delimiter.
- **Nothing interrupted.** No Ctrl+C, no raw keys into a working pane, no second agent.

## Providers

`steering-adapters.ts` holds this table as data, and `get_capabilities.steering` and `provider_capabilities` serve it. A CLI version no real session has passed on reads as `untested_cli_version`.

| provider | door while working | door when idle | model reads it as | evidence read | tested on |
|---|---|---|---|---|---|
| Claude Code | `PostToolUse`, `PostToolUseFailure` additionalContext, then `Stop` block | `asyncRewake` watcher for 30 s, then the runner's prompt and `UserPromptSubmit` | hook context | transcript attachment | 2.1.319 |
| Pi | its steering queue, `pi.sendUserMessage(text, { deliverAs: "steer" })` | the same call starts a run | user message | session JSONL | 1.4.0 |
| GitHub Copilot CLI | `session.send({ mode: "immediate" })`, held until tools in flight finish | the same call starts a turn | user message | `events.jsonl` | 1.0.107 |
| Codex CLI | `PostToolUse` additionalContext, then `Stop` block | `codex queue --thread` from the runner, then `UserPromptSubmit` | developer message | rollout JSONL | 0.166.0 |
| Gemini, others | none | none | | | answers `unsupported` |

### Limits seen on real sessions

- **Every provider:** a running tool finishes first, so a long tool delays the correction by its own length. Adapters load at session start, so a session started before its adapter answers `unsupported` and is never typed into.
- **Pi:** a person's abort returns queued words to their editor. The adapter then records `left_provider_queue`, delivery reads `unknown`, and nothing sends them again.
- **Copilot:** extensions load only when `enabledFeatureFlags.EXTENSIONS` is on, which its installer sets. The `--experimental` flag also turns them on, and writes `experimental: true` into `~/.copilot/settings.json` for every later session, so nothing here passes it. A shell command starting just as a correction arrives moves to the background and keeps running, so its line of work may finish after the corrected action. Copilot updates itself, so a newer version reads as untested until a real session passes on it.
- **Codex:** the correction arrives as developer-role context, because that is what its hook door writes. The text still names the person and claims no new permission. `turn/steer` on Codex's app-server would carry it as a user message, and is not built or tested here. Codex runs no untrusted hook, and its TUI stops at "Hooks need review" at start while any hook on the account is new or modified, which a brief typed into it would answer. `codex/miadi-steering/install.mjs` trusts its own hooks exactly, and `--also-trust-kit-plugin` covers the kit's plugin.
- **Claude Code:** a session from before its adapter, idle with an empty prompt, is the one case still typed by the connector. Its next state is `unknown` until the transcript shows the prompt. On 2.1.319 an Enter sent straight after the text left it at the prompt, so Enter is pressed again, at most three times.

## A new provider

1. Find its real door: a native queue, a lifecycle callback or a thread message. A tmux paste is not one.
2. Copy `steering_inbox.mjs` with `scripts/sync-steering-inbox.sh`, and write the adapter around it.
3. Add it to `ADAPTERS` and `LINE_READERS`, with fixtures in the shape a real session wrote.
4. Pass the kit's `tests/steering/conformance.test.mjs`, then `tests/steering/live-probe.mjs` for `busy`, `no_next_tool`, `idle`, `two`, `no_adapter` and `restart`.
5. Only then add its version to `tested_on`.

## Which provider a request runs on

A named provider is used, or the request is left unstarted. With none named, a person's own default from `/providers` applies, then one the operator set for them in `factory.json` (`person_default_provider`), then Claude Code. A default that is not installed or shows no sign-in leaves the mission unstarted and is never replaced. Codex is never a default. The answer to `request_authorized_run`, the decision card and `mission_status` say whether a session of that provider could be corrected before anyone depends on it.

## Rollback

Run the connector version before this one, and restart `miadi-connector`. A steer to a non-Claude session then answers `unsupported` again and nothing else changes. To stop an adapter: `pi/miadi-session-observability/package.json` without `steering-inbox.ts`, `copilot/miadi-steering/install.sh --remove`, `node codex/miadi-steering/install.mjs --remove`. A new session then answers `unsupported`. Envelopes already queued stay on disk, unread.

## Related

`jgwill/Miadi` is a private repository. jgwill/Miadi#942 holds the evidence for this contract, its production baseline included. jgwill/Miadi#930 holds the correction it was built from: the runtime owns delivery to the model. jgwill/Miadi#926 is why Codex is never a default.

## A message from another agent's session (jgwill/Miadi#942)

`tide message` writes the same envelope, with `from.kind` `agent` and the sender's `address`, `account`, `session`, `pane` and `session_id`. Its `steer` and `grant` are both `session_message:<tide job>`. The adapter presents it as a colleague's message, never a person's correction: it carries no permissions and asks no `steer … received`. Tide's own news has `from.kind` `tide`. News that needs nothing from the session has `quiet: true`: an adapter presents it at the next step or with the next prompt, and never at the end of a turn, where it would start another one. Tide puts no quiet envelope in the inbox of an agent that starts a turn by itself (Pi, Copilot). Tide puts an envelope only where `adapter.json` has `message` in `accepts`, and writes `woken/<name>` first, so the factory runner leaves the wake to tide. The job ends `read` on the adapter's `emitted` receipt.

## A person's standing permission (jgwill/Miadi#1306)

An envelope's `grant` is the id of what authorizes it: a `run_request`, a `work_proposal`, or a `steering_permission`, which a person gives on the connector's `/steering` page. An adapter treats all three alike. It checks `revoked/<grant>` and `revoked/<steer>` when it would consume an envelope, so ending a standing permission also stops a correction that reached the inbox and was not read. Such an envelope never carries `decided: true`.

The permission names no sessions and no end date. The connector asks Miadi at each steer whether the person may type into the named session now. The same words to the same session within ten minutes, or while the first are still unread, are sent once.
