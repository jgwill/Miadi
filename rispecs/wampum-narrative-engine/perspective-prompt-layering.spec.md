# Perspective Prompt-Layering — RISE Specification

**Parent:** `00-wampum-narrative-engine-master.spec.md`
**Foundation:** `foundations/wampum-narrative-engine/perspectival-narratology-and-prompt-layering.md`
**Grounds engine surface:** `RelationalPerspective`, `NarrativeAnchor.readings`,
`generateOralHistory(..., perspective)`.

> The user anticipated this exactly: *"we'll need a prompt-layering to create perspective for the Wampum
> Narrative Engine."* This spec defines that layering.

---

## Desired Outcome Definition

**What we are creating:** A composable prompt-layering contract that generates a perspective-specific
*reading* for any belt or anchor, where perspective is an **open registry of relational roles**, not a
fixed field — so a new perspective is added by registering a role, never by changing belt data.

**How we will know it is achieved:**
- The same anchor renders co-valid Elder / Host / Guest / Observer readings, presented in parallel.
- A new perspective (e.g. a seven-generations / future voice) is added with one registry entry.
- The layer can **decline** to render content it has no custodial authority to state.

## Natural Language Functional Description

A reading is composed at request time from four layers:

```
read(target, perspective) -> reading

  L1  Covenant layer   the whole belt's relational meaning
                       (category + generalReadings; what this belt is FOR)
  L2  Perspective layer the chosen role's stance & voice, from an open registry
                       (ELDER | HOST | GUEST | OBSERVER | <registered>)
  L3  Local layer      the target's title, (row,col), bead pattern in scope
  L4  Protocol layer   custodianship + CARE/OCAP constraints bounding what may be said
```

L1 sets relation, L2 sets voice, L3 sets locus, L4 sets permission. The assembler composes L1→L4 into the
generation prompt; L4 is a hard gate evaluated before generation, able to short-circuit to a recorded
refusal.

### Seed perspective registry (from the engine, extensible)

| id | display | stance (role) |
|----|---------|---------------|
| `ELDER` | Indigenous Elder / Keeper | Preserves sacred oral history; reminds parties of perpetual covenant |
| `HOST` | Host Nation Envoy | Sovereign protector of territory; mutual respect, non-interference |
| `GUEST` | Newcomer / Guest Envoy | Traveling treaty-maker; charts own path in respect of host agreement |
| `OBSERVER` | Contemporary Observer | Reads belt as historical/structural database; analytic register |

A registered perspective supplies: `id`, `display`, `stance`, optional `register` (e.g. `sacred`,
`analytic`), and optional `consent_required: true`.

## Structural Tension Dynamics

**Current reality:** The engine bakes four perspectives into an enum and one generation call; NCP fixes
four Dramatica throughlines (`i/you/we/they`). Both are closed sets.

**Desired outcome:** Perspective is an open, composable layer; readings are generated, co-valid, and
governance-bounded.

**Natural progression:** Lift perspective out of the enum into a registry → define the four-layer
assembler → add the L4 consent gate → present readings in parallel (the Two Row pattern) → cache per
(target, perspective, consent_state) and invalidate on re-read or consent change.

## Creative Advancement Scenarios

1. A reader switches perspective on the canoe anchor; the system re-narrates rather than filtering.
2. A designer registers a "Land / More-than-human" perspective; it renders immediately, no schema change.
3. An Elder-register reading is requested without authority; L4 returns a recorded, respectful refusal
   instead of fabricating sacred content.

## Technical Requirements

- A `PerspectiveRegistry` (open set) and a `ReadingAssembler` composing L1–L4.
- An L4 `consent gate` consulting custodianship/consent metadata (links to schema-bridge spec); wire to
  existing `ocap_compliance_checker` / `mw_consent_grant` tooling.
- Parallel-presentation default; switcher for focus.
- Read-event semantics (a "read" can update `CommitmentLog` recency — living rhetoric).

## Quality Criteria

- ✅ Perspective is a layer, not a field (open registry)
- ✅ Readings are co-valid, presented in parallel (non-hierarchical)
- ✅ Governance gate can decline (Authority to Control)
- ✅ Faithful to engine source + storywork (reading-as-performance)
- ✅ No "correct" reading is selected for the user
</content>
