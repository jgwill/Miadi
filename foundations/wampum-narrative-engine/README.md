# Foundations — Wampum Narrative Engine

**Repo:** `Miadi-18`
**Topic root:** `foundations/wampum-narrative-engine/`
**Date:** 2026-06-15
**Method:** `deep-research-foundations` (Research Diamond, live-web-verified + local-source-grounded)
**Primary local source:** `/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606`
**Crosswalk:** `foundations/decolonization-protocol-extensions/`, `foundations/oral-tradition-storywork/`,
`foundations/linguistic-relativity-indigenous-epistemology/` — carried into this repo 2026-09-20.
*(This line formerly pointed at `/workspace/repos/avadisabelle/…/foundations/`, a path that no longer
exists on this machine — which is why those packets are now carried rather than referenced.)*

---

## What this packet grounds

The repo already names a foundation it had not yet researched. `packages/ncp-story-studio/AGENTS.md`
line 10 reads:

> *Foundation: Wampum Narrative Engine + Narrative Context Protocol → Holistic Narrative Context Protocol (stories as education).*

This packet supplies the missing scholarship behind that line. It grounds the **Wampum Narrative
Engine** — an existing artifact (`metadata.json`: *"Interactive platform representing Wampum Belt
Sequencing as a non-linear narrative, memory-keeping, and relational diplomatic protocol system"*) —
in recognized academic fields, and shows how it complements the **Narrative Context Protocol (NCP)**
work in this repo.

The central finding: **the Wampum Narrative Engine is the structural answer to the four Western
assumptions that the NCP inherits from Dramatica.** Where NCP enforces linear sequence, an individual
protagonist, conflict-as-engine, and a subtext/storytelling split, wampum offers spatial non-linearity,
a relational/collective subject, treaty-as-engine (reciprocity), and meaning that is inseparable from
who reads the belt. This is not decoration. It is a second eye (*Etuaptmumk*) on narrative structure.

## Fields covered (MECE)

| File | Field | Primary anchor |
|------|-------|----------------|
| `material-rhetoric-and-nonlinear-hypertext.md` | Digital Rhetoric / Hypertext Theory | Haas, *Wampum as Hypertext* (2007) — nodes/links, layered material meaning |
| `treaty-diplomatic-protocol-and-relational-governance.md` | Treaty Studies / Relational Governance | Kaswentha, Covenant Chain, Dish with One Spoon — living, maintained agreements |
| `perspectival-narratology-and-prompt-layering.md` | Narratology / Multiperspectivity | The `RelationalPerspective` system (ELDER/HOST/GUEST/OBSERVER) as prompt-layering |
| `indigenous-data-sovereignty-and-cultural-protocol.md` | Data Governance / Cultural Protocol | CARE + OCAP, wampum.codes, Onondaga custodianship |

Layer files: `context-layer.md` (shared language, provenance, placement), `intent-understanding.md`
(why now, audience, structural tension), `synthesis.md` (the integrated reading + engineering bridge).
Provenance: `source-ledger.yaml`.

Issue anchors:
- Foundations lane: `jgwill/Miadi#437`
- NCP bridge lane: `jgwill/Miadi#438`
- Package surface lane: `jgwill/Miadi#439`

## How this feeds the work in this repo

- **`packages/ncp-story-studio`** → a derived schema that bridges the NCP `Storyform` to the Wampum
  belt model (2D notation + `NarrativeAnchor` + per-perspective readings). See
  `rispecs/wampum-narrative-engine/ncp-wampum-schema-bridge.spec.md`.
- **Prompt-layering** → the engine's four `RelationalPerspective` roles are a perspective-generation
  layer the user explicitly anticipated. Specified in
  `rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md`.
- **Holistic NCP** → this packet is the missing engineering-facing complement to the holistic-NCP
  repo's three culture-facing packets (oral-tradition-storywork, decolonization-protocol-extensions,
  linguistic-relativity-indigenous-epistemology). It does not duplicate them; it crosswalks to them.

## Research method

Inline Research Diamond: four field lanes researched against live web sources plus two grounded local
codebases (the Wampum engine source and the holistic-NCP foundations). The NCP paper (Gerba, arXiv
2503.04844) and the engine's own `WampumModels.kt` are primary sources. Source quality and
verification status are recorded per-entry in `source-ledger.yaml`.

## Cultural-protocol caution

Wampum belts are living records held in custodianship (the Onondaga Nation are Keepers of the Central
Fire). This packet treats belt meanings as **cited from public Haudenosaunee and scholarly sources**,
never as our own authority to fix or own. Any product built on this foundation must carry the
governance constraints in `indigenous-data-sovereignty-and-cultural-protocol.md`. Handle with care.
</content>
</invoke>
