# NCP ↔ Wampum Schema Bridge — RISE Specification

**Parent:** `00-wampum-narrative-engine-master.spec.md`
**Foundation:** `foundations/wampum-narrative-engine/synthesis.md` §4
**Consumes:** NCP `Storyform` (Gerba, arXiv:2503.04844); Wampum belt model (`WampumModels.kt`)
**Target package:** a derived `@miadi/ncp-story-studio/wampum` sub-package.

---

## Desired Outcome Definition

**What we are creating:** A schema that round-trips between the NCP `Storyform` and the Wampum belt
model, so a story can move between linear-structural and spatial-relational forms with its lossy edges
surfaced as creative tension rather than hidden.

**How we will know it is achieved:**
- `project(Storyform) -> Belt` lays beats out as anchors and renders perspectives.
- `read(Belt) -> Storyform` folds anchors into beats and seeds a throughline from the dominant relation.
- Every projection reports what it could not carry across (the surfaced loss).

## Natural Language Functional Description

The belt model adds what the `Storyform` lacks (a 2D `notation`, relational perspectives, a living
`CommitmentLog`) and reframes what it has (sequence → coordinate; binary dynamics → relational stance;
single subtext → co-valid readings).

### Mapping

| NCP `Storyform` | Wampum belt model | Bridge rule |
|---|---|---|
| `perspectives: i / you / we / they` | `RelationalPerspective[]` (open registry) | Project throughlines onto seed roles; wampum set stays open. Read-back: dominant perspective → throughline. |
| `storybeats[]` with `sequence: int` | `NarrativeAnchor[]` at `(row, col)` | Sequence → spatial coordinate; on projection `sequence` becomes optional. Read-back: coordinate order is *offered*, not imposed. |
| `dynamics` (binary pairs: change/steadfast, success/failure) | belt `category` (Treaty/Peace/Alliance/Memory/Unity) + covenant semantics | Conflict polarity → relational stance. Lossy: binary tension is recorded as a note, not forced onto the belt. |
| subtext (single deep meaning) | `readings: Perspective -> text` | One subtext → N co-valid readings. Read-back: subtext is *not* synthesized from readings; the plurality is preserved and flagged. |
| — | `CommitmentLog` (signatories, status) | New. No `Storyform` equivalent; preserved as belt-only state. |
| — | `notation` (W/P field, width×height) | New. The belt's spatial "source"; not derivable from a `Storyform` (must be authored). |

### Surfaced loss (required output of any projection)

Every `project`/`read` returns a `crossing_report`:
- fields with no faithful counterpart (e.g. `CommitmentLog`, `notation` when going belt→Storyform;
  binary `dynamics` when going Storyform→belt),
- where a closed set met an open set (throughlines ↔ relational registry),
- where plurality was collapsed or preserved (subtext ↔ readings).

This report is the **point**, not an error log: it is where Two-Eyed Seeing is made visible. Hiding it
would collapse one eye into the other.

## Structural Tension Dynamics

**Current reality:** `Storyform` and belt are unrelated schemas in two repos; no crossing exists.

**Desired outcome:** A documented, lossy-by-design bridge with a crossing report, packaged as
`@miadi/ncp-story-studio/wampum`.

**Natural progression:** Define the belt types → define `project` and `read` → emit `crossing_report` →
add the Belt view (reusing `GraphView`) → carry custodianship/consent across the boundary.

## Creative Advancement Scenarios

1. A linear three-act `Storyform` is projected to a belt; the crossing report notes that binary
   `dynamics` were preserved as annotations, not woven — the author decides whether to re-author them as
   relational stance.
2. A Two Row belt is read into a `Storyform` for export to a linear tool; the report flags that four
   co-valid readings were preserved as alternates, with none promoted to canonical subtext.

## Technical Requirements

- Belt types (`Belt`, `NarrativeAnchor`, `CommitmentLog`, `PerspectiveRegistry`) with custodianship +
  consent metadata.
- `project(Storyform): { belt, crossing_report }` and `read(Belt): { storyform, crossing_report }`.
- Reuse studio `GraphView` node/link primitives for the Belt view.
- Package shape: `@miadi/ncp-story-studio/wampum` beside the planned `/schema`, `/graph`, `/editor`.

## Quality Criteria

- ✅ Round-trips with explicit, surfaced loss
- ✅ Open relational set not forced into closed throughlines (or vice versa)
- ✅ Plurality of readings preserved, never auto-collapsed to one subtext
- ✅ Derive, don't replace (the `Storyform` is untouched)
- ✅ Governance crosses the boundary with the data
</content>
