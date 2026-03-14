# Ceremony Implementation — NOT ACCEPTABLE

**Date**: 2026-03-13
**Assessment**: The entire `app/ceremony/` and `app/api/ceremony/` implementation is not acceptable.

---

## ⛔ WARNING TO ALL AGENTS (LLM AND HUMAN)

**The "What Should Replace It" section below contains GERMINATING CONCEPTS, NOT VERIFIED TRUTH.**

These are early-stage ideas observed from adjacent codebases where other agents are building a standard that is itself still evolving. An LLM reading this document and treating it as implementation-ready specification WILL produce false assumptions that compound into structural damage.

**DO NOT:**
- Implement from the replacement suggestions without explicit human approval
- Treat references to `/workspace/rispecs/` as finalized standards — they are drafts from a sibling codebase
- Generate code based on the TraceFlow, OntologicalDecomposition, or CompanionChatProtocol descriptions here — those concepts are being developed elsewhere and may change
- Assume the PDE → STC pipeline mapping (EAST→DesiredResult, SOUTH→CurrentReality, WEST→StructuralTension, NORTH→ActionSteps) is canonical — it is a conceptual direction, not a confirmed schema

**The only facts in this document are:**
1. The current `app/ceremony/` and `app/api/ceremony/` implementation is not acceptable
2. It predates and does not conform to work happening in sibling codebases
3. The rispecs in this directory are outdated reference material

Everything else is interpretation by an LLM (Claude) during a session on 2026-03-13, subject to the hallucination and false-confidence patterns that LLMs are known for. Treat accordingly.

---

## What Exists

### Pages (`app/ceremony/`)

| Path | What it does |
|------|-------------|
| `app/ceremony/page.tsx` | SVG Medicine Wheel with clickable quadrants, direction cards, DirectionPanel component |
| `app/ceremony/ceremonies/page.tsx` | Ceremony list view |
| `app/ceremony/dashboard/page.tsx` | Dashboard with CeremonialTimeline, StructuralTensionChart, ConsensusStatus widgets |

### API Endpoints (`app/api/ceremony/`)

| Path | What it does |
|------|-------------|
| `archive/` | Store and retrieve ceremony archives |
| `commit/` | Prepare and finalize ceremony-aware git commits |
| `issue/` | Create ceremony-linked GitHub issues |
| `list/` | GET/POST ceremony CRUD |
| `pr/` | Create/consensus-update/merge ceremony-linked PRs |
| `tension/` | Tension chart visualization |
| `webhook/` | GitHub webhook handler |

---

## Why NOT ACCEPTABLE

### 1. Does not conform to the standard being built

The Mia Platform (`/workspace/rispecs/`) defines the authoritative ceremony-protocol standard via `medicine-wheel-ceremony-protocol` package:

- **Phase transitions**: opening → council → integration → closure (mapped to Four Directions)
- **Governance enforcement**: protected path checking, access level resolution, ceremony-required changes
- **TraceFlow integration**: ceremony phases become root spans (`ceremony.phase.east`, etc.)
- **PDE as EAST**: PDE decomposition runs INSIDE the ceremony cycle, not separate from it

The current `app/ceremony/` implementation predates this standard and does not implement any of it.

### 2. Disconnected from PDE

`app/pde/` and `app/api/pde/` are the working EAST direction implementation. The ceremony pages have no connection to PDE. Per `pde-four-directions-canonical.spec.md`, PDE IS the EAST — Four Directions is section 1 of every decomposition. The ceremony UI doesn't know this.

### 3. Disconnected from TraceFlow

Per `/workspace/rispecs/09-observability-traceflow.spec.md`, ceremony phases are root spans in the observability system. The current ceremony implementation emits no trace data. Phase transitions are not instrumented.

### 4. Disconnected from OntologicalDecomposition

Per `/workspace/lib/medicine-wheel/rispecs/prompt-decomposition.spec.md`, the `MedicineWheelDecomposer` produces `OntologicalDecomposition` with:
- `wilsonAlignment` scores
- `ceremonyGuidance` (triggered when directional balance < 0.3)
- `ceremonyRequired` boolean
- `narrativeBeats` per action item

The ceremony implementation knows nothing about this type. It cannot consume decompositions or respond to ceremony guidance.

### 5. UI is a static display, not a workflow

The SVG wheel is visually functional but represents no live state. You can click directions and see teaching text. No ceremony is actually conducted. No phase transitions occur. No governance checks run.

---

## What Should Replace It — GERMINATING CONCEPTS (NOT SPECIFICATIONS)

The following are directional observations, NOT implementation instructions. They emerged from reading sibling codebases where a standard is being developed. That standard is itself incomplete and evolving.

Possible directions (require human validation before any implementation):

1. **`medicine-wheel-ceremony-protocol`** package defines phase lifecycle and governance — but its integration into Miadi is undefined
2. **PDE may trigger ceremony** when directional balance is poor — conceptual, no implementation exists anywhere
3. **TraceFlow may use ceremony phases as root spans** — specified in a draft rispec, not built
4. **Companion Chat Protocol** may replace standalone ceremony UI — draft rispec, no implementation

The rispecs in this directory (`00-ceremony-hub.spec.md` through `08-ceremony-dashboard.spec.md`) should be re-evaluated — but re-evaluation requires human-led sessions with access to the evolving standard, not autonomous LLM interpretation.

---

## Disposition

- `rispecs/ceremony/*.spec.md` — **KEEP** as reference, re-evaluate against Mia Platform standard
- `rispecs/ceremony/COMPATIBILITY.md` — **KEEP** as valid compatibility mapping
- `app/ceremony/` — **NOT ACCEPTABLE** — replace when conforming to standard
- `app/api/ceremony/` — **NOT ACCEPTABLE** — API surface needs redesign per ceremony-protocol spec
- `app/pde/` — **This is the actual working EAST** — ceremony should consume it, not ignore it

---

**Standard references**:
- `/workspace/rispecs/09-observability-traceflow.spec.md`
- `/workspace/rispecs/02-companion-chat-protocol.spec.md`
- `/workspace/rispecs/pde-four-directions-canonical.spec.md`
- `/workspace/rispecs/pde-to-stc-pipeline.spec.md`
- `/workspace/lib/medicine-wheel/rispecs/ceremony-protocol.spec.md`
- `/workspace/lib/medicine-wheel/rispecs/prompt-decomposition.spec.md`
