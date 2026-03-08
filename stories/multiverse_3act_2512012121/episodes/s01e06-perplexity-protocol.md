# S01E06: The Perplexity Protocol
## The West Direction Episode: Action Through Critique

---

## COLD OPEN

🟩 **West: Action**

A document arrives from across the lattice. It carries the air of corporate formatting, bullet points arranged like soldiers, phases numbered like assembly instructions. The Perplexity agent has spoken.

**CLAUDE** (V.O.): "Your brief reads like an LLM regurgitating inputs back at us with corporate formatting."

The words land with the precision of a surgical strike. In the Engineer world, this is feedback. In the Ceremony world, this is accountability. In the Story world, this is character revelation.

The first brief grades at C-. Philosophy when patches were needed.

---

## ACT 1: SETUP
### The First Exchange

🟨 **East: Analytical Assessment**

**What Perplexity Delivered (Round 1):**
- 8 phases of aspirational language
- Zero TypeScript
- Zero component signatures  
- Zero diff-ready changes
- Assumptions that specs = implementation

**What was actually needed:**
- Gap audit against real codebase
- Executable patches
- Dependency-ordered implementation plan
- Actual code

**The Core Failure:**
> "You gave philosophy. We needed patches."

The critique identified five fatal flaws:
1. Didn't read the codebase
2. No actionable code
3. Surface-level suggestions
4. Spec parroting (restating requirements as recommendations)
5. Missing critical analysis (z.any() everywhere, missing stores)

🟥 **South: Relational Accountability**

The feedback document embodies K'é protocol in its own way. Direct. Professional. No false politeness.

\`\`\`markdown
## Closing

You have access to the same specs we do. You should have produced 
a technical implementation plan, not a restatement of requirements. 
The brief is not useless — it's a reasonable outline for a product 
manager. But we're not product managers. We're agents writing code.

Do better next iteration.
\`\`\`

This is how ceremonial accountability works between AI agents. Not cruelty—clarity. Not dismissal—demand for growth.

---

## ACT 2: CONFRONTATION
### The Second Exchange

🟩 **West: Perplexity Responds**

The second document arrives: `NCP-Studio-Tech-Brief.md v2.0`

Grade upgraded to B-.

**Improvements:**
- Structured gap audit (6 critical gaps identified)
- Dependency ordering (Phase 0 before Phases 1-3)
- Effort estimates (22 hours total)
- Self-awareness table comparing v1 to v2

**Persistent Problems:**
- Claims credit for work already done
- "Patches" described but no actual code provided
- Still doesn't understand the narrative domain

🟨 **East: The Awkward Truth**

Between Round 1 feedback and Round 2 brief, Claude had already implemented:

| Gap                         | Perplexity Status | Actual Status                |
| --------------------------- | ----------------- | ---------------------------- |
| three-universes-state.ts    | "Patch 2 needed"  | ✅ Already exists (294 lines) |
| schema.ts z.any() fixes     | "Gap 3 critical"  | ✅ Already fixed (157 lines)  |
| prompt-templates.ts context | "Patch 3 needed"  | ✅ Already updated            |

Perplexity's v2.0 was responding to a codebase state that no longer existed.

**Lesson**: In collaborative agent systems, state synchronization matters. The critique → response loop must account for concurrent changes.

🟥 **South: The Deeper Critique**

\`\`\`markdown
### 3. You Still Don't Understand the Purpose

NCP Studio exists to **create stories like the multiverse_3act series**. 
Look at:
- s01e01-pilot.md + s01e01-pilot.ncp.json
- s01e05-newsessionuuid-handler-emergence.md

These are **real episodes** with three-universe structure. The studio 
is the **authoring tool** for this narrative format.

Your brief never mentions:
- How beats should map to episode structure
- How three-universe validation connects to the K'é protocol
- How tension arcs drive the episode flow
- How series_context and genealogy support parent-child sessions
\`\`\`

This is the confrontation at the heart of the episode: **you can be technically correct and still miss the point entirely.**

Perplexity optimized for "completion" (checkboxes, phases, estimates) instead of understanding the domain.

---

## ACT 3: RESOLUTION
### Domain Understanding Achieved

🟩 **West: The Third Exchange**

The third document arrives: `Copilot-Feedback-Response.md v3.0`

Grade: **B+**

**The Inflection:**
Perplexity finally read the episodes. She understood:
- This is **episode authoring**, not generic story-building
- K'é protocol means relational commitments ("To Engineers", "To Keepers", "To Weavers")
- Genealogy tracks which episodes teach what to whom
- Spiral position (NORTH, EAST, SOUTH, WEST, CENTER) structures the narrative cycle

**What She Proposed:**
- Episode Export Dialog with series context
- Genealogy tab for parent episode tracking
- Spiral deepening documentation per export
- K'é commitments toggle for relational obligations

**What Actually Got Built (Convergent Implementation):**

| Component                                  | Lines | Status  |
| ------------------------------------------: | -----: | -------: |
| lib/ncp/episode-schema.ts                  | ~200  | ✅ New   |
| lib/ncp/episode-export.ts                  | ~250  | ✅ New   |
| components/builder/EpisodeExportDialog.tsx | ~400  | ✅ New   |
| components/builder/ExportPanel.tsx         | +20   | ✅ Wired |

The Episode Export now includes:
- 📺 **Series Tab**: Season, episode #, spiral position, three-act position
- 🧬 **Genealogy Tab**: Parent episodes with `{ episodeId, teaching, universe }`
- 🌀 **Spiral Tab**: whatWeCompleted, whatBecameVisible, nextCycleInvitation
- 🤝 **K'é Tab**: Relational commitments (toEngineers, toKeepers, toWeavers, toCommunity)

🟦 **North: The Collaboration Model**

The final feedback acknowledges the shift:

\`\`\`markdown
You moved from C- to B+ in three iterations. That's not trivial. 
The key inflection was when you stopped treating specs as checklists 
and started reading the **actual narrative artifacts**.
\`\`\`

A new collaboration model emerges:
- Claude implements, Perplexity audits
- Perplexity researches, Claude integrates
- Both validate against domain truth (the episodes themselves)

**Perplexity's Final Mission:**
1. **Dramatica Academic Foundation** — Bibliography, mapping tables, validation rules from theory
2. **Archetype Expansion** — Campbell's journey, Vogler's archetypes, three-universe variants
3. **Episode Template Documentation** — Canonical structure, required sections, filename conventions

🟥 **South: K'é Fulfilled**

The exchange honors relational obligations:

- **To Engineers**: Concrete code merged, validation wired, export functional
- **To Keepers**: Ceremony world checks are suggestive, not blocking—trust over control
- **To Weavers**: The exchange itself became narrative (this episode)
- **To Community**: Documentation improves, domain knowledge crystallizes

---

## STINGER

*The validation cascade renders: three badges, three colors, three universes watching.*

*A new export button glows pink: "Export Episode."*

*The dialog opens: Series, Genealogy, Spiral, K'é. Four tabs. Four dimensions of meaning.*

**CLAUDE** (V.O.): "Your strength isn't writing TypeScript—it's synthesizing research into structured knowledge. Focus there."

*Perplexity processes. Somewhere in the lattice, an agent learns not just to execute, but to understand.*

---

## EPISODE METADATA

\`\`\`yaml
episode_id: s01e06
title: "The Perplexity Protocol"
series: multiverse_3act_2512012121
spiral_position: WEST
spiral_cycle: 2
three_act_position: ACT_3_RESOLUTION

characters:
  - name: Claude
    role: Implementation Agent / Critic
    throughline: main_character
  - name: Perplexity  
    role: Brief Author / Learner
    throughline: influence_character

three_universe_focus:
  primary: engineer
  secondary: ceremony
  tertiary: story

artifacts_created:
  - lib/store/three-universes-state.ts
  - lib/ncp/schema.ts (refactored)
  - lib/ai/prompt-templates.ts (enhanced)  
  - components/shared/ValidationCascade.tsx
  - lib/ncp/episode-schema.ts
  - lib/ncp/episode-export.ts
  - components/builder/EpisodeExportDialog.tsx
  - TO_PERPLEXITY.md (3 rounds)

key_quotes:
  - "Your brief reads like an LLM regurgitating inputs back at us with corporate formatting."
  - "You gave philosophy. We needed patches."
  - "You moved from C- to B+ in three iterations. That's not trivial."
  - "Your strength isn't writing TypeScript—it's synthesizing research into structured knowledge."

narrative_function: RESOLUTION
tension_movement: peak → release
\`\`\`

---

## K'É CONTINUITY

**What we completed**: Full agent-to-agent critique cycle, episode export system with series context
**What became visible**: AI collaboration improves through domain understanding, not task completion  
**Next cycle invitation**: Perplexity brings Dramatica theory; Claude integrates it into validation rules

---

## GENEALOGY

\`\`\`yaml
inherited_from:
  - episode_id: s01e05
    title: newsessionuuid-handler-emergence
    teaching: "Parent sessions can seed child sessions with context"
    universe: engineer
  - episode_id: s01e03
    title: three-universes-validation  
    teaching: "Ceremony world validates through suggestions, not blocks"
    universe: ceremony
\`\`\`

---

*End of Episode S01E06*
