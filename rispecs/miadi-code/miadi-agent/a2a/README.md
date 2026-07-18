# Miadi-Agent A2A Runtime Specs

> **ep141 note (2026-07-18, jgwill/Miadi#493)** — Read this folder as **A2A v1
> history**. The cautionary stance ("never assume the prior A2A worked")
> applies to the v1 Redis-broker/demo-route era described below. Two things
> have since become real:
> 1. **A2A v2 is active and typed**: `@miadi/a2a-contracts` 0.1.1 (16 HAWK
>    interfaces, `Envelope` carrying `traceId`/`sessionId`/`idempotencyKey`)
>    — reuse it; do not reinvent envelopes.
> 2. **The deployed herd coordinates through neither A2A route**: it uses
>    `@miadi/hermes-conductor` TerminalEventContract receipts + the gateway
>    webhook ingress (see `../herd-runtime/`). The working counter-example
>    to the v1 pattern exists.
> Authority rule between the two vocabularies: `../herd-runtime/06-package-substrate-map.spec.md`.

This folder defines how Miadi-Agent uses the existing Miadi A2A surface as a runtime boundary rather than only a Redis queue and demo route.

The goal is to make agent-to-agent handoff a real extension surface for `runtime/hermes-agent` and related delegation patterns.

## Files

- `SPEC.md` — master RISE specification for Miadi-Agent A2A runtime use
- `STATUS.md` — what is grounded today vs still not wired

## Relationship to root `rispecs/a2a/`

The root `rispecs/a2a/` family defines the implementation-neutral A2A foundation already present in Miadi.

This folder narrows that family to the Miadi-Agent runtime question:

- what belongs inside the Hermes-like runtime boundary
- what remains Miadi platform responsibility
- how broker/tracer/routes support subprocess, delegation, and future MCP-adjacent runtime collaboration
- why the earlier A2A idea never became a durable runtime pattern

## Grounding sources

- `/src/Miadi/llms/llms-rise-framework.txt`
- `/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md`
- `/src/Miadi/lib/a2a-message-broker.ts`
- `/src/Miadi/lib/a2a-tracer.ts`
- `/src/Miadi/app/api/a2a/message/route.ts`
- `/src/Miadi/app/api/a2a/messages/route.ts`
- `/src/Miadi/app/api/a2a/health/route.ts`
- `/src/Miadi/app/api/a2a-test/route.ts`
- `/src/Miadi/llms/llms-miadi-a2a-llm-guide.md`
- `/src/Miadi/llms/llms-miadi-a2a-human-guide.md`
