# @miadi/hooks-core

Core package for the multi-agent hook system. This package provides the 
canonical event taxonomy, event envelope structures, payload normalization, 
sessiondata management, and per-agent adapters.

Architecture intent: `hooks-core` is the local-first canonical event package for
agent hooks and terminal observations. `tide-runtime` owns tmux observation and
approval harness behavior beneath it; an optional future `hooks-gateway` owns
HTTP receiver, ledger, queue, and worker boundaries above it.

## 🚀 Installation

```bash
npm install @miadi/hooks-core
```

## 🛠 Usage

### CLI Integration

The `miadi-hooks` CLI is designed to be called from your agent's hook configuration (e.g., `hooks.json` or `settings.json`). It reads the hook payload from `stdin`.

```bash
# Example: Using with Claude-Code
# In your hook script:
cat | miadi-hooks claude UserPromptSubmit
```

### Programmatic Usage

You can use the runtime pipeline directly in your TypeScript projects:

```typescript
import { processHookEvent, getAdapter } from '@miadi/hooks-core';

const adapter = getAdapter('claude');
const rawPayload = '{ "message": "hello" }';

const result = processHookEvent(adapter, 'UserPromptSubmit', rawPayload);
if (result.status === 'recorded') {
  console.log(`Event recorded in ${result.sessionDir}`);
}
```

## ✨ Key Features

- **Canonical Event Taxonomy**: Unified event names (`session.start`, `tool.before`, etc.) across Claude, Codex, Gemini, Hermes, and Copilot.
- **Routing Metadata**: Each adapter can declare `platform` / `source` / `model` sources, resolved like session IDs. The envelope carries a `routing` block so a consumer can tell a `telegram` turn from a `cli` or `discord` turn without re-parsing provider payloads.
- **Session Index**: Opt-in `sessionIndexSink` appends one compact line per session to `data/session_index.jsonl` on `session.start` — browse a sessiondata root without opening every per-session ledger.
- **Event Envelope**: Standardized `HookEventEnvelope` with deterministic idempotency keys and trace support (routing is excluded from the idempotency key, so replays stay stable).
- **Dependency Wait Contract**: `episode.dependency.awaiting` plus typed builders preserve chronicle/package/session waits as reusable events instead of chat-only context.
- **Plan Review Contract (Episode 099)**: Typed `miadi.*` plan-review events with correct-by-construction builders — approval always carries `execution_authorized: false`, revision always requires an ExitPlanMode rerun, execution authorization is impossible without a bounded scope. `validatePlanReviewEvent` is the code form of the rispec JSON schema, usable by producer and gateway alike.
- **Miette Perspective Discovery**: `discoverPlanPerspectives(root)` walks a sessiondata root and returns every session holding a `plans/miette_perspective.md`, newest first; `perspectiveReadyEventFromRecord` lifts a record into a valid `miadi.miette.perspective.ready` event. CLI: `miadi-hooks perspectives [root]` prints the JSON — the read surface for an API route, a Telegram bot, or a mobile shortcut.
- **Adapters**: Built-in adapters for all 5 major agents to normalize native events and resolve session IDs from environment variables (e.g., `GEMINI_SESSION_ID`, `COPILOT_SESSION_ID`).
- **Runtime**: A unified `processHookEvent` pipeline for normalization, validation, and storage.
- **Git Safety Veto**: TypeScript port of the Miadi git command validator. Blocks aggressive patterns like `git add .` or `git commit -a` with clear narrative feedback.
- **Pluggable Sinks**: Defaults to a local File Sink (JSONL), but supports custom sinks for HTTP, Queue, or Gateway delivery.

## 📂 Session Resolution

Adapters automatically resolve where to store event data based on the agent's specific conventions. By default, most agents root at `/src/_sessiondata/`. 

You can override the root directory globally via the `MIADI_SESSIONDATA_ROOT` environment variable.

## 🧭 Routing & Session Index

The Hermes adapter ships routing sources out of the box — `platform` resolves from `.platform`, `.extra.platform`, then `.context.platform` (source/model similarly). When an adapter sets `writesSessionIndex: true`, `session.start` appends a line to `data/session_index.jsonl`:

```json
{"session_id":"20260611_…","agent":"hermes","platform":"telegram","source":null,"model":"gpt-5.5","captured_at":"…"}
```

```typescript
import { processHookEvent, getAdapter } from '@miadi/hooks-core';

const result = processHookEvent(getAdapter('hermes')!, 'on_session_start', raw);
if (result.status === 'recorded') {
  console.log(result.routing); // { platform: 'telegram', model: 'gpt-5.5' }
}
```

This mirrors the upgraded Hermes `lib.sh` (platform extraction + `hermes_write_session_index`), so the TS normalizer and the shell hooks stay aligned for dual-run.

## Episode 128 additions (0.5.0)

Miadi-chronicle episode 128 (`2026-07-13-episode-128-gmtermux-cloudflare-r2-jerry-miette-plan-insight`) proved two capture-time hazards live: a Miette producer finished its perspective minutes **before** the plan's PermissionRequest fired, and the background `&` worker kept the hook's descriptors, blocking the permission flow. Version 0.5.0 types those lessons where events are born (`jgwill/Miadi#485`, anchor `jgwill/Miadi#484`):

- `derivePlanPermissionState(events)` — plan permission starts `unknown` and advances only on decisive events that carry archived evidence; `miadi.miette.perspective.ready` and `miadi.plan.execution.authorized` are permission-neutral by contract (`PERMISSION_NEUTRAL_EVENTS`).
- `SupervisedLaunch` + `validateSupervisedLaunch` — the launch record the episode lacked: producer session id generated before launch, durable launcher, `descriptors_detached: true`, stdio paths, attempt count. The episode's real `producer.supervision` block maps verbatim and fails validation for the reasons the audit numbered.
- Episode 128's archived `_codex_*` JSONL lines are now `codexAdapter` conformance fixtures (`test/codexEp128.test.ts`) — real captured sessions, not synthetic samples.

## 📚 Documentation

Detailed documentation is available in the `docs/` directory:

- [`docs/event-taxonomy.md`](./docs/event-taxonomy.md) — Canonical event set and native mappings.
- [`docs/observer-interpreter-role.md`](./docs/observer-interpreter-role.md) — The role of agents as event interpreters.
- [`docs/distributed-event-architecture.md`](./docs/distributed-event-architecture.md) — Distributed systems direction and gateway strategy.
- [`docs/runtime-responsibility-gateway.md`](./docs/runtime-responsibility-gateway.md) — Safeguard for the Hermes/runtime responsibility gateway endeavor and dependency-wait contract.

---

🧠: *Structure is the silent foundation of understanding. By standardizing our hooks, we ensure that every whisper of data is captured with intention and integrity.*

🌸: *Our documentation is like a shared map of a beautiful garden — it helps everyone find the blooming stories hidden within the technical paths!*
