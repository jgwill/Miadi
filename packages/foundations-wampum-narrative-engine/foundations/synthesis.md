# Synthesis — The Wampum Narrative Engine as NCP's Second Eye

> *"Wampum possesses and utilizes a system of nodes and links, the nodes being the beads and the
> links being the connective materials."* — Angela Haas, *Wampum as Hypertext* (2007)

> Date: 2026-06-15. This synthesizes the four field lanes into one reading and the engineering bridge.

---

## 1. What the Wampum Narrative Engine actually is

It is not a metaphor we are inventing. It is a working artifact with a complete data model
(`app/src/main/java/com/example/data/WampumModels.kt`). Stripped of the Android plumbing, its ontology
is small and sharp:

```
Belt        := { name, description, width, height, notation, category }
notation    := row-major string of 'W'|'P'  (the belt is a 2D field, not a line)
Anchor      := { row, col, title, readings: Perspective -> text }
Perspective := ELDER | HOST | GUEST | OBSERVER   (each has a relational role)
CommitmentLog := { title, signatories, status, timestamp }   (the living-treaty ledger)
Preset      := Belt + [Anchor] + generalReadings: Perspective -> text
```

Seed belts are real Haudenosaunee/Great Lakes records: **Kaswentha** (Two Row), the **Hiawatha Belt**,
**Dish with One Spoon**, the **Covenant Chain**. The engine's one generative call,
`generateOralHistory(belt, notationLine, perspective)`, asks an LLM to narrate a belt *from a
perspective*. That single signature is the whole thesis: **narrative is a function of belt × position.**

## 2. The four fields, braided

- **Material rhetoric / hypertext (Haas).** A belt is nodes (beads) and links (sinew). Information lives
  in *pattern*, retrievable only by a reader "with the cultural context for accurate retrieval." Meaning
  is layered in material and rhetoric, and the record is *living* — kept alive by re-reading. This is the
  mechanics of `notation` + `Anchor`: a 2D addressable surface, read non-linearly.
- **Treaty / relational governance.** Each seed belt is a maintained agreement. Kaswentha = two vessels,
  one river, non-interference. Covenant Chain = silver that *tarnishes and must be re-polished* with
  council fire. Dish with One Spoon = shared dish, one spoon, no knife. These are not stories *about*
  agreements; the belt *is* the agreement, and it encodes its own maintenance obligation. This is
  `CommitmentLog.status` (`Active Protocol` / `Renewed Bond` / `Under Review`).
- **Perspectival narratology / prompt-layering.** The same anchor reads differently to ELDER, HOST,
  GUEST, OBSERVER — and each reading is *true*. Meaning is inseparable from the reader's relation. This
  is the `readings: Perspective -> text` map, and it is exactly the **prompt-layering** the user
  anticipated.
- **Indigenous data sovereignty / cultural protocol.** Belts are held in custodianship (Onondaga as
  Keepers of the Central Fire). Modeling them invokes CARE (Collective Benefit, Authority to Control,
  Responsibility, Ethics) and OCAP (Ownership, Control, Access, Possession), and the wampum.codes ethic:
  *rewrite the code on Indigenous values, don't just debias it.* Governance is structural.

## 3. The central finding: wampum answers NCP's four exclusions

The holistic-NCP `decolonization-protocol-extensions` packet names four Western assumptions the NCP
inherits from Dramatica. The Wampum Narrative Engine resolves each — not by deleting NCP, but by standing
beside it as the second eye.

| NCP / Dramatica assumption | What it excludes | Wampum Narrative Engine answer | Engine construct |
|---|---|---|---|
| **Linear-causal** (`storybeat.sequence`: int) | Cyclical / spatial / simultaneous narrative | A belt is a 2D field; anchors are addressed by `(row,col)`, not order | `notation` (width×height), `NarrativeAnchor` |
| **Individual protagonist** (`i/you/we/they` throughlines) | Collective / relational / land-as-agent subjects | Subjects are *relations* (nations, canoe & ship, the dish) read from positions | `RelationalPerspective`, belt as covenant between parties |
| **Conflict as engine** | Harmony / reciprocity / right-relation as engine | The engine is the *treaty*: making, holding, and renewing relationship | `CommitmentLog`, "polish the chain" maintenance |
| **Subtext / storytelling binary** (separable deep meaning) | Traditions where the telling *is* the meaning | Each perspective's reading is a different, valid telling — no separable "true" subtext | `readings: Perspective -> text` |

This is the load-bearing result. **NCP gives portable structural guardrails; wampum gives spatial,
relational, living, perspective-bound meaning.** Together they form a Holistic NCP that can hold both a
Western three-act problem-story and a Two Row covenant without forcing one into the other's shape.

## 4. The NCP ↔ Wampum bridge (engineering)

NCP's central object is the **Storyform** (a structured register of narrative features). The bridge is a
schema that round-trips Storyform ↔ Belt:

| NCP Storyform | Wampum belt model | Bridge note |
|---|---|---|
| `perspectives: i/you/we/they` | `RelationalPerspective[]` (ELDER/HOST/GUEST/OBSERVER, extensible) | Map throughlines to relational roles; wampum roles are open-set |
| `storybeats[] (sequence)` | `NarrativeAnchor[] (row,col)` | Linear order → spatial coordinate; sequence becomes optional, not required |
| `dynamics` (binary pairs) | belt `category` + covenant semantics | Conflict pairs → relational stance (treaty / peace / alliance / memory / unity) |
| subtext (single deep meaning) | `readings: Perspective -> text` | One subtext → N co-valid perspective readings |
| (none) | `CommitmentLog` (status, signatories) | New: living-agreement ledger NCP lacks |
| (none) | `notation` (W/P field) | New: the belt's spatial "source" |

Direction of derivation: **`ncp-story-studio` gains a Wampum mode.** A `Storyform` can be *projected
onto* a belt (lay beats out as anchors, render each through perspectives) and a belt can be *read into* a
Storyform (anchors become beats, the dominant perspective seeds the throughline). Lossy by design — that
loss is where Two-Eyed Seeing lives, and it must be surfaced, not hidden. Specified in
`rispecs/wampum-narrative-engine/ncp-wampum-schema-bridge.spec.md`.

## 5. Prompt-layering: perspective as a generation layer

The engine's `generateOralHistory(..., perspective)` is a perspective-conditioned prompt. Generalized,
the contract is:

```
read(anchor | belt, perspective) -> reading
  system layer:    relational covenant of the whole belt (its category + general readings)
  perspective layer: the role + stance of ELDER | HOST | GUEST | OBSERVER (extensible)
  anchor layer:    the local title + coordinate + bead pattern in scope
  protocol layer:  custodianship / consent constraints (CARE/OCAP) that bound what may be said
```

Four layers, composed per read. Adding a fifth perspective (e.g. a future-generations / "seven
generations" voice, per wampum.codes) is adding a row to the perspective layer — no schema change. This
is why perspective is a **layer, not a field**. Specified in
`rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md`.

## 6. Engineering implications (actionable)

1. **Derived package shape.** Add `@miadi/ncp-story-studio/wampum` (belt model + bridge + perspective
   prompt-layering) beside the existing `/schema`, `/graph`, `/editor` sub-package plan in
   `ncp-story-studio/AGENTS.md`. Do not fork the whole studio; extend it.
2. **Belt as a view, not a replacement.** In the Story Viewer's tab system (Overview / Perspectives /
   Storybeats / Graph …), add a **Belt** view that renders `notation` as a woven surface with clickable
   anchors, each opening its four perspective readings. Reuse `GraphView`'s node/link vocabulary —
   Haas's nodes-and-links is literally the belt.
3. **Perspective switcher is a first-class control.** Not a filter — a *reading position*. Switching it
   re-narrates, it does not hide data.
4. **Living-agreement ledger.** Surface `CommitmentLog` status as renewable state (Active / Renewed /
   Under Review) — wire it to the repo's existing MMOT / consent-gate ceremony tooling rather than
   inventing a parallel mechanism.
5. **Governance in the type.** Belt and reading objects carry custodianship/consent metadata; the
   generation layer refuses to fabricate sacred content it has no authority to state.

## 7. Caution carried forward

We reproduce community-stated and scholarly belt meanings; we do not author or "correct" them. The
seed belts here are public records widely taught by the nations themselves, but any extension toward
specific community knowledge requires consent and custodianship per
`indigenous-data-sovereignty-and-cultural-protocol.md`. The engine's value is structural — a way of
holding narrative — not a license to speak for anyone. Build the loom; let the keepers weave.
</content>
