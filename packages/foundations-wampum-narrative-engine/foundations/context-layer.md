# Context Layer — Wampum Narrative Engine

> Shared language, field scope, provenance rules, repo placement, and crosswalk for this packet.
> Date: 2026-06-15.

## Canonical terms

| Term | Meaning as used in this packet |
|------|-------------------------------|
| **Wampum** | Shell beads (white = *quahog* inner / peace; purple = *quahog* eye / weight, gravity, political seriousness) strung or woven into belts by Northeastern Woodlands nations (Haudenosaunee, Anishinaabe, and others). |
| **Belt** | A 2D woven field of beads. Not a sentence — a *surface*. Meaning is spatial, not strictly sequential. |
| **Wampum Narrative Engine** | The existing artifact at `pto-wampum-belt-sequencing-non-linear-storytelling2606`: an interactive platform representing belt sequencing as non-linear narrative + memory-keeping + relational diplomatic protocol. |
| **Notation** | The engine's serialization of a belt: row-major string of `W`/`P` (white/purple) with `width`×`height`. The belt's "source code." |
| **Narrative Anchor** | A `(row, col)` coordinate on the belt carrying a `title` and a *map of perspective → reading*. The unit of non-linear narrative access. |
| **Relational Perspective** | One of four reading positions — `ELDER` (keeper of oral covenant), `HOST` (sovereign of territory), `GUEST` (newcomer/treaty-maker), `OBSERVER` (contemporary analyst). The prompt-layering axis. |
| **Commitment Log** | The engine's living-treaty ledger: `signatories`, `status` (`Active Protocol` / `Renewed Bond` / `Under Review`), timestamp. A belt's agreements as a maintained, re-readable record. |
| **NCP** | Narrative Context Protocol (Gerba, 2025): an open-source narrative standard whose central object is the **Storyform**, used as "guardrails" for generative AI authoring. Western/Dramatica-derived. |
| **Storyform** | NCP's structured register of a story's narrative features (perspectives `i/you/we/they`, storybeats with `sequence`, dynamics as binary pairs). |
| **Reading** | The act, by a wampum keeper, of re-narrating a belt. Reading is *performance* — the same belt read by a different perspective is a different telling. Meaning is not separable from telling. |
| **Two-Eyed Seeing (Etuaptmumk)** | Marshall's principle: weave Indigenous and Western knowledges without subordinating either. The frame for holding NCP and wampum together. |

## Field decomposition (MECE)

1. **Material rhetoric & nonlinear hypertext** — how a belt *means* (nodes/links, layered material,
   spatial access). Boundary: form and reading mechanics, not governance.
2. **Treaty / diplomatic protocol & relational governance** — what belts *do* (record living
   agreements, encode maintenance obligations). Boundary: the agreement layer, not the bead semiotics.
3. **Perspectival narratology & prompt-layering** — *who reads* and how perspective generates text.
   Boundary: the reading-position system, not data sovereignty.
4. **Indigenous data sovereignty & cultural protocol** — *under what authority* this may be modeled at
   all. Boundary: governance/consent, not narrative form.

These four are mutually exclusive (form / function / voice / authority) and collectively cover the
engine's full surface: `notation` (1), `CommitmentLog` (2), `RelationalPerspective` (3), custodianship
constraints across all (4).

## Provenance & source-quality rules

- **Primary sources** preferred: the engine's own code (`WampumModels.kt`, `metadata.json`), the NCP
  paper (arXiv 2503.04844), Haudenosaunee Confederacy / Onondaga Nation / Ganondagan official pages.
- **Scholarly** anchors: Haas (2007) for hypertext theory; Archibald (2008) storywork (via crosswalk);
  CARE Principles (CODATA 2020) + OCAP (FNIGC) for governance.
- **Practitioner** anchors: wampum.codes / Winger-Bearskin (MIT CoCreation Studio) for Indigenous tech
  ethics.
- Belt meanings are **cited, not authored**. We never assert a belt's "true" reading; we reproduce
  public/community-stated meanings and mark them as such.
- Every load-bearing claim carries a `source-ledger.yaml` entry with `verified: true|false`.

## Repo placement & crosswalk

- This packet lives at `foundations/wampum-narrative-engine/` in `Miadi-18` — where the NCP/story-studio
  work is consumed.
- **Crosswalk to holistic-NCP foundations** (`/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/foundations/`):
  - `oral-tradition-storywork` → grounds our perspective/reading-as-performance claims (Archibald).
  - `decolonization-protocol-extensions` → names the four NCP/Dramatica exclusions this engine answers.
  - `linguistic-relativity-indigenous-epistemology` → grounds meaning-inseparable-from-telling.
  This packet is the **engine/engineering** sibling to those three **theory** packets. Do not duplicate
  their content; reference it.
- **Specs produced:** `rispecs/wampum-narrative-engine/` (master, prompt-layering, schema-bridge, STATUS).
- **Mighty Eagle registry / QMD:** index this packet under tags `wampum`, `ncp`, `narrative`,
  `indigenous-data-sovereignty`, `prompt-layering`. Federate the crosswalk so a query in either repo
  surfaces both sides.

## Related artifacts in this repo

- `packages/ncp-story-studio/AGENTS.md` (names the foundation)
- `NCP_STUDIO_VISION.md` (Four Directions scene model, ceremonial framing)
- `rispecs/coaia-narrative-integration.spec.md`, `rispecs/Storytelling_Lattice.spec.md`,
  `rispecs/editor-operator-surface/`, `rispecs/narrative-clustering-314/` (touch points — see master spec)
</content>
