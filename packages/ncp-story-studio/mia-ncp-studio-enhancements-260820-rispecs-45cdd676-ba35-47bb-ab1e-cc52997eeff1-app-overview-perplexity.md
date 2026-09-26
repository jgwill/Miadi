> **Dated 2026-08-20, before the studio existed.** Kept as research input for Phase 4 (S7); it is
> not in the package's `files` and nothing consumes it. Four of its assumptions are out of date:
> see `PHASES.md` → *Phase 4* for what is true now. Ref: jgwill/Miadi#679.

<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

## App overview

**NCP Studio** is an AI-assisted narrative-design application that teaches, structures, generates, validates, and exports stories using the Narrative Context Protocol (NCP), Dramatica-inspired throughlines, vision–reality tension, three-universe validation, continuity metadata, and pluggable AI providers.[^1_1]

## Top three features

### 1. Three-mode narrative workspace

Presentation mode teaches NCP through an 11-slide educational journey; Builder mode structures stories through forms; Studio mode generates and explores narratives with AI, schema documentation, assistants, and genre examples.[^1_1]

### 2. Structured story generation

Users define story metadata, four throughlines—Objective Story, Main Character, Influence Character, and Relationship Story—dynamics, tension arcs, templates, and AI-generated beats, while preserving narrative context.[^1_1]

### 3. Validation and export

The application validates stories across Engineer, Ceremony, and Story universes, checking schema integrity, genealogy and relational commitments, narrative completeness, beat logic, and tension consistency before exporting NCP JSON.[^1_1]

## Similar GitHub projects

These are **adjacent rather than exact equivalents**: GitHub search found strong similarities in AI generation, visual workflow construction, model abstraction, and structured agentic applications, but not a direct NCP/Dramatica clone.[^1_1]


| Project / creator | Title and link | Why similar |
| :-- | :-- | :-- |
| Langflow AI | [Langflow](https://github.com/langflow-ai/langflow) | A visual builder for AI agents and workflows. It resembles NCP Studio’s structured construction approach, component-oriented architecture, model integration, and progression from conceptual design toward executable AI behavior. [^1_1] |
| LangGenius | [Dify](https://github.com/langgenius/dify) | A collaborative workspace for agentic workflows, RAG pipelines, tools, and multiple AI models. It parallels NCP Studio’s Studio mode, provider abstraction, streaming generation, and production-oriented export or deployment concerns. [^1_1] |
| Open WebUI | [Open WebUI](https://github.com/open-webui/open-webui) | A self-hostable interface supporting Ollama and OpenAI-compatible models. It is similar in its model selection, conversational generation, extensibility, and user-facing AI workspace, although it lacks NCP’s narrative-structure layer. [^1_1] |
| n8n community | [n8n](https://github.com/n8n-io/n8n) | A visual, extensible workflow platform with AI capabilities and many integrations. It resembles NCP Studio’s orchestration model, pluggable services, stateful flow design, and separation between user interface, providers, validation, and execution. [^1_1] |
| Significant-Gravitas | [AutoGPT](https://github.com/Significant-Gravitas/AutoGPT) | An agent platform focused on accessible AI construction and execution. It overlaps with NCP Studio’s AI-assisted creation, modular provider architecture, autonomous generation, and ambition to turn structured intent into reusable computational artifacts. [^1_1] |

## Academic fields

### 1. Narrative studies

The app formalizes story structure through four perspectives, dynamics, beats, tension arcs, characters, moments, genres, and narrative continuity. It relates to narratology, storyworld construction, plot theory, character development, and computational representations of narrative form.[^1_1]

### 2. Human–computer interaction

Its three-mode interface, educational progression, visual diagrams, streaming responses, interactive forms, accessibility considerations, and preservation of “beloved qualities” make it relevant to HCI, interaction design, information visualization, user experience, and creative-tool design.[^1_1]

### 3. Artificial intelligence

The app uses model selection, prompt engineering, streaming generation, provider adapters, retry strategies, circuit breakers, JSON extraction, and AI-assisted beat creation. Relevant areas include generative AI, NLP, human–AI collaboration, agent systems, and AI evaluation.[^1_1]

### 4. Knowledge representation

NCP schemas, Zod validation, typed throughlines, storypoints, dynamics, players, beats, continuity fields, genealogy, and universe teachings represent narrative knowledge formally. This connects to semantic web, ontologies, knowledge graphs, schema design, and explainable computational knowledge systems.[^1_1]

### 5. Indigenous and decolonial studies

The three-universe model explicitly includes Ceremony-world validation, K’é protocols, genealogy, reciprocity, relational commitments, and community accountability. This makes the app relevant to Indigenous knowledge systems, relational ontology, decolonial computing, Indigenous data governance, and ethical knowledge representation.[^1_1]

<div align="center">⁂</div>

[^1_1]: all.md


---

# @GitHub @Academic   Given the attached deep-research-foundations how would you enhance our NCP work with that research

The deep-research-foundations packet suggests evolving NCP Studio from an AI story generator into a **stateful, inspectable narrative workflow system**. Its strongest contribution is not copying HAWK’s architecture literally, but adding explicit responsibility boundaries, candidate selection, versioned narrative state, provenance, and accountable termination.[^2_1][^2_2]

## 1. Reframe NCP’s architecture

NCP Studio currently has three user-facing modes—Presentation, Builder, and Studio—and an AI-provider abstraction. Add a second architectural view based on HAWK’s five responsibility layers:


| HAWK-inspired layer | NCP Studio responsibility |
| :-- | :-- |
| User | Intent intake, story brief, educational guidance |
| Workflow | Narrative planning, beat decomposition, validation orchestration |
| Operator | Story-state updates, candidate evaluation, memory writes, export preparation |
| Agent | Writer, Planner, Critic, Continuity, Ending, Ceremony, and Schema agents |
| Resource | LLMs, NCP schemas, templates, memory stores, tools, and external services |

This would prevent the Studio UI, workflow policy, agent execution, and model-specific behavior from collapsing into one large prompt or component. HAWK specifically separates workflow control, task execution, agent lifecycle, and resource access; its interfaces are architectural boundaries rather than finished protocols.[^2_3]

### Recommended NCP structure

```text
NCP Studio
├── User layer
│   ├── Intent intake
│   ├── Story brief
│   └── Human authority controls
├── Workflow layer
│   ├── Narrative planner
│   ├── Candidate trajectory selector
│   ├── Validation orchestrator
│   └── Workflow monitor
├── Operator layer
│   ├── Story-state manager
│   ├── Memory manager
│   ├── Evaluator
│   ├── Security/policy
│   └── Export operator
├── Agent layer
│   ├── Planner
│   ├── Writer
│   ├── Decision
│   ├── Continuity
│   ├── Ceremony
│   └── Ending
└── Resource layer
    ├── Models
    ├── NCP schemas
    ├── Templates
    ├── Episodic memory
    └── Tools/services
```


## 2. Add a narrative workflow loop

Replace the current “prompt → generated JSON” path with an iterative workflow inspired by CreAgentive:

1. Load the NCP story, outline, throughlines, dynamics, memories, and continuity fields.
2. Convert the user’s intent into long-term narrative goals.
3. Derive short-term goals for the current scene, beat, chapter, or episode.
4. Generate multiple candidate trajectories.
5. Score candidates with a Decision agent and deterministic validators.
6. Let the Writer agent realize the selected trajectory.
7. Update versioned story, world, character, and continuity state.
8. Run continuity, schema, ceremony, and story checks.
9. Ask an Ending agent whether the narrative goal has been reached.
10. Continue, revise, or request human approval.

The research identifies the two-tier goal hierarchy, candidate selection, versioned state, and named ending test as CreAgentive’s most reusable ideas.[^2_4]

## 3. Extend the NCP data model

The current NCP model should add explicit workflow and provenance objects rather than placing all information inside `story.narratives`.

### Suggested additions

```typescript
interface NarrativeWorkflow {
  workflow_id: string;
  workflow_version: string;
  status:
    | 'intake'
    | 'planning'
    | 'candidate_selection'
    | 'writing'
    | 'validation'
    | 'awaiting_authority'
    | 'completed'
    | 'halted';

  long_term_goals: NarrativeGoal[];
  short_term_goals: NarrativeGoal[];
  current_state_version: string;
  current_step: string;
  iteration: number;
  budget: WorkflowBudget;
  termination: TerminationDecision;
}

interface NarrativeGoal {
  id: string;
  description: string;
  scope: 'story' | 'season' | 'episode' | 'chapter' | 'scene';
  priority: number;
  source: 'user' | 'template' | 'agent' | 'inherited';
  status: 'pending' | 'active' | 'satisfied' | 'rejected';
}

interface CandidateTrajectory {
  id: string;
  parent_state_version: string;
  plan: NarrativePlan;
  scores: NarrativeEvaluation;
  selected: boolean;
  rejection_reason?: string;
}

interface NarrativeEvaluation {
  coherence: number;
  progression: number;
  originality: number;
  tension: number;
  resonance: number;
  feasibility: number;
  consistency: number;
  interactivity: number;
  suspense: number;
  cohesion: number;
  rubric_version: string;
  evaluator_provenance: EvaluationProvenance;
}

interface EvaluationProvenance {
  evaluator_type: 'human' | 'llm' | 'deterministic' | 'hybrid';
  model_id?: string;
  prompt_hash?: string;
  schema_version: string;
  created_at: string;
}

interface StateVersion {
  version_id: string;
  parent_version_id?: string;
  state_type: 'story' | 'world' | 'character' | 'continuity';
  snapshot: unknown;
  changed_by: string;
  created_at: string;
  reason: string;
}
```

This preserves NCP’s narrative semantics while making planning, evaluation, memory, and authority traceable.

## 4. Make the four throughlines operational

The four throughlines should become more than static structural fields. Use them as **evaluation lenses** during planning and revision:


| Throughline | Workflow question |
| :-- | :-- |
| Objective Story | Does the candidate advance the external story problem? |
| Main Character | Does it change or clarify the protagonist’s subjective experience? |
| Influence Character | Does it preserve the opposing worldview or pressure? |
| Relationship Story | Does it transform the relationship dynamic? |

A candidate beat should therefore carry explicit impact metadata:

```typescript
interface ThroughlineImpact {
  objective_story: string;
  main_character: string;
  influence_character: string;
  relationship_story: string;
}
```

This would connect NCP’s Dramatica-inspired structure to HAWK’s candidate-trajectory evaluation instead of treating throughlines as configuration that disappears after generation.

## 5. Introduce explicit agent roles

The research strongly supports separating narrative responsibilities. Do not create one “NCP AI agent” responsible for planning, writing, evaluation, memory, and termination.

### Recommended agents

- **Intent Agent**: translates natural-language requests into structured narrative goals.
- **Planner Agent**: creates beat, scene, chapter, or episode trajectories.
- **Writer Agent**: realizes an approved trajectory in prose or structured NCP data.
- **Decision Agent**: compares candidates using the narrative rubric.
- **Continuity Agent**: checks characters, world facts, genealogy, and prior episodes.
- **Ceremony Agent**: checks relational commitments, consent boundaries, and cultural protocols.
- **Schema Agent**: validates NCP structure and export readiness.
- **Ending Agent**: evaluates whether the declared narrative goal is satisfied.
- **Human Authority Gate**: approves consequential transitions, termination, or publication.

The research explicitly recommends keeping outline intent, chapter planning, trajectory selection, prose writing, and ending judgment distinct.[^2_4]

## 6. Add candidate trajectories

The current beat generator appears to produce one sequence. Enhance it to produce several alternatives:

```typescript
interface GenerateCandidatesRequest {
  story_context: NCPStory;
  goal: NarrativeGoal;
  candidate_count: number;
  planning_horizon: 'scene' | 'chapter' | 'episode';
  style_constraints?: string[];
}
```

The UI could show:

```text
Candidate A — Reconciliation
Coherence: 0.86
Tension: 0.91
Continuity: 0.79

Candidate B — Escalation
Coherence: 0.82
Tension: 0.95
Continuity: 0.88

Candidate C — Revelation
Coherence: 0.90
Tension: 0.84
Continuity: 0.93
```

The writer should only receive the selected candidate. Rejected candidates should be retained when selection matters, because they provide useful provenance and enable later comparison.[^2_4]

## 7. Strengthen the three-universe validation cascade

Your current Engineer, Ceremony, and Story validation model is an excellent foundation. HAWK suggests making each universe a named operator with clear authority.

### Engineer universe

Checks:

- NCP and workflow schema validity.
- Referential integrity.
- State-version ancestry.
- Agent capability compatibility.
- Model and tool permissions.
- Retry, timeout, cancellation, and idempotency behavior.


### Ceremony universe

Checks:

- Genealogy and inherited context.
- Relational commitments.
- Consent and authority boundaries.
- Cultural-context warnings.
- Whether generated material improperly treats Indigenous knowledge as generic data.
- Whether a “sacred pause” or human review is required.


### Story universe

Checks:

- Four-throughline completeness.
- Beat progression.
- Vision–reality tension.
- Character motivation.
- Continuity.
- Goal progression.
- Ending readiness.

Instead of returning only `passed` and `score`, each validator should return evidence:

```typescript
interface ValidationEvidence {
  universe: 'engineer' | 'ceremony' | 'story';
  check_id: string;
  status: 'pass' | 'warning' | 'fail' | 'needs_human';
  claim: string;
  evidence: string[];
  validator_version: string;
  authority: 'automatic' | 'advisory' | 'human_required';
}
```


## 8. Create a real provenance model

The research packet repeatedly emphasizes the distinction between source evidence, Miadi-authored design, and runtime behavior. Apply the same distinction inside NCP.

Every generated or transformed artifact should record:

- Source state version.
- Agent identity and role.
- Model/provider.
- Prompt or instruction hash.
- NCP schema version.
- Workflow version.
- Validation results.
- Human approvals.
- Parent artifact.
- Rejected alternatives, where relevant.

This is especially important because the research warns that the HAWK paper does not define wire schemas, transport guarantees, authorization rules, or production reliability. Those must remain explicitly NCP/Miadi design decisions, not be presented as consequences of the paper.[^2_2][^2_5]

## 9. Design accountable termination

The current concept of an ending check should become a first-class state transition, not simply an LLM boolean.

### Safer termination rule

A workflow may terminate only when:

```text
deterministic bounds satisfied
+ required schema checks pass
+ narrative goal evaluator passes
+ continuity checks pass
+ ceremony checks pass or are explicitly waived
+ human approval exists when consequences require it
```

Use bounded execution:

```typescript
interface WorkflowBudget {
  max_iterations: number;
  max_tokens?: number;
  max_duration_ms?: number;
  max_cost?: number;
}

interface TerminationDecision {
  status: 'not_ready' | 'ready' | 'blocked' | 'human_review';
  goal_completion_score: number;
  deterministic_checks: string[];
  unresolved_issues: string[];
  decided_by: 'system' | 'agent' | 'human' | 'hybrid';
  authority_record_id?: string;
}
```

The research specifically cautions that an LLM ending check cannot replace deterministic bounds or visible human authority.[^2_1][^2_4]

## 10. Separate workflow and model selection

NCP Studio currently treats model selection mainly as a UI choice. The research suggests separating:

- **Workflow selection**: Which narrative process should run?
- **Task-model selection**: Which model is appropriate for this task?

For example:


| Task | Possible routing policy |
| :-- | :-- |
| Intent extraction | Fast structured model |
| Beat planning | Strong reasoning model |
| Prose realization | Creative writing model |
| Schema validation | Deterministic TypeScript/Zod |
| Continuity analysis | Long-context model |
| Ceremony review | Human-led or culturally governed review |
| Ending decision | Hybrid evaluator |

Do not hard-code the HAWK-reported model observations as permanent routing rules. The packet states that those observations were not independently reproduced and should motivate local measurement rather than deployment policy.[^2_4]

## 11. Add observability to Studio mode

The Studio should expose a workflow trace, not only the final response:

```text
Intent parsed
→ Long-term goal created
→ Three candidate trajectories generated
→ Candidate B selected
→ Writer completed chapter draft
→ State version v12 created
→ Continuity warning detected
→ Revision requested
→ Human approval required
```

Useful metrics include:

- Workflow completion rate.
- Number of iterations.
- Candidate diversity.
- Revision frequency.
- Validation failures by universe.
- Human intervention rate.
- State-version conflicts.
- Model cost and latency.
- Termination reversals.
- Continuity defects discovered after generation.

This operationalizes HAWK’s monitoring and optimization concepts while keeping the actual metrics Miadi-authored and testable.[^2_5][^2_3]

## 12. Use GitHub as the research-to-code boundary

Your GitHub organization should make the distinction between research, specification, contracts, and implementation visible.

### Suggested repository structure

```text
rispecs/
├── ncp/
│   ├── narrative-workflow.spec.md
│   ├── candidate-selection.spec.md
│   ├── versioned-state.spec.md
│   ├── termination-authority.spec.md
│   └── provenance.spec.md
├── a2a/
│   └── hawk-inspired-next-gen.spec.md
└── validation/
    └── three-universes.spec.md

packages/
├── ncp-contracts/
├── narrative-workflow/
├── episodic-memory-schema/
└── foundations/

lib/
├── agents/
├── workflow/
├── evaluation/
├── provenance/
└── validation/
```


### Recommended GitHub issues

1. **NCP workflow state machine**
2. **Candidate trajectory contract**
3. **Versioned narrative state**
4. **Decision rubric and evaluator provenance**
5. **Ending authority and bounded termination**
6. **Agent capability registry**
7. **Three-universe evidence model**
8. **Workflow trace UI**
9. **Local model-routing benchmark**
10. **Research-to-implementation provenance crosswalk**

A useful implementation pattern is to link every major pull request to:

- the relevant NCP RISE specification;
- the research source or foundation packet;
- the exact claim being adopted;
- the part authored locally;
- tests demonstrating the local behavior.

The research packet itself already uses this distinction for HAWK, A2A contracts, runtime code, and episodic memory.[^2_6][^2_2]

## 13. Prioritized implementation plan

### Phase 1: Foundation

- Add `NarrativeWorkflow`, `NarrativeGoal`, `StateVersion`, and provenance types.
- Separate planner, writer, decision, continuity, schema, and ending responsibilities.
- Add runtime validation with Zod.
- Add deterministic workflow budgets.


### Phase 2: Candidate-based generation

- Generate multiple beat or chapter trajectories.
- Score candidates using the ten-predicate vocabulary.
- Persist selected and rejected candidates.
- Add evaluator and prompt provenance.


### Phase 3: Versioned memory

- Version story, character, world, and continuity state.
- Support rollback and comparison.
- Connect episodic memory to NCP exports.
- Add lineage visualization.


### Phase 4: Accountable validation

- Convert the three universes into evidence-producing validators.
- Add `needs_human` outcomes.
- Implement human approval gates for ceremony-sensitive or consequential transitions.
- Make termination hybrid rather than LLM-only.


### Phase 5: Evaluation

- Build a local benchmark with fixed story briefs.
- Compare single-agent generation against staged orchestration.
- Measure continuity, coherence, tension, originality, latency, cost, and intervention.
- Treat all results as local evidence rather than universal model claims.


## Recommended north-star design

The enhanced NCP Studio should become:

> A provenance-aware, multi-agent narrative laboratory in which human intent is translated into hierarchical goals, candidate story trajectories are evaluated through multiple narrative and relational lenses, selected work is written and versioned, and completion is established through bounded, inspectable, human-accountable validation.

That direction preserves the NCP Studio’s educational and narrative identity while giving it the architectural discipline of HAWK, the statefulness of CreAgentive, and the contract/provenance rigor already emerging in Miadi’s A2A work. The GitHub search also shows that visual AI workflow platforms such as Langflow, Dify, n8n, and Open WebUI provide useful implementation precedents for modular orchestration, but none supplies NCP’s narrative semantics or three-universe validation model.[^2_7]
<span style="display:none">[^2_8][^2_9]</span>

<div align="center">⁂</div>

[^2_1]: synthesis.md

[^2_2]: README.md

[^2_3]: hierarchical-agent-workflow-architecture.md

[^2_4]: creative-narrative-orchestration.md

[^2_5]: contract-translation-and-cautions.md

[^2_6]: source-ledger.yaml

[^2_7]: all.md

[^2_8]: intent-understanding.md

[^2_9]: context-layer.md

