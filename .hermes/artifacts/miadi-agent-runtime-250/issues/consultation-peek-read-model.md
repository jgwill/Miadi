# Issue Draft — Consultation Peek Read Model

## Title
Add an authority-safe consultation peek read model for Miadi-agent coordination

## Problem
Current agent coordination keeps producing parallel sessions, but the operator does not get a stable, visible surface that shows where the work stands. This creates micromanagement pressure, weak continuity, and too many dangling threads. A visible surface is needed, but it must stay a read model rather than becoming the source of truth for orchestration or authority.

## Desired outcome
Provide a local-first consultation peek surface that projects coordination state from canonical artifacts without owning authority.

## Scope
- render lane cards for active collaboration threads
- show current lifecycle state, next transition, `trace_id`, issue anchors, and linked artifacts
- use a fixed lifecycle vocabulary for the first proving wedge
- keep the surface read-only and artifact-driven

## Lifecycle vocabulary
1. `ConsultationNeeded`
2. `ConsultationInProgress`
3. `ConsultationCaptured`
4. `ModelingDraftReady`
5. `VisibleSurfaceReady`
6. `PrFeedbackReady`
7. `Implementing`
8. `ClosedWithArtifact`

## Acceptance criteria
- route exists at `/consultation-peek`
- the route shows at least three lane cards from local fixture data
- each lane shows current state, next transition, `trace_id`, issue anchors, and artifact refs
- the surface is explicitly documented as read-model only
- no semantic or execution state changes are performed directly from the view

## Notes
Related anchors:
- `jgwill/Miadi#250`
- `jgwill/Miadi#256`
- `jgwill/Miadi#261`
- `jgwill/Miadi#239`
