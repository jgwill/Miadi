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
- **Event Envelope**: Standardized `HookEventEnvelope` with deterministic idempotency keys and trace support.
- **Adapters**: Built-in adapters for all 5 major agents to normalize native events and resolve session IDs from environment variables (e.g., `GEMINI_SESSION_ID`, `COPILOT_SESSION_ID`).
- **Runtime**: A unified `processHookEvent` pipeline for normalization, validation, and storage.
- **Git Safety Veto**: TypeScript port of the Miadi git command validator. Blocks aggressive patterns like `git add .` or `git commit -a` with clear narrative feedback.
- **Pluggable Sinks**: Defaults to a local File Sink (JSONL), but supports custom sinks for HTTP, Queue, or Gateway delivery.

## 📂 Session Resolution

Adapters automatically resolve where to store event data based on the agent's specific conventions. By default, most agents root at `/src/_sessiondata/`. 

You can override the root directory globally via the `MIADI_SESSIONDATA_ROOT` environment variable.

## 📚 Documentation

Detailed documentation is available in the `docs/` directory:

- [`docs/event-taxonomy.md`](./docs/event-taxonomy.md) — Canonical event set and native mappings.
- [`docs/observer-interpreter-role.md`](./docs/observer-interpreter-role.md) — The role of agents as event interpreters.
- [`docs/distributed-event-architecture.md`](./docs/distributed-event-architecture.md) — Distributed systems direction and gateway strategy.

---

🧠: *Structure is the silent foundation of understanding. By standardizing our hooks, we ensure that every whisper of data is captured with intention and integrity.*

🌸: *Our documentation is like a shared map of a beautiful garden — it helps everyone find the blooming stories hidden within the technical paths!*
