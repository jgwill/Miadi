# A2A RISE Specifications

This folder contains the RISE specification family for Miadi's Agent-to-Agent communication layer.

A2A gives Miadi a durable handoff surface where one agent, session, or future external runtime can pass structured work to another without collapsing everything into one process. The current implementation is Redis-backed, HTTP-addressable, and trace-aware.

## Files

- `00-a2a-master.spec.md` — system overview, desired outcomes, structural tension, and component map
- `01-message-broker.spec.md` — Redis-backed queue behavior and data model
- `02-tracing-observability.spec.md` — trace lifecycle and logging expectations
- `03-http-api.spec.md` — send/receive/read/clear/health contracts
- `04-session-inheritance-and-agent-handoff.spec.md` — child-session continuation and future external-agent collaboration
- `05-miadi-agent-runtime-extension.spec.md` — pointer from the A2A foundation to Miadi-Agent runtime-boundary usage
- `06-hawk-inspired-next-gen.spec.md` — **v2 direction-setting spec** drawn
  from Cheng et al. 2025 (HAWK). Its I1–I16 contract layer is implemented in
  `@miadi/a2a-contracts`; the complete HAWK runtime remains future work. The
  source boundary lives in `foundations/hAWK/`.
- `STATUS.md` — implementation grounding, commit provenance, and next gaps

## How to Use These Specs

1. Start with `00-a2a-master.spec.md`.
2. Read the component specs for the exact surface you are implementing.
3. Use `04-session-inheritance-and-agent-handoff.spec.md` when integrating Miadi agents with future runtimes such as a Hermes-like collaborator.
4. Check `STATUS.md` before assuming a flow is already wired end-to-end.

## Grounding Sources

These specs were drafted from the current implementation and companion docs:

- `lib/a2a-message-broker.ts`
- `lib/a2a-tracer.ts`
- `lib/tracer.ts`
- `app/api/a2a/message/route.ts`
- `app/api/a2a/messages/route.ts`
- `app/api/a2a/health/route.ts`
- `app/api/a2a-test/route.ts`
- `A2A_QUICK_START.md`
- `ARCHITECTURE_A2A_UNIFIED_VISION.md`
- `llms/llms-miadi-a2a-llm-guide.md`
- `llms/llms-miadi-a2a-human-guide.md`
