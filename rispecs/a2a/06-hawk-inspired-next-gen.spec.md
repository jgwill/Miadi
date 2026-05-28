# A2A v2 — HAWK-Inspired Layered Orchestration

> **Status:** Direction-setting spec. Not implemented. Reading-only seed for the next generation.
> **Lineage:** Cheng, Y., Xu, Y., Yu, C., Zhao, Y. (2025). "HAWK: A Hierarchical Agent Workflow Framework for Multi-Agent Collaboration." arXiv:2507.04067. PDF: `foundations/sources/HAWK/2507.04067v1.pdf`. Registered: `foundations/source-ledger.yaml` → `mas.cheng-2025-hawk`.

---

## R — Reverse Engineering: Current Reality

A2A v1 is a working but architecturally thin foundation:

- **Transport works**: Redis-backed message broker (`lib/a2a-message-broker.ts`), structured tracing (`lib/a2a-tracer.ts`), HTTP routes for send/poll/ack.
- **What's missing structurally**:
  - No layered separation between **scheduling**, **execution**, and **optimization** — all three collapse into ad-hoc call sites.
  - No **standardized I/O contracts** between modules. Agents pass JSON blobs whose shape is conventional, not specified.
  - No **workflow optimizer** — once a flow is dispatched, no module observes its execution to adjust strategy.
  - No **workflow monitor** — partial failures, hallucinations, and rule violations are not detected as a first-class event class.
  - No **resource abstraction layer** — agents call tools, LLMs, and data sources directly, so swapping any of them requires rewriting agent code.
  - The Miadi agent-system spec (`rispecs/edgehub-ava/agent-system/`) is annotated *"Over-engineered, never worked satisfactorily."*

This is not a defect of A2A v1 — it was scoped as transport. The defect is that nothing was layered above it.

---

## I — Intent: What v2 Resolves

The structural tension is: **A2A v1 is a working substrate, but every module that should sit above it is either missing or collapsed into the substrate itself.**

The desired outcome is a multi-agent system that:

1. Holds an **auditable trail of every contribution** (per chapter, per beat, per session).
2. Carries an **explicit evaluation rubric** that any agent can score against, citable across reviews.
3. Permits **hybrid LLM deployment** — Deepseek-V3 for narrative quality, Qwen-32B for CoT reasoning, GLM-4-9B as fallback — without rewriting agent code.
4. Lets the **orchestrator adapt mid-flow** based on observed signals (workflow optimizer).
5. Scales to dozens of agents through **interface contracts**, not through bespoke routing logic.

---

## S — Specifications: HAWK-Derived Patterns to Adopt

### S.1 — The Five-Layer Architecture

HAWK separates concerns into five layers connected by sixteen interfaces. The Miadi-next mapping:

| HAWK Layer   | Miadi-next module                    | Current A2A v1 gap                                              |
| ------------ | ------------------------------------ | --------------------------------------------------------------- |
| **User**     | Brief Intake + Task Parsing          | Brief intake is ad-hoc text; no structured parse step.          |
| **Workflow** | Workflow Engine + Optimizer + Planner + Monitor | One-shot dispatcher; no optimizer/monitor/planner separation. |
| **Operator** | Env · Memory · Task Mgmt · Task Opt · Reasoning · Security | Collapsed into agent code.                              |
| **Agent**    | Specification · Publication · Registration · Discovery | Hard-coded agent IDs; no registry.                              |
| **Resource** | Unified data · models · devices · tools abstraction | Direct calls everywhere.                                        |

The Operator layer is the single highest-value addition: it factors out the six concerns that every Miadi agent currently re-implements badly.

### S.2 — Sixteen Standardized Interfaces

HAWK numbers them I₁–I₁₆. Miadi-next should publish them as versioned contract types in a package (proposed `@miadi/a2a-contracts`):

| Interface  | From → To                                          | Purpose                                            |
| ---------- | -------------------------------------------------- | -------------------------------------------------- |
| I₁         | Task Parser → Workflow Engine                      | Hand off parsed user intent                        |
| I₂         | Workflow Optimizer ⇌ Workflow Engine               | Real-time strategy adjustment                      |
| I₃         | Workflow Engine → Workflow Planner                 | Delegate decomposition & dependency resolution     |
| I₄         | Workflow Engine → Workflow Monitor                 | Stream execution telemetry                         |
| I₅–I₁₀     | Workflow Engine → Operator modules (×6)            | Dispatch & collect per module                      |
| I₁₁–I₁₄    | Task Mgmt → Agent ops (spec, publish, register, discover) | Agent lifecycle                                |
| I₁₅        | Operator Layer → Resource Layer                    | Structured resource access + execution log         |
| I₁₆        | Agent Layer → Resource Layer                       | Direct resource invocation for agent execution     |

**Adoption order**: I₁, I₄, I₁₅ first — they bound the system. Then I₂ (optimizer) once monitoring data is flowing. Operator/Agent interfaces last.

### S.3 — Mandatory Per-Session Artifacts

Every session produces and persists:

- One **`EpisodicMemory`** record — schema: `@miadi/episodic-memory-schema` v0.1.0. Already shipped.
- An **`evaluations[]`** array — HAWK 10-predicate rubric applied by Developmental Editor (Goal axis: coherence, progression, originality, tension, resonance) and Critique Reviewer (Plan axis: feasibility, consistency, interactivity, suspense, cohesion). Already integrated into the schema.
- A **`continuity.chapterVersions[]`** ledger — HAWK-style versioned audit trail. Already in the schema.

These three are the load-bearing contracts. Any v2 module that mutates session state must extend one of them — never invent a parallel structure.

### S.4 — Two-Tier Goal Hierarchy

HAWK's CreAgentive uses long-term goals (from outline, determines ending condition) + short-term goals (per chapter, chain-of-thought generated). Miadi-next should make this explicit:

- **Long-term goal** = `episode.charter.purpose` + outline ending condition.
- **Short-term goal** = per-stage objective generated by the Outline Architect at stage entry.
- The Workflow Engine evaluates the **ending condition** after each stage (HAWK §4.1.6 "Ending Check"), terminating when satisfied — replacing the current ad-hoc "is the session done?" heuristic.

### S.5 — Hybrid LLM Routing

HAWK's empirical finding (§4.3): different models excel at different sub-tasks. Miadi-next should publish a **model-routing table** at the Operator/Reasoning module so per-module model choice is configuration, not code. Concrete default seed (from HAWK Table 3, page 11): Deepseek-V3 for prose/Scene Writer + Line Editor; Qwen-32B for planning/Outline Architect + Developmental Editor; GLM-4-9B as fallback.

### S.6 — Workflow Monitor as First-Class Failure Class

The two principal failures HAWK identifies (§4.3, page 11) are:

1. **LLM hallucinations** — periodic content that doesn't follow.
2. **Rule violation in generated content** — output conflicts with established constraints.

Miadi-next surfaces both through I₄ (Workflow Monitor). The Continuity Keeper (which already exists) becomes the canonical consumer of rule-violation signals; hallucination detection is new and belongs in the Monitor module itself.

---

## E — Exportation: What Becomes Usable

| Artifact                          | Status   | Notes                                                                 |
| --------------------------------- | -------- | --------------------------------------------------------------------- |
| `@miadi/episodic-memory-schema`   | ✅ v0.1.0 | Published. Already used by Storyweaver docs. Carries HAWK rubric.    |
| `@miadi/a2a-contracts` (proposed) | ⏳ stub   | The 16 interface types as TypeScript contracts. Not started.         |
| `@miadi/workflow-engine` (proposed) | ⏳ stub | Reference orchestrator implementing the Workflow Layer.              |
| Storyweaver as proving ground     | ✅        | All HAWK patterns demonstrable through the existing narrative use-case. |

**Test harness**: the *Brief → Story Bible* scenario in `app/docs/miadi-agent/storyweaver/_data.ts` (constant `SCENARIO`) is the minimum end-to-end flow that exercises every layer. v2 ships when that scenario runs through the layered architecture and emits a valid `EpisodicMemory` record without any agent code touching Redis directly.

---

## Reading Order for the Next Agent

1. `foundations/sources/HAWK/2507.04067v1.pdf` — primary source (15 pages, dense but tractable).
2. `packages/episodic-memory-schema/README.md` — the already-shipped artifact this spec rests on.
3. This file.
4. `rispecs/a2a/00-a2a-master.spec.md` + `STATUS.md` — what v1 actually does.
5. `app/docs/miadi-agent/storyweaver/_data.ts` — the canonical scenario v2 must end-to-end satisfy.

---

## Non-Goals

- This spec does **not** prescribe a rewrite of A2A v1. The Redis message broker remains valid as the I₁₅/I₁₆ transport.
- It does **not** require Indigenous-protocol changes. Wilson 3 R's and OCAP gates already live in the Cultural Protocol Steward agent and remain authoritative.
- It does **not** specify a UI. The Storyweaver portal is the human surface; v2 is structural.
