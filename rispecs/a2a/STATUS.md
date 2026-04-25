# A2A Status

## Current Implementation Grounding

A2A exists today as a working foundation inside Miadi.

### Implemented

- Redis-backed message persistence through `lib/a2a-message-broker.ts`
- Structured trace emission through `lib/a2a-tracer.ts` and `lib/tracer.ts`
- HTTP routes:
  - `POST /api/a2a/message`
  - `GET /api/a2a/messages?agentId=...`
  - `PATCH /api/a2a/messages?messageId=...`
  - `DELETE /api/a2a/messages?agentId=...`
  - `GET /api/a2a/health`
- Demo orchestration route: `POST /api/a2a-test`
- Quickstart + human/LLM guides

### Partially Implemented

- Session inheritance is documented and partially shaped in the architecture and guides, but not yet wired as a first-class reusable contract outside the demo and handoff examples.
- Trace correlation exists, but `traceId` is currently accepted by the send API for logging rather than persisted as a field on the stored message object.
- The demo flow proves message handoff and tracing, but still uses simulated agent execution rather than a real runtime adapter.

### Not Yet Implemented

- Real external runtime execution behind A2A handoff
- Guaranteed multi-agent orchestration across Miadi and an external Hermes-like runtime
- Queue cleanup semantics that also manage orphaned message bodies after queue deletion
- Delivery guarantees beyond the current poll-and-mark-read pattern

## Commit Provenance

Key commits visible in git history:

- `829e32d` — initial A2A foundation: message broker, tracer, test endpoint, docs
- `5f1ed9a` — working API routes and consolidated documentation
- `13c3a36` — README/roadmap alignment for A2A flow and session inheritance

## Suggested Priority

1. Stabilize A2A as a spec family under `rispecs/a2a`
2. Formalize session inheritance payload shape
3. Introduce runtime adapters so A2A can hand off work to real agents instead of only simulated ones
4. Add cross-runtime conventions so Miadi-agent and a Hermes-like agent can exchange work safely and observably
