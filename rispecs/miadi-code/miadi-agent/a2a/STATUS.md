# Miadi-Agent A2A Runtime STATUS

**Version**: 1.0  
**Status**: 📝 Specified

---

## What is grounded today

- Miadi has a working A2A broker, tracer, HTTP routes, and demo flow.
- Root `rispecs/a2a/` already defines the implementation-neutral A2A family.
- Miadi-Agent already has a runtime-boundary spec anchored on `runtime/hermes-agent`.

## What this new spec family adds

- explicit runtime interpretation of A2A for Miadi-Agent
- separation of Miadi orchestration responsibility from Hermes-like runtime execution responsibility
- recognition that prior A2A work proved transport, but not a durable runtime contract
- supported runtime patterns: subprocess, persistent worker, delegation-backed execution, and operator-attached sessions

## What is still not built

- runtime adapter that binds A2A messages to actual Hermes-agent execution
- persisted `traceId` inside the A2A message schema
- normalized startup handshake for inherited runtime work
- reply/result vocabulary for cross-runtime completion states

## Next step

Use this spec family to design the first concrete adapter between Miadi platform A2A routes and `runtime/hermes-agent` execution.
