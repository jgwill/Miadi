# Prompt Decomposition

> Engine: **codex** (gpt-5.5)

## Four Directions

### 🌅 EAST — Vision

- Clarify the desired role of Mino-Bimaadizi-Daa inside Miadi as a Runtime/Memory capability rather than an engine owner. [96%]
- Understand the integration goal: transform the proposal intent into concrete actions and relate it to the two tracking issues. [94%]
- Keep the proposal positioned as an orientation sketch until a future implementation specification is promoted. [92%]

### 🔥 SOUTH — Analysis

- Analyze related Miadi and Mino RISPECs to understand existing contracts, boundaries, and touchpoints. [90%]
- Investigate open questions around QMD, Redis spiral memory, MCP/API/CLI surfaces, Gist ownership, MINO.md compatibility, and shared metadata contracts. [87%]
- Compare current reality against desired runtime continuity outcomes. [89%]

### 🌊 WEST — Validation

- Validate that the proposed boundary remains clear: runtime executes, Mino remembers, engine decides. [95%]
- Review acceptance criteria for non-blocking session close, context retrieval, relation metadata, and Miadi layer decoupling. [90%]
- Ensure issue links and future work items accurately reflect the proposal without over-promoting it into implementation status. [88%]

### ❄️ NORTH — Action

- Produce an ordered action stack for turning the Mino integration proposal into follow-up planning and implementation work. [93%]
- Prepare issue relationship updates for jgwill/Miadi#302 and the Mino repository issue #33 after planning is complete. [90%]
- Define the next implementation-spec candidates for session close harvest, resume context injection, PDE consume export, and MINO.md queue intake. [91%]

## Original Prompt

> <README># Integrating Mino-Bimaadizi-Daa
> 
> Proposal space for understanding where Mino-Bimaadizi-Daa belongs in the Miadi layer map.
> 
> Current recommendation:
> 
> - primary layer: `Runtime/Memory`;
> - secondary relations: `Runtime`, `Runtime/Agent`, `PDE/Orchestration`, `Data/Persistence`;
> - engine relation: input/evidence only, not execution ownership.
> 
> Read first:
> 
> - `00-runtime-memory-integration-proposal.rispec.md`
> 
> This folder is intentionally proposal-only. It is not a promoted implementation contract.</README><SPEC># Mino-Bimaadizi-Daa Integration With Miadi
> 
> **Document ID**: integrating-mino-bimaadizi-daa-runtime-memory-proposal-v0.1
> **Status**: Proposal / orientation sketch
> **Date**: 2026-05-08
> **Scope**: Miadi layer placement and future integration path for `jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201`
> **Tracking Issue**: https://github.com/jgwill/Miadi/issues/302
> 
> This is not a promoted implementation specification. It is a relational RISPEC meant to help future agents decide where Mino belongs in Miadi before they write runtime code.
> 
> ## Core Creative Intent
> 
> Mino-Bimaadizi-Daa gives Miadi a way to turn raw session exports, Gist URLs, and generated perspectives into durable, queryable memory. Its strongest Miadi role is not to be the agent engine itself. Its role is to preserve what happened, generate perspectives about why it mattered, and make that memory available to future runtime decisions.
> 
> ## Probable Layer Placement
> 
> | Miadi Layer | Fit | Reason |
> |---|---|---|
> | `Runtime/Memory` | Primary | Mino transforms session artifacts into durable session memory, perspectives, relations, metadata, and retrieval surfaces. |
> | `Runtime` | Secondary | Miadi-Agent can call Mino during session close, handoff, or resume to preserve and retrieve continuity. |
> | `PDE/Orchestration` | Secondary | Existing `pde/consume` already treats `mino_gist_url` as a non-blocking export of consumed PDE trees. |
> | `Runtime/Agent` | Adjacent | Agents use Mino outputs as context, but Mino should not own delegation, execution, or tool routing. |
> | `Engine` | Input, not owner | Mino perspectives can inform engine decisions, but the engine should remain responsible for planning/execution behavior. |
> | `Data/Persistence` | Supporting | The Gist archive, metadata, relations, and local `.mino/sessions` registry are persistence concerns behind the memory role. |
> 
> ## Current Reality
> 
> - Mino already has RISPECS for Gist import, session export, perspective generation, metadata, Gist relations, COAIA/STC links, and `MINO.md` queue processing.
> - Miadi already has a `pde/consume` RISPEC that returns three perspectives and optionally exports a Mino Gist URL without blocking the PDE consume result.
> - Miadi already has a `miadi-code/miadi-agent` runtime sketch that wants durable session continuity inside a stable runtime boundary.
> - `/usr/local/src/mightyeagle/MINO.md` contains processed Gist examples with Mino IDs and generated perspectives tied to A2A and PDE webhook work.
> - The Mighty Eagle and IronSilk runtime branches are moving toward a Hermes/Navigator-style context layer, session store, and operator runtime.
> - Manual `MINO.md` processing is recognized as useful but not scalable.
> 
> ## Desired Outcome
> 
> Miadi can treat Mino as the session-memory/perspective service for runtime continuity:
> 
> - session exports become registered memory records;
> - generated perspectives become searchable context for future sessions;
> - relations between sessions, PDE trees, STCs, issues, repos, and branches become explicit;
> - Miadi-Agent can ask "what happened before in this thread?" and receive structured Mino context;
> - Mino remains a bounded memory service rather than becoming the runtime engine.
> 
> ## Proposed Boundary
> 
> ```text
> Miadi-Agent / Runtime Hermes Boundary
>   -> session starts, resumes, delegates, and closes
>   -> emits session artifact, PDE tree, Gist URL, STC chart reference, issue reference
> 
> Mino-Bimaadizi-Daa Runtime/Memory Boundary
>   -> imports or creates session Gist
>   -> generates Mia/Miette/Tushell/Council perspectives
>   -> records metadata and typed relations
>   -> exposes retrieval for future runtime context injection
> 
> Miadi Engine / Orchestration
>   -> consumes Mino memory as evidence
>   -> decides next action through PDE/STC/A2A/runtime contracts
> ```
> 
> ## Relationship To Existing Specs
> 
> | Existing Spec | Relationship |
> |---|---|
> | `/src/Miadi/rispecs/pde/pde-consume-route.rispec.md` | Mino export is already modeled as non-blocking `mino_gist_url`; this proposal expands that into memory retrieval and relation capture. |
> | `/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md` | Miadi-Agent needs continuity; Mino can supply session-memory context without owning the runtime. |
> | `/src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md` | A2A can hand off session lineage; Mino can preserve and later retrieve lineage evidence. |
> | `/src/Miadi/rispecs/Memory_Spiral_Architecture.spec.md` | Mino records are a candidate external memory source to index into spiral memory keys. |
> | `/src/Miadi/rispecs/github-hooks/MIGRATION.md` | North/Wisdom Keeper gaps align with Mino perspective generation after session or milestone closure. |
> | `rispecs/mino-md-processing-queue.rispec.md` in Mino | Existing queue convention can become an intake adapter for Miadi-side session artifacts. |
> | `rispecs/gist-relations.rispec.md` in Mino | Typed session relations give Miadi a navigable memory graph. |
> | `rispecs/coaia-integration.rispec.md` in Mino | STC/chart/action metadata can connect sessions to creative-structure advancement. |
> 
> ## Runtime Touchpoints To Explore
> 
> ### 1. Session Close Memory Harvest
> 
> When a Miadi-Agent or Hermes session closes, the runtime may emit:
> 
> - session ID;
> - repo/workspace path;
> - issue/PR references;
> - PDE tree root;
> - STC chart/action references;
> - exported markdown or Gist URL;
> - operator notes.
> 
> Mino imports the artifact, generates perspectives, records metadata, and returns a `mino_id`.
> 
> ### 2. Session Resume Context Injection
> 
> When a new session starts with an issue, repo, PDE root, STC chart, or previous Gist relation, Miadi-Agent may ask Mino for:
> 
> - linked prior sessions;
> - generated perspectives;
> - last unresolved tensions;
> - related STC/chart actions;
> - prior working directories and runtime hints.
> 
> The runtime uses that as context, not as command authority.
> 
> ### 3. PDE Consume Export
> 
> The existing `pde/consume` `mino_gist_url` path can grow into:
> 
> - export consumed PDE tree to Mino;
> - attach three perspectives from the consume route;
> - relate the Mino record to root PDE ID and session ID;
> - optionally link to GitHub issue/milestone closure.
> 
> ### 4. `MINO.md` Queue Intake
> 
> The existing manual queue pattern can become a transitional adapter:
> 
> - agent reads pending `MINO.md` entries;
> - creates/imports Mino record;
> - generates perspectives;
> - writes processed state with `mino_id`;
> - posts relation metadata back to Miadi memory.
> 
> ## Self-Learning Interpretation
> 
> Mino can support Miadi self-learning by converting session traces into reusable memory objects:
> 
> 1. **Episodic memory**: what happened in a specific session.
> 2. **Semantic memory**: generated perspectives and summaries that explain meaning.
> 3. **Entity/relation memory**: typed links among sessions, issues, STCs, PDE trees, repos, and branches.
> 4. **Procedural memory**: repeated patterns found across sessions, such as successful handoff or closure protocols.
> 5. **Review memory**: unresolved tensions and wisdom-keeper observations from North-facing closure.
> 
> This should remain evidence for future agents. It should not automatically rewrite runtime behavior without a separate governance step.
> 
> ## Initial Acceptance Criteria For A Future Implementation Spec
> 
> - Mino has a documented API or MCP surface for creating/importing session records and retrieving related memory.
> - Miadi-Agent can call Mino during session close without making closure fail if Mino is unavailable.
> - Miadi-Agent can request Mino context during session start/resume by issue, repo, session ID, PDE root, STC chart, or Gist relation.
> - Mino records can link to Miadi layer metadata without hard-coding Miadi internals into the Mino app.
> - The integration preserves a clear boundary: runtime executes, Mino remembers, engine decides.
> 
> ## Open Questions
> 
> - Should Mino memory be indexed directly into QMD, Miadi Redis spiral memory, or both?
> - Should Mino be a service called by Miadi-Agent, an MCP server, or a thin local CLI invoked by hooks?
> - Which identity should own Gist publication for Miadi runtime artifacts?
> - Should `MINO.md` remain a human-editable queue, or become only a compatibility layer after runtime hooks exist?
> - What is the minimum metadata contract shared across Mino, PDE, STC, A2A, and Hermes Navigator?
> 
> ## Recommendation
> 
> Place Mino in Miadi as a proposed `Runtime/Memory` capability with explicit relations to `Runtime`, `Runtime/Agent`, `PDE/Orchestration`, and `Data/Persistence`. Keep the `Engine` relationship read-only at first: Mino supplies memory and perspectives; Miadi's runtime/engine layer decides what to do next.</SPEC>
> 
> These above XML tag comes from ./rispecs/integrating--mino-bimaadizi-daa/ which we will relate to jgwill/Miadi#302 issue and jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201#33 when we are done Planning and transforming the Intent into actions

## Primary Intent

**Action:** plan
**Target:** Mino-Bimaadizi-Daa integration into Miadi as a Runtime/Memory capability and transform the proposal intent into actionable work
**Urgency:** session
**Confidence:** 94%

## Secondary Intents

1. **review** — ./rispecs/integrating--mino-bimaadizi-daa/00-runtime-memory-integration-proposal.rispec.md and related README context _(explicit)_
2. **relate** — integration proposal work to jgwill/Miadi#302 _(explicit)_
   - depends on: review integration proposal context
3. **relate** — integration proposal work to jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201#33 _(explicit)_
   - depends on: review integration proposal context
4. **preserve** — proposal-only status and avoid treating the document as a promoted implementation contract _(explicit)_
   - depends on: review integration proposal context
5. **map** — Miadi layer placement for Mino-Bimaadizi-Daa _(explicit)_
   - depends on: review integration proposal context
6. **define** — runtime boundary between Miadi-Agent, Mino Runtime/Memory, and Miadi Engine/Orchestration _(explicit)_
   - depends on: map Miadi layer placement
7. **identify** — future implementation actions for session close harvest, session resume context injection, PDE consume export, and MINO.md queue intake _(explicit)_
   - depends on: define runtime boundary
8. **derive** — acceptance criteria and unresolved open questions for a future implementation spec _(explicit)_
   - depends on: identify runtime touchpoints
9. **consider** — Mino API, MCP server, local CLI, or hook-based integration surface _(implicit)_
   - depends on: derive acceptance criteria and unresolved open questions
10. **consider** — whether Mino memory should index into QMD, Miadi Redis spiral memory, or both _(implicit)_
   - depends on: derive acceptance criteria and unresolved open questions
11. **create** — an ordered action plan suitable for follow-up implementation or issue comments _(implicit)_
   - depends on: derive acceptance criteria and unresolved open questions

## Context Requirements

### Files Needed
- ./rispecs/integrating--mino-bimaadizi-daa/README.md
- ./rispecs/integrating--mino-bimaadizi-daa/00-runtime-memory-integration-proposal.rispec.md
- /src/Miadi/rispecs/pde/pde-consume-route.rispec.md
- /src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md
- /src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md
- /src/Miadi/rispecs/Memory_Spiral_Architecture.spec.md
- /src/Miadi/rispecs/github-hooks/MIGRATION.md
- rispecs/mino-md-processing-queue.rispec.md
- rispecs/gist-relations.rispec.md
- rispecs/coaia-integration.rispec.md
- /usr/local/src/mightyeagle/MINO.md

### Tools Required
- filesystem_read
- GitHub issue access
- PDE decomposition
- QMD optional search
- planning

### Assumptions
- The XML-tagged README and SPEC content comes from ./rispecs/integrating--mino-bimaadizi-daa/.
- jgwill/Miadi#302 is the intended Miadi tracking issue.
- jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201#33 is the intended Mino tracking issue.
- Mino-Bimaadizi-Daa should be treated as Runtime/Memory first, not as engine or execution owner.
- The current document is proposal-only and not yet an implementation contract.
- Planning should complete before issue relationship or execution work is finalized.
- Miadi-Agent needs durable session continuity inside a stable runtime boundary.
- Manual MINO.md processing is useful but not scalable.

## Expected Outputs

### Artifacts
- action plan for Mino-Bimaadizi-Daa integration
- future implementation spec outline or task breakdown

### Updates
- ./rispecs/integrating--mino-bimaadizi-daa/00-runtime-memory-integration-proposal.rispec.md if planning changes are needed
- related issue comments or references for jgwill/Miadi#302 and Mino issue #33

### Communications
- GitHub issue update for jgwill/Miadi#302
- GitHub issue update for jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201#33

## Action Stack

- [ ] Read the README and runtime-memory integration proposal in ./rispecs/integrating--mino-bimaadizi-daa/.
- [ ] Confirm the proposal's primary placement as Runtime/Memory and secondary relations to Runtime, Runtime/Agent, PDE/Orchestration, and Data/Persistence. (depends on: Read the README and runtime-memory integration proposal in ./rispecs/integrating--mino-bimaadizi-daa/.)
- [ ] Review referenced Miadi and Mino RISPECs for existing boundaries, APIs, relation models, and queue conventions. (depends on: Confirm the proposal's primary placement as Runtime/Memory and secondary relations to Runtime, Runtime/Agent, PDE/Orchestration, and Data/Persistence.)
- [ ] Extract actionable runtime touchpoints: session close harvest, session resume context injection, PDE consume export, and MINO.md queue intake. (depends on: Review referenced Miadi and Mino RISPECs for existing boundaries, APIs, relation models, and queue conventions.)
- [ ] Convert acceptance criteria and open questions into a sequenced future implementation planning list. (depends on: Extract actionable runtime touchpoints: session close harvest, session resume context injection, PDE consume export, and MINO.md queue intake.)
- [ ] Validate that planned actions preserve Mino as memory evidence and do not assign it execution ownership. (depends on: Convert acceptance criteria and open questions into a sequenced future implementation planning list.)
- [ ] Relate the final planning output to jgwill/Miadi#302 and the Mino repository issue #33. (depends on: Validate that planned actions preserve Mino as memory evidence and do not assign it execution ownership.)

## Ambiguity Flags

- **"The phrase "when we are done Planning and transforming the Intent into actions" does not specify whether issue updates should be created now or only after a separate planning artifact is approved."**
  - Suggestion: Clarify whether the desired output is only an action plan, or also GitHub issue comments/updates in this session.
- **"The exact contents and status of jgwill/Miadi#302 and the Mino issue #33 are not provided beyond their identifiers."**
  - Suggestion: Inspect both issues before writing relationship updates or assuming their current scope.
- **"The integration surface is unresolved: service, MCP server, local CLI, or hooks."**
  - Suggestion: Create a decision record comparing the integration surfaces against non-blocking runtime needs.
- **"The memory indexing target is unresolved: QMD, Redis spiral memory, or both."**
  - Suggestion: Define retrieval requirements first, then choose indexing targets based on query patterns and operational ownership.
- **"The minimum shared metadata contract across Mino, PDE, STC, A2A, and Hermes Navigator is not specified."**
  - Suggestion: Draft a minimal schema with identifiers, relation types, source references, timestamps, and runtime context fields.
