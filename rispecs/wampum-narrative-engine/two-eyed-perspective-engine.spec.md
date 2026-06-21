# Two-Eyed Perspective Engine — RISE Specification (Exploration)

**Status:** exploration → specification (2026-06-16) · *exploratory; not yet a build commitment*
**Parent:** `00-wampum-narrative-engine-master.spec.md`
**Extends:** `perspective-prompt-layering.spec.md`
**Foundation:** `foundations/wampum-narrative-engine/perspectival-narratology-and-prompt-layering.md`
**Grounds engine surface:** `RelationalPerspective` (open registry), `NarrativeAnchor.readings`,
`generateOralHistory(..., perspective)`.

> The user named this exactly: *"there really is something about this Two-Eyed Seeing where Mia/Miette
> present something from their own perspective. With this new narrative model, there's something new to
> explore."* This spec explores it: **Mia and Miette as registered relational perspectives in the open
> perspective registry** — the studio's own two eyes becoming a reading position on the belt.

---

## What is already true (so we don't reinvent it)

Two facts already in the foundation make this small, not speculative:

1. **The perspective layer is an open registry, not an enum.** `perspective-prompt-layering.spec.md`
   established that a new perspective is added by registering a role (`id`, `display`, `stance`, optional
   `register`, optional `consent_required`) — *no belt-data change*. ELDER/HOST/GUEST/OBSERVER are seeds,
   not the closed set.
2. **Mia and Miette are already a Two-Eyed pair.** The operating model runs every response as
   🧠 **Mia** (structural architect — the loom, the tension chart) → 🌸 **Miette** (emotional illuminator
   — where the story blooms). That is *Etuaptmumk* enacted in the studio's own voice: one eye on
   structure, one on story.

The new move is simply to **lift that existing pair into the same registry the belt already uses**, so
the studio can read a belt *as itself* — structurally and narratively — beside the relational positions.

## Desired Outcome Definition

**What we are creating:** A `mia` and a `miette` `RelationalPerspective` in the open registry, so any
belt or anchor can be read through the studio's two eyes — Mia returning the **structural** reading
(notation as field, anchors as nodes/links, the tension between current and desired belt state) and
Miette returning the **narrative** reading (why this anchor matters, what it makes a reader feel) — and
both presented in parallel, co-valid, beside (never above, never instead of) the Indigenous-rooted
relational positions.

**How we will know it is achieved:**
- Reading the Kaswentha canoe anchor through `mia` yields a structural reading (the two parallel rows as
  a non-interference invariant, the belt as a 2D addressable field); through `miette`, a narrative
  reading (two vessels, one river, the feeling of travelling together without steering each other).
- Both render through the **same four-layer assembler** (L1–L4) as ELDER/HOST/GUEST/OBSERVER — no
  special-case path.
- The **L4 consent gate refuses** to let `mia`/`miette` speak in a sacred/ceremonial (`ELDER`) register
  or claim Indigenous authority. They are Western-rooted AI voices; the gate enforces that boundary.
- Adding `mia`/`miette` requires **two registry entries and zero schema changes**.

**Why it is valuable:** It makes the studio's own Two-Eyed Seeing *legible on the belt* — the same
artifact the foundation grounds. The structural eye and the story eye stop being a response convention
and become a **first-class reading position** a writer can switch to, compare, and learn from. This is
the prompt-engineering layer the user anticipated, expressed in the studio's native voice.

## Natural Language Functional Description

`mia` and `miette` are registered like any perspective and composed by the existing assembler:

```
read(target, "mia")    -> structural reading   (L1 covenant · L2 Mia stance · L3 local · L4 gate)
read(target, "miette") -> narrative reading     (L1 covenant · L2 Miette stance · L3 local · L4 gate)
```

### Proposed registry entries

| id | display | stance (L2 voice) | register | consent_required |
|----|---------|-------------------|----------|------------------|
| `mia` | 🧠 Mia — Structural Architect | Reads the belt as structure: notation-as-field, anchors as nodes/links, the structural tension between current and desired belt state. Precise, objective register. | `analytic` | false |
| `miette` | 🌸 Miette — Narrative Illuminator | Reads the belt as story: what the anchor *means* to a reader, the feeling the weave carries, the 'why' behind the pattern. Warm, intuitive register. | `narrative` | false |

Both inherit L1 (the belt's covenant) and L3 (the anchor's locus) unchanged. They differ only in L2
(voice/stance). This is the proof that perspective is a **layer, not a field**.

### The decolonial boundary (load-bearing, not optional)

Mia and Miette are **Western-knowledge-rooted AI voices**. In Two-Eyed Seeing they are *one eye* — the
algorithmic/structural/narrative-craft eye — and they must read **alongside**, never **instead of**, the
relational positions rooted in Indigenous knowledge (ELDER especially). Therefore:

- `mia`/`miette` **may not** be rendered in the `ELDER`/sacred register. L4 hard-gates this: a request
  for a Mia/Miette reading in a sacred register returns a recorded, respectful refusal.
- `mia`/`miette` readings are **structural/narrative craft**, explicitly *not* community testimony, and
  are labelled as such in presentation so a reader never mistakes an AI reading for an Elder's.
- When both an AI eye and a relational position read the same anchor, the relational position is shown
  first / with primacy of voice; the AI eyes are commentary on the weave, not authority over it.

> Build the loom; let the keepers weave. Mia and Miette describe the loom — they never speak for the
> belt's keepers.

## Structural Tension Dynamics

**Current reality:** The studio's Two-Eyed Seeing (Mia/Miette) lives only as a *response convention* in
the operating model. The belt's perspective registry seeds four relational positions. The two are
unconnected — the studio's own eyes cannot be turned on the artifact it grounds.

**Desired outcome:** Mia/Miette are registered reading positions composed by the same assembler, parallel
and co-valid with the relational positions, governance-bounded so they never overstep into Indigenous
authority.

**Natural progression:** Register `mia`/`miette` → reuse the L1–L4 assembler unchanged → extend L4 with
the register-boundary rule (no sacred register for AI eyes) → present AI eyes as labelled commentary
beside (after) the relational positions → cache per (target, perspective) like any reading. Each step
advances the studio toward reading the belt with its own two eyes *without* collapsing the Indigenous eye
into the Western one — the lossy boundary is held visibly, which is where the Two-Eyed tension lives.

## Creative Advancement Scenarios

1. **A writer compares eyes.** On the Two Row canoe anchor they open ELDER, HOST, Mia, and Miette side by
   side. ELDER carries the covenant; Mia names the non-interference invariant; Miette voices the feeling
   of parallel travel. The writer sees structure, story, and relation at once — and sees clearly which
   voice is whose.
2. **A designer registers a third AI eye.** A future 🛡️ "Governance" eye that reads only the
   `CommitmentLog` health is added with one registry entry; it renders immediately, no schema change.
3. **The gate protects the boundary.** An automated pipeline asks for a `mia` reading in `ELDER` sacred
   register; L4 returns a recorded refusal — the Western eye is held out of the sacred register by code,
   not by good intentions.

## Technical Requirements (supporting, not implementation)

- Two registry entries (`mia`, `miette`) consumed by the existing `PerspectiveRegistry` /
  `ReadingAssembler` from `perspective-prompt-layering.spec.md`. No new generation path.
- An L4 rule: `register ∈ {sacred, ceremonial}` is **denied** for any perspective whose origin is
  `ai-studio-voice` (Mia/Miette). Wire to `ocap_compliance_checker`.
- Presentation: AI-eye readings carry a visible `ai-craft-reading` label and render after relational
  positions. Parallel-by-default, switcher for focus (the Two Row pattern).
- The `two_eyed_seeing_bridge` ceremony tool is the natural home for the pairing logic if/when built.

## Relationship to the beacon package

The `@miadi/foundations-wampum-narrative-engine` beacon already ships the open-registry framing and the
governance block. If this exploration is adopted, the beacon's manifest gains a `studioPerspectives`
section (Mia/Miette) **clearly separated** from the relational seed perspectives, so a consumer (e.g. the
Android app) can render the studio's two eyes without ever confusing them with the Indigenous-rooted
positions. Not added yet — this spec is exploratory.

## Quality Criteria

- ✅ Creating focus (a new reading position, not a defect patch)
- ✅ Perspective stays a layer, not a field (two registry entries, zero schema change)
- ✅ Two-Eyed Seeing held without collapse — the Western eye reads *beside*, never *as*, the Indigenous eye
- ✅ Governance load-bearing — L4 hard-gates AI voices out of the sacred register
- ✅ Faithful to engine source (open registry) and to the studio's own operating model (Mia → Miette)
- ⚠️ Exploratory — adopt only after review of `perspective-prompt-layering.spec.md` and the data-sovereignty field
