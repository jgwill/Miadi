# @miadi/hooks-core

Core package scaffold for the multi-agent hook migration. This Phase 1 surface
contains the canonical event taxonomy documentation and the TypeScript git
command validator port with parity tests against the legacy shell validator.

Architecture intent: `hooks-core` is the local-first canonical event package for
agent hooks and terminal observations. `tide-runtime` owns tmux observation and
approval harness behavior beneath it; an optional future `hooks-gateway` owns
HTTP receiver, ledger, queue, and worker boundaries above it.

Root workspace registration is intentionally not changed in this pass because
the requested file boundary is limited to `packages/hooks-core/`.

Docs:
- [`docs/event-taxonomy.md`](./docs/event-taxonomy.md) — canonical event set; how each harness emits it.
- [`docs/observer-interpreter-role.md`](./docs/observer-interpreter-role.md) — first downstream *consumer* role on the stream: an agent that interprets another agent's events into ≤55-word RISE aspects + a Medicine-Wheel ceremony entry.
- [`docs/distributed-event-architecture.md`](./docs/distributed-event-architecture.md) — pickup note for the distributed architecture direction, Hookdeck/Outpost fit, package boundaries, and next implementation step.
