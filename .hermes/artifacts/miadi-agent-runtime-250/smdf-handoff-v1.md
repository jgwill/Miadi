# Revised SMDF Handoff Package v1

Updated: 2026-05-18T20:08:00-04:00
Branch: `feat/miadi-agent-runtime-250`

## Intent
Provide a visible, authority-safe modeling handoff for Miadi-agent consultation lanes.

## Core framing
- chronicle records what happened
- aspiration register records desired states, tensions, hypotheses, and future-facing intent
- both remain separate artifacts linked by `trace_id`
- PDE remains first-class inside chronicle lineage
- peek/canvas surfaces are read models, not authority stores
- inbox authority starts append-and-adjudicate only

## First state model
1. `ConsultationNeeded`
2. `ConsultationInProgress`
3. `ConsultationCaptured`
4. `ModelingDraftReady`
5. `VisibleSurfaceReady`
6. `PrFeedbackReady`
7. `Implementing`
8. `ClosedWithArtifact`

## First data shape
```ts
interface ConsultationPeekEntry {
  title: string
  lane: string
  sessionKey: string
  traceId: string
  state: ConsultationState
  summary: string
  linkedArtifacts: string[]
  issueAnchors: string[]
}
```

## First implementation wedge
- route: `app/consultation-peek/page.tsx`
- helper: `lib/consultation-peek.ts`
- fixture: `lib/consultation-peek-fixture.ts`
- test: `lib/consultation-peek.test.ts`

## Verification
- `npx tsx --test lib/consultation-peek.test.ts`
- `npx tsc --noEmit -p .hermes/artifacts/miadi-agent-runtime-250/tsconfig.consultation-peek.json`

## Follow-on fold targets
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `contracts/01-launch-contract.spec.md`
- `contracts/02-orchestration-contract.spec.md`
- `contracts/03-responsibility-table.spec.md`
