# Wampum Narrative Engine — Master RISE Specification

**Status:** discovery → specification (2026-06-15)
**Foundation:** `foundations/wampum-narrative-engine/`
**Origin artifact:** `/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606`
**Consumes / extends:** `packages/ncp-story-studio`
**RISE:** Reverse-engineered from the engine source + NCP paper → Intent extracted → Specified here →
Exported as the contract for a derived Wampum-capable studio.

---

## Desired Outcome Definition

**What we are creating:** A first-class **Wampum narrative mode** inside NCP Story Studio that lets
writers and agents hold a story as a *belt* — a non-linear, spatially addressed, multi-perspective,
living record — standing beside (not replacing) the linear NCP `Storyform`.

**How we will know it is achieved:**
- A `Storyform` can be projected onto a belt, and a belt read back into a `Storyform`, with the lossy
  edges made visible rather than hidden.
- Any narrative anchor can be re-narrated through four (or more) relational perspectives on demand.
- Agreements are held as living records (Active / Renewed / Under Review), renewable through a
  maintenance act ("polish the chain"), wired to existing consent/MMOT ceremony tooling.
- Custodianship and consent are carried in the data model, and the generation layer can decline to
  fabricate content it has no authority to state.

**Why it is valuable:** It gives the studio a second eye (*Etuaptmumk*) — the structural reply to the
Western assumptions NCP inherits from Dramatica. Stories of treaty, kinship, ecology, and ceremony gain
a native home; the holistic-NCP vision ("stories as education") gains a concrete engine.

## Natural Language Functional Description

The Wampum Narrative Engine treats narrative as a function of **belt × reading position**. A belt is a
2D woven field (`notation`: row-major `W`/`P`); meaning is accessed by *place on the weave* through
`NarrativeAnchor`s at `(row, col)`, each carrying a title and a map of perspective → reading. A belt
also carries its agreements as a `CommitmentLog` — signatories and a renewable status — because in this
tradition a record stays valid only by being re-read and re-affirmed.

Reading is performance: the same anchor read by an Elder, a Host, a Guest, or an Observer yields four
co-valid tellings. Perspective is therefore generated at read-time through a **prompt-layering contract**
(see `perspective-prompt-layering.spec.md`), not stored as fixed text — which is why new perspectives
can be added without changing belt data.

## Structural Tension Dynamics

**Current reality:** NCP work in-repo models stories as linear (`storybeat.sequence`), single-protagonist
(`i/you/we/they`), conflict-driven, with a separable subtext. The Wampum engine exists only as an
isolated Android/Gemini prototype with no schema contract and no presence in this repo.

**Desired outcome:** Wampum is a schema-bridged, perspective-layered, governance-aware narrative mode in
the studio, holding spatial/relational/living meaning alongside NCP's portable structure.

**Natural progression:** Reverse-engineer the engine's model → specify a bridge to the `Storyform` →
specify perspective as a prompt layer → carry governance in the type → render a Belt view that reuses the
studio's existing node/link graph vocabulary. Each step advances the studio toward holding both eyes
without collapsing either; the lossy edges of the projection are where the creative tension lives and are
surfaced deliberately.

## Creative Advancement Scenarios

1. **A writer reads a treaty.** They open the Two Row belt, click the canoe anchor, and see Elder, Host,
   Guest, and Observer readings side-by-side (parallel, non-hierarchical — the belt's own form). They add
   a fifth "future generations" perspective; the system generates it without a schema change.
2. **An agent projects a Storyform.** A linear NCP story is laid out as anchors on a belt; the agent
   renders each beat through relational perspectives and notices the dominant relation, seeding a
   throughline on the read-back.
3. **A council renews an agreement.** A `CommitmentLog` tarnishes to `Under Review`; a maintenance act
   ("polish the chain") moves it to `Renewed Bond`, logged through the existing consent-gate ceremony.
4. **A steward withholds sacred content.** An Elder-register reading lacks custodianship authority; the
   generation layer declines and records the refusal — Authority to Control enforced in code.

## Technical Requirements (supporting infrastructure, not implementation)

- A belt schema (`notation`, `NarrativeAnchor`, `CommitmentLog`, `RelationalPerspective` registry) and a
  `Storyform`↔belt bridge — see `ncp-wampum-schema-bridge.spec.md`.
- A four-layer perspective prompt assembler — see `perspective-prompt-layering.spec.md`.
- Custodianship + consent fields on Belt and Reading; a generation gate that can decline.
- A Belt view reusing the studio's `GraphView` node/link primitives.
- Federation: index this spec set and the foundation packet in QMD under `wampum`, `ncp`,
  `prompt-layering`, `indigenous-data-sovereignty`.

## Affected existing specifications (touch points, not yet edited)

Discovery of the Wampum Narrative Engine repositions — but does not rewrite — these. Each should
reference this master spec when next revised:

| Spec / artifact | Why affected |
|---|---|
| `packages/ncp-story-studio/AGENTS.md` | Already names the Wampum foundation; gains a `/wampum` sub-package target |
| `rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md` | Narrative integration now has a non-linear/relational mode |
| `rispecs/storytelling/Storytelling_Lattice.spec.md` | Lattice can hold belt anchors as spatial nodes |
| `rispecs/narrative-clustering-314/` | Clustering gains a perspective axis (relational readings) |
| `rispecs/editor-operator-surface/` | Editor surface gains a Belt view + perspective switcher |
| `NCP_STUDIO_VISION.md` | Four Directions scene model aligns with belt categories/relational stance |

## Quality Criteria

- ✅ Creating focus (a new narrative mode, not a defect patch)
- ✅ Structural dynamics (current → desired → natural progression)
- ✅ Advancing patterns (derive, don't replace; perspective as layer; living records)
- ✅ Two-Eyed Seeing held without collapse
- ✅ Governance load-bearing (CARE/OCAP in the type)
- ✅ Grounded in `foundations/wampum-narrative-engine/`
</content>
