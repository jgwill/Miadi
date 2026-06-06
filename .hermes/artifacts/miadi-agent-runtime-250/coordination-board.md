# Miadi-Agent Coordination Board

Updated: 2026-05-18T20:02:00-04:00
Branch: `feat/miadi-agent-runtime-250`
Primary anchors: `jgwill/Miadi#250`, `#256`, `#261`, `#239`
Visible route: `/consultation-peek`

## Aim

Convert the current multi-agent thread into bounded lanes with durable artifacts, visible status, and fewer dangling sessions.

## Guardrails

- Keep the aspiration register separate from chronicle archaeology; cross-link by `trace_id`.
- Keep PDE first-class as a typed family inside chronicle lineage.
- Keep inbox authority append-and-adjudicate only for now.
- Allow only low-risk whitelisted inbox transitions first: `receipt`, `ack`, `route`, `needs-review`.
- Keep canvas / peek observable and read-model oriented, not authority-bearing.
- Advance bounded work without asking Guillaume for validation when scope is already clear.

## Active lanes

| lane | session key | owner focus | requested artifact | status |
| --- | --- | --- | --- | --- |
| governance-router | `kherix-gaia-governance-router` | authority contracts / launch orchestration / inbox trust | upgraded governance memo + issue crosswalk + branch hints | refreshed |
| chronicle-pde-provenance | `kherix-gaia-chronicle-pde-provenance` | lineage architecture / chronicle-PDE-provenance / naming discipline | convergence memo + ID shapes + issue body | refreshed |
| smcraft-modeling-surface | `kherix-gaia-smcraft-modeling-surface` | observable surfaces / consultation capture / SMCraft modeling | revised SMDF handoff + state diagram + visible-surface wedge | refreshed + local wedge implemented |

## Remote returns folded into this board

### Governance router
- Responsibility split held.
- Suggested inspecting remote branch `origin/feat/miadi-agent-runtime-250-gaia-project-governance`.
- Verified that branch exists and adds:
  - `rispecs/miadi-code/miadi-agent/orchestration-proposals/260509-github-projects-structural-runtime-memory.md`

### Chronicle / PDE / provenance
- Chronicle remains the record of what happened.
- Aspiration register remains separate and future-facing.
- Cross-link via `trace_id`.
- PDE remains first-class inside chronicle lineage.
- ID-shape work is ready to be folded into canonical contract surfaces next.

### SMCraft / visible surface
- Peek-first surface is the right first wedge.
- State sequence used locally:
  - `ConsultationNeeded`
  - `ConsultationInProgress`
  - `ConsultationCaptured`
  - `ModelingDraftReady`
  - `VisibleSurfaceReady`
  - `PrFeedbackReady`
  - `Implementing`
  - `ClosedWithArtifact`
- Local visible route is now implemented at `/consultation-peek`.

## Local artifacts

- `./.hermes/artifacts/miadi-agent-runtime-250/v0-claude-starter-packet.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/governance-router.txt`
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/chronicle-pde-provenance.txt`
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/smcraft-modeling-surface.txt`
- `./.hermes/artifacts/miadi-agent-runtime-250/lane-refresh-summary.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/miadi-agent-phase-1-consultation-read-model.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/chronicle-aspiration-pde-lineage.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/consultation-peek-read-model.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/smdf-handoff-v1.md`

## Implementation artifacts

- `app/consultation-peek/page.tsx`
- `lib/consultation-peek.ts`
- `lib/consultation-peek-fixture.ts`
- `lib/consultation-peek.test.ts`
- `./.hermes/artifacts/miadi-agent-runtime-250/tsconfig.consultation-peek.json`

## Verification

- `npx tsx --test lib/consultation-peek.test.ts` ✅
- `npx tsc --noEmit -p .hermes/artifacts/miadi-agent-runtime-250/tsconfig.consultation-peek.json` ✅
- Route rendered over Next dev server and was manually checked at `/consultation-peek` ✅
