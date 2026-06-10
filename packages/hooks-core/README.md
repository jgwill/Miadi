# @miadi/hooks-core

Core package for the multi-agent hook system. This package provides the 
canonical event taxonomy, event envelope structures, payload normalization, 
sessiondata management, and per-agent adapters.

Architecture intent: `hooks-core` is the local-first canonical event package for
agent hooks and terminal observations. `tide-runtime` owns tmux observation and
approval harness behavior beneath it; an optional future `hooks-gateway` owns
HTTP receiver, ledger, queue, and worker boundaries above it.

## Features

- **Canonical Event Taxonomy**: Unified event names across Claude, Codex, Gemini, Hermes, and Copilot.
- **Event Envelope**: Standardized `HookEventEnvelope` with idempotency and trace support.
- **Adapters**: Built-in adapters for all 5 major agents to normalize native events.
- **Runtime**: A unified `processHookEvent` pipeline for normalization, validation, and storage.
- **CLI**: `miadi-hooks <agent> <native-event>` for easy hook integration.
- **Git Safety**: TypeScript port of the git command validator with parity tests.
- **Sinks**: File-based storage (JSONL) with support for pluggable sinks.

Docs:
- [`docs/event-taxonomy.md`](./docs/event-taxonomy.md) — canonical event set; how each harness emits it.
- [`docs/observer-interpreter-role.md`](./docs/observer-interpreter-role.md) — first downstream *consumer* role on the stream: an agent that interprets another agent's events into ≤55-word RISE aspects + a Medicine-Wheel ceremony entry.
- [`docs/distributed-event-architecture.md`](./docs/distributed-event-architecture.md) — pickup note for the distributed architecture direction, Hookdeck/Outpost fit, package boundaries, and next implementation step.
