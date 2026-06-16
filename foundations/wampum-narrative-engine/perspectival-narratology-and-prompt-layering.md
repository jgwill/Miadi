# Field — Perspectival Narratology & Prompt-Layering

**Discipline:** Narratology (focalization / multiperspectivity) + LLM prompt engineering
**Primary anchors:** the engine's `RelationalPerspective` system; Archibald's storywork (via crosswalk
to holistic-NCP `oral-tradition-storywork`); the NCP perspective model (Gerba, 2025).
**Engine surface it grounds:** `RelationalPerspective`, `NarrativeAnchor.readings`,
`generateOralHistory(..., perspective)`.

## Canonical concepts

- **Focalization / multiperspectivity.** In narratology, *who perceives* is distinct from *who speaks*.
  Multiperspectival narrative presents the same events through multiple focalizers; no single one is the
  "objective" telling. The Wampum engine takes the strong form: the *same anchor* yields four readings,
  each valid within its relation.
- **NCP's perspective model.** NCP (Dramatica-derived) fixes four throughlines — `i / you / we / they`
  (Main Character / Influence / Relationship / Objective). These are *structural* positions inside a
  single problem-solving "story mind."
- **The engine's relational positions.** ELDER (keeper of sacred oral covenant), HOST (sovereign of
  territory), GUEST (newcomer / treaty-maker), OBSERVER (contemporary analyst). These are *relational*
  positions defined by stance toward the agreement — not slots in one mind. The set is **open**: a
  fifth (e.g. a seven-generations / future voice) can be added without schema change.
- **Reading-as-performance (Archibald).** In storywork, meaning emerges in the relationship between
  teller, listener, and context; the *how* of telling is the *what* of meaning. This grounds why a
  perspective is not a filter over fixed content but a *generator* of distinct, co-valid content.

## The prompt-layering contract (key finding)

The user anticipated this exactly: *"we'll need a prompt-layering to create perspective for the Wampum
Narrative Engine."* The engine's single generative call generalizes to a four-layer composition:

```
read(target, perspective) -> reading
  L1 system/covenant : the whole belt's relational meaning (category + generalReadings)
  L2 perspective     : role + stance of the chosen RelationalPerspective (open set)
  L3 anchor/local    : title, (row,col), bead pattern in scope
  L4 protocol/consent: custodianship + CARE/OCAP constraints bounding what may be said
```

- **Layer, not field.** Because perspective is composed at read-time, adding a perspective = adding a
  role to L2. The belt data does not change. This is the architectural reason to model perspective as a
  prompt layer rather than as stored per-perspective text.
- **Co-validity, not ranking.** The contract must not pick a "correct" reading. ELDER and OBSERVER
  readings of the Kaswentha canoe are *both* true; the UI presents them side-by-side (echoing the Two
  Row itself — parallel, non-hierarchical).
- **Mapping to NCP.** `i/you/we/they` are projected onto relational roles in the schema bridge, but the
  wampum set stays open where NCP's is closed. The lossy projection (closed → open) is surfaced, not
  hidden.

## Cautions

- The ELDER perspective speaks sacred/ceremonial register. The generation layer must hold **L4** as a
  hard gate: it may decline to fabricate sacred content it has no authority to render (see data
  sovereignty field). A "perspective" is not a costume.
- Avoid collapsing relational positions into Dramatica throughlines; the mapping is a bridge, not an
  equivalence.

## Engineering implications

- Implement perspective as a composable prompt assembler (L1–L4), with roles in a registry, not an enum
  baked into generation.
- Default UI = parallel display of all available perspectives for an anchor (the Two Row pattern), with
  a switcher to focus one.
- Per-perspective output is cached but invalidated on re-read (living-rhetoric maintenance) and on
  consent-state change.
- Specified in `rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md`.

## Provenance notes

The `RelationalPerspective` roles and per-anchor readings are read directly from the engine source
(`WampumModels.kt`, verified). The storywork grounding crosswalks to the holistic-NCP
`oral-tradition-storywork` packet (Archibald 2008). NCP's perspective model is from Gerba (2025).

## Sources

- Engine source: `pto-wampum-belt-sequencing-non-linear-storytelling2606/app/.../data/WampumModels.kt`
  (local, verified)
- Gerba, H. (2025). *Narrative Context Protocol*. arXiv:2503.04844: https://arxiv.org/abs/2503.04844
- Crosswalk: holistic-NCP `foundations/oral-tradition-storywork/` (Archibald, *Indigenous Storywork*,
  2008)
</content>
