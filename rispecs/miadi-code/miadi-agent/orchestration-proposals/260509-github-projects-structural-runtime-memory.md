# GitHub Projects as Structural Runtime Memory

> Conceptual proposal for treating GitHub Projects as a cross-repository
> structural-tension coordination surface for Miadi-Agent / OpenClaw / Hermes /
> COAIA. Spec-only. No runtime code, no commits.

**Document ID**: gh-projects-structural-runtime-memory-v0.1
**Author session**: PDE `57479e30-544f-4be9-a2ef-9ddc4dd51ad3`
**Worktree**: `/usr/local/src/mightyeagle-project-governance`
**Branch context**: `feat/miadi-agent-runtime-250-gaia` @ `3200fd8`
**Status**: Draft proposal · session-scoped · spec-only · **superseded-direction note (ep141, jgwill/Miadi#493)**: cross-repo coordination became real through a simpler path — GitHub webhooks → HMAC gateway → hermes daemon (`../herd-runtime/02`), `@miadi/stcbots` 1.0.0 for GitHub-native STC write-back (already shipping what §3-4's hypothetical repos propose), and conductor sessiondata as memory. If GitHub-as-memory advances, re-anchor it on that shipped reality.
**Vocabulary**: RISE = Reverse-engineer → Intent-extract → Specify → Export
**Anchor issue**: `jgwill/coaia-agent#18`

---

## 0. Source Ledger

Each row records: file read, the kind of evidence it provided, and where in
this proposal it influenced the result. Echolune-derived items are flagged
explicitly so they are not promoted into the field model or boundary table on
their own authority.

| File | Evidence | Influenced |
|------|----------|------------|
| `/usr/local/src/mightyeagle-project-governance/AGENTS.md` (read indirectly via CLAUDE.md) | branch contract; provider-neutral orchestration direction | §1, §3 boundary framing |
| `/usr/local/src/mightyeagle-project-governance/CLAUDE.md` | runtime boundary @ `runtime/hermes-agent`; OpenClaw composition layered direction; A2A treated as exploratory | §3, §4 boundaries; §10 defer list |
| `/usr/local/src/mightyeagle-project-governance/rispecs/miadi-code/miadi-agent/SPEC.md` | miadi-agent intent and contract surface | §3 boundaries |
| `/usr/local/src/mightyeagle-project-governance/rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` (referenced) | launch contract surface | §6 launch model |
| `/usr/local/src/mightyeagle-project-governance/rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` (referenced) | provider-neutral orchestration | §3, §6 |
| `/workspace/repos/jgwill/llms-txt/llms-rise-framework.txt` | RISE = Reverse-engineer → Intent-extract → Specify → Export; Current Reality / Desired Outcome; advancing vs oscillating; rispec maintenance loop | vocabulary across all sections; §7 first-slice frames each step as Reverse-engineer/Intent-extract/Specify/Export |
| `/workspace/repos/jgwill/llms-txt/llms-kinship-hub-system.md` | KINSHIP.md schema; ask before inventing relations; treat moves as relational changes | §3 boundary table style; §10 defer (KINSHIP.md updates); proposal refusal to invent unsupported relations |
| `/usr/local/src/output/260509085755.txt` (Echolune capture) | conceptual vocabulary: project = perspective lens, custom fields = runtime memory, "creative-oriented recursive execution governance"; codename candidates (`Asterion`, `Mnemosyne`, `HelixCore`) | §1 framing only; codenames carried as candidates, not decisions; field examples cross-checked against §2 schema before use |
| `/src/coaia-narrative/rispecs/coaia-github/README.md` | canonical STC↔GitHub Projects field mapping (Amun); proposed entity extensions (`sync_target`, `github_ref`, `synced_to_github`) | §2 field model is grounded primarily here; §3 ownership of "GitHub bridge"; §7 first slice |
| `/src/coaia-narrative/rispecs/structural_tension_chart_creation.spec.md` | STC entities, relations (`creates_tension_with`, `contains`), phases (germination/assimilation/completion) | §2 field types; §3; §5 visualizer mapping |
| `/src/coaia-narrative/rispecs/telescoping_hierarchical_advancement.spec.md` | telescoping fields (`parentChart`, `parentActionStep`, `level`); inherited dueDate; cascading completion | §2 (`level`, `parent_tension`); §5 telescoping rendering |
| `/src/coaia-narrative/rispecs/mmot_evaluation_loop.spec.md` | MMOT phases `acknowledge | analyze | update | recommit`; Elements of Performance; direction-perspective mapping | §2 `mmot_state` field; §5 evaluation rendering |
| `/src/coaia-narrative/rispecs/schema-evolution-and-ecosystem-metadata.spec.md` | typed sub-objects: `pde`, `plan`, `accountability`, `source`; canonical `Direction`; ecosystem provenance | §2 entire field model; §3 schema authority; §5 provenance badges |
| `/src/coaia-agent/rispecs/visualizer-planning-narrative-flow.spec.md` | Path A vs Path B JSONL; `pde_session` header; aspiration gaps coaia-visualizer must surface | §5 visualizer proposal; §6 launch & ports |
| `/src/coaia-agent/rispecs/pde-stc-session-lifecycle.spec.md` | folder layout `.pde/<ts>--<uuid>/`; `.coaia/pde/<uuid>.jsonl`; lifecycle stages; artifact ownership table | §6 paths/artifacts; §3 ownership |
| `/src/coaia-agent/rispecs/medicine-wheel-governance.spec.md` (Tier 1–3) | unentitled-actor stance for governance; tier separation; sacred path halts | §3 boundary boundaries; §10 defer (sacred path → no project-level enforcement yet) |
| `/src/coaia-visualizer/rispecs/README.md` | visualizer pillars; 4-pass parse; CLI `--memory-path`; existing component set | §5 anchor for visualizer proposal |
| `/src/coaia-visualizer/rispecs/relation-graph-visualization.spec.md` | relation types `contains`, `creates_tension_with`, `advances_toward`, `documents`; grouping algorithm | §2 relation column; §5 graph rendering |
| `/src/coaia-visualizer/rispecs/pde-integration.spec.md` (aspirational) | Four Directions quadrant view; `🔬 PDE` badges; provenance breadcrumb | §5 visualizer proposal |
| `/src/coaia-visualizer/rispecs/planning-integration.spec.md` (aspirational) | confidence color coding; `📋 Plan` badge; sync state indicators | §2 (`plan_sync_state`); §5 |
| `/workspace/repos/miadisabelle/workspace-openclaw/study-notes/openclaw-model-routing-85Q9htV2CBE/launch-manifest.md` | RISE wording verbatim; track caps; allowed write scopes; stop conditions | §3 OpenClaw responsibility; §10 (do-not-invent OpenClaw runtime work) |
| `/workspace/repos/miadisabelle/workspace-openclaw/study-notes/openclaw-model-routing-85Q9htV2CBE/plugin-gap-contracts.md` | renamed plugin contracts (read-only); `model-routing-policy-simulator` | §3 OpenClaw row; §10 defer (live runtime control) |
| `/workspace/repos/miadisabelle/hermes-project-worker/README.md` | standalone engine; file-backed `~/.hermes/projects/`; HTTP `127.0.0.1:8765`; MCP server; Hermes as worker | §4 candidate repo row; §6 ports do-not-clash check |
| `/workspace/repos/miadisabelle/Sha8al-Command-Center/README.md` + `AGENTS.md` + `CLAUDE.md` | tracker-driven Electron app; MCP `mcp__talkstore__*`; canonical sub-agents; `docs/roadmap.md` parser | §4 candidate repo row; §5 visualizer relation note |
| `/workspace/repos/miadisabelle/big-project-orchestrator/README.md` + `SKILL.md` | Codex-native skill; `.codex/orchestrator/` durable plan files; milestone-by-milestone loop | §4 candidate repo row; §3 |
| `/usr/local/src/__tmp_repos_for_project-worker-and-more-for-miadi.txt` | confirms repository identities and webhook registration | §4 candidate repo row |
| `jgwill/coaia-agent#18` (per prompt body) | ports `4421:4321` and `4422:4422`; envs `COAIAN_MF`, `COAIAV_PORT`, `COAIAV_AUDIO_DIR`; visualizer launch `-p 4422 -M <memory.jsonl>` | §6 launch model anchor; §5 visualizer proposal |

Files explicitly noted as **not** consulted (so the proposal does not pretend to
ground claims in them): `coaia-package-consumption.spec.md` (full read),
`prompt-skill-runtime.spec.md` (full read), `relation-to-mcp-structural-thinking.kin.md`,
`accountability-responsibility.rispec.md` (full bodies), full
`codex-delegation-readiness-review-2026-05-08/`, `results/deep-research-report*`,
`api-mcp-interface.spec.md`. Where they would tighten a recommendation, they
appear in §10 (defer).

---

## 1. Phase 1 — What GitHub Projects Are For This Ecosystem

### 1.1 Current Reality

- Structural tension charts exist as JSONL on disk (`.coaia/pde/<uuid>.jsonl`)
  and inside coaia-narrative entity/relation memory.
- GitHub already holds atomic creative tensions as issues across `jgwill/Miadi`,
  `jgwill/coaia-agent`, `jgwill/coaia-narrative`, `jgwill/coaia-visualizer`,
  `miadisabelle/workspace-openclaw`, `miadisabelle/hermes-project-worker`,
  `miadisabelle/Sha8al-Command-Center`, and `miadisabelle/big-project-orchestrator`.
- A manual GitHub Projects bridge exists in practice (Amun project, fields
  `goal` / `current_reality` / `question` / `Status`) — written about in
  `/src/coaia-narrative/rispecs/coaia-github/README.md` but with no automation.
- coaia-visualizer renders local JSONL only; it cannot read GitHub Projects.
- Miadi-Agent runtime boundary is `runtime/hermes-agent` (per CLAUDE.md);
  OpenClaw is a directional composition, not a rename.

### 1.2 Desired Outcome

GitHub Projects function as the **structural-tension coordination surface** of
the Miadi / OpenClaw / Hermes / COAIA ecosystem. They project structural runtime
state across repository boundaries while runtime ownership and code remain
scoped to the right repository.

Concretely, a GitHub Project becomes:

1. **Structural-tension coordination surface** — issues are atomic creative
   tensions; project-item custom fields (Desired Outcome, Current Reality,
   Structural Phase, MMOT State) carry the chart payload that `coaia-narrative`
   already models.
2. **Cross-repository runtime memory** — fields persist outside any single
   runtime/model/host; an issue can live in multiple projects (lenses) without
   duplicating execution history.
3. **Telescoping navigation layer** — `parent_tension`, `recursion_depth`, and
   sub-issue links express the hierarchy already specified in
   `telescoping_hierarchical_advancement.spec.md`.
4. **Multi-perspective evaluation space** — the same issue participates in an
   implementation lens, a Medicine-Wheel direction lens, an MMOT evaluation
   lens, and a release lens, without copying state.
5. **Runtime-neutral orchestration surface** — the project preserves workflow
   identity while the runtime underneath (hermes-agent, OpenClaw composition,
   coaia-agent, `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`)
   evolves independently. This is the orchestration-kit direction declared in
   `CLAUDE.md`.

### 1.3 Tension and Natural Progression

The tension is between **local structural-tension memory in JSONL** (rich, but
trapped per-host) and **GitHub-native coordination** (durable, multi-perspective,
cross-repository, but field-poor today). Natural progression:
`coaia-narrative` writes JSONL → `coaia-github` synchronises to GitHub Project
fields → `coaia-visualizer` reads either source → MMOT loops update both.

### 1.4 Naming (open)

The Echolune capture proposes `Asterion`, `Mnemosyne`, or `HelixCore` for the
GitHub orchestration project itself. These are recorded as **candidate names
only**; this proposal does not pick one. The functional name used here is
**"the structural-tension Project"**. Selection of a final codename is deferred
(see §10).

---

## 2. Field Model — GitHub Projects as Structured Runtime Memory

The field model is grounded primarily in
`/src/coaia-narrative/rispecs/coaia-github/README.md` (existing canonical
mapping for Amun fields), extended by the typed sub-objects from
`/src/coaia-narrative/rispecs/schema-evolution-and-ecosystem-metadata.spec.md`,
and constrained by what `visualizer-planning-narrative-flow.spec.md` §7 says
the visualizer must be able to surface.

### 2.1 Project Item Custom Fields

| GH field | GH type | Source-of-truth | Maps to (entity / metadata) | Purpose / runtime-state projection |
|---|---|---|---|---|
| `goal` | TEXT | coaia-narrative `desired_outcome.observations[0]` | `entityType=desired_outcome` | Creative target the issue serves |
| `current_reality` | TEXT | coaia-narrative `current_reality.observations[0]` | `entityType=current_reality` | Honest present state; never readiness language |
| `question` | TEXT | structural thinking question | chart-level metadata | Live framing question for the tension |
| `Status` | SINGLE_SELECT | issue lifecycle | (project-native) | Coarse pipeline state (Backlog / Active / Review / Done) |
| `structural_phase` | SINGLE_SELECT | `metadata.phase` | `germination | assimilation | completion` | Robert-Fritz creative phase (`structural_tension_chart_creation.spec.md`) |
| `tension_state` | SINGLE_SELECT | derived | n/a (computed) | `active | drifted | oscillating` — qualitative tension health |
| `direction` | SINGLE_SELECT | `metadata.pde.direction` | canonical `Direction` (UPPERCASE) | Medicine-Wheel quadrant: `EAST | SOUTH | WEST | NORTH` |
| `mmot_state` | SINGLE_SELECT | latest `metadata.mmotEvaluations[*].phase` | `acknowledge | analyze | update | recommit` | Self-evaluation phase per `mmot_evaluation_loop.spec.md` |
| `accountable_to` | TEXT or USER | `metadata.accountability.accountableEntity` | chart-level | Singular, non-delegatable accountability |
| `responsible_for` | TEXT[] or USER[] | `metadata.accountability.responsibleEntities` | action-step-level | Plural, delegatable responsibility |
| `recursion_depth` | NUMBER | `metadata.level` | telescoping hierarchy | 0 = master, n = sub-chart |
| `parent_tension` | TEXT (issue ref) or LINK | `metadata.parentChart` / `metadata.parentActionStep` | parent issue full ref | Upstream node for telescoping |
| `narrative_arc` | TEXT | latest `narrative_beat` summary or `narrative.description` | beat entity | Story-layer linkage |
| `pde_decomposition_id` | TEXT | `metadata.pde.decompositionId` | UUID | PDE provenance |
| `confidence` | NUMBER | `metadata.pde.confidence` or `metadata.plan.confidence` | 0–1 | Parse / extraction certainty |
| `implicit_intent` | BOOLEAN | `metadata.pde.implicitIntent` | bool | True when surfaced from hedging language |
| `plan_sync_state` | SINGLE_SELECT | `metadata.plan.syncState` | `synced | diverged | conflict` | coaia-planning bidirectional sync indicator |
| `source_system` | SINGLE_SELECT | `metadata.source.system` | `coaia-narrative | coaia-pde | coaia-planning | mcp-pde | manual | miadi` | Which tool wrote the entity |
| `due_date` | DATE | `metadata.dueDate` | ISO-8601 | Inherited / distributed due date |
| `session_id` | TEXT | `metadata.source.sessionId` or `pde_session.sessionId` | UUID | Trace back to STC session |
| `chart_jsonl_path` | TEXT | derived from `pde_session` | e.g. `.coaia/pde/<uuid>.jsonl` | Pointer back to local memory |

### 2.2 Relations (`Sub-issues` and link types)

| GH expression | STC relation | Meaning |
|---|---|---|
| `Sub-issues` (native) | `contains` | chart contains desired_outcome / current_reality / action_step |
| Linked-issues "blocks" / "blocked-by" | `creates_tension_with` (asymmetric) | current reality creates tension with desired outcome |
| Linked-issues "tracked-by" | `advances_toward` | sub-chart desired outcome → parent desired outcome |
| Comment cross-link `Closes`/`Refs` | `documents` (narrative beat → chart) | narrative or MMOT documenting the chart |
| `parent_tension` field | `parentChart` / `parentActionStep` | telescoping link |

The GitHub side never replaces relations; it **projects** them so that the
project view, queries, and webhooks can see them. Authoritative graph stays in
JSONL (`coaia-narrative`).

### 2.3 Constraints

- Fields are **structured runtime memory**, not free-form metadata. Single-
  select values must match the source enum exactly (case included).
- `direction` follows the canonical `Direction` type (`EAST|SOUTH|WEST|NORTH`)
  per the schema-evolution proposal. Lower-/title-case in upstream JSONL must
  be normalized before write.
- The Project never invents data the JSONL does not have. Sync is **JSONL →
  Project** for new entities; Project → JSONL is allowed only for fields the
  schema-evolution spec authorizes for human edit (`Status`, narrative
  comments, accountability assignments).

---

## 3. Boundary Table — Repository / Responsibility Split

Style follows kinship-hub: each repository is a "place" with a role and
responsibilities; relations between places are explicit. The table refuses to
invent ownership for repos whose source files I have not read in this session.

| Repository | Owns | Does **not** own | Anchored in |
|---|---|---|---|
| `jgwill/coaia-narrative` | canonical STC entity/relation schema, `EntityMetadata` typed sub-objects, JSONL on-disk format | provider runtime, GitHub API, UI | `schema-evolution-and-ecosystem-metadata.spec.md`, `coaia-github/README.md` |
| `jgwill/coaia-narrative` (subpackage `coaia-github`) | bidirectional bridge `STC JSONL ↔ GitHub Project fields`, MCP tools `sync_chart_to_project`, `sync_project_to_chart`, `create_issue_from_chart`, `link_chart_to_issue` | issue creation policy, repository governance | `coaia-github/README.md` |
| `jgwill/coaia-pde` | `DecompositionResult → Entity[]` mapping; `pde_session` header writer; `metadata.pde.*` producer | STC editing, planning, visualization | `pde-stc-session-lifecycle.spec.md`, `visualizer-planning-narrative-flow.spec.md` |
| `jgwill/coaia-planning` | plan markdown ↔ STC JSONL bidirectional sync (`sync_plan_to_chart`, `sync_chart_to_plan`); `metadata.plan.*` producer | GitHub bridge, runtime exec | `visualizer-planning-narrative-flow.spec.md` §6 |
| `jgwill/coaia-visualizer` | UI consumer of any STC JSONL; CLI `--memory-path`; provenance/Four-Directions/sync-state rendering | writing JSONL semantics, GitHub API, runtime exec | `coaia-visualizer/rispecs/README.md`, aspirational `pde-integration.spec.md` & `planning-integration.spec.md` |
| `jgwill/coaia-agent` | session lifecycle (decompose → import-stc → narrative → close); skill/MCP runtime; ports & launch model for narrative + visualizer; **first concrete runtime that could exercise the GitHub bridge end-to-end** | core schema, runtime boundary, GitHub API directly | `pde-stc-session-lifecycle.spec.md`, `visualizer-planning-narrative-flow.spec.md`, `prompt-skill-runtime.spec.md` (header-only here) |
| `jgwill/Miadi` (this worktree, `runtime/hermes-agent` boundary) | runtime bootstrap, task lifecycle, session continuity, provider dispatch shim, log/trace artifacts; thin Miadi adapter | orchestration recipes, schema, GitHub Project field shape | branch CLAUDE.md, `rispecs/miadi-code/miadi-agent/SPEC.md`, `contracts/01-launch-contract.spec.md` |
| `jgwill/miadi-orchestration-kit` (directional) | reusable orchestration plugins/recipes, parity rules across coding agents, provider-neutral workflow composition | runtime bootstrap, schema | branch CLAUDE.md "directional ownership"; OpenClaw study notes |
| `miadisabelle/workspace-openclaw` (study notes) | research-only; routing matrices, plugin gap contracts, read-only inspectors; **no live runtime** | live model dispatch, runtime mutation | `launch-manifest.md`, `plugin-gap-contracts.md` |
| `miadisabelle/hermes-project-worker` | standalone project orchestration engine using Hermes as a worker runtime; file-backed under `~/.hermes/projects/`; local HTTP API on `127.0.0.1:8765`; MCP server; webhooks | structural-tension schema, GitHub Projects field shape, visualization | `hermes-project-worker/README.md` |
| `miadisabelle/Sha8al-Command-Center` | tracker-driven local Electron command center; MCP namespace `mcp__talkstore__*`; canonical sub-agent roster (`explorer`, `researcher`, `auditor`, milestone-auditors); `docs/roadmap.md` parser | structural-tension schema, GitHub Projects field shape | `Sha8al-Command-Center/README.md` + `AGENTS.md` + `CLAUDE.md` |
| `miadisabelle/big-project-orchestrator` | Codex-native local-first skill for milestone-by-milestone execution; durable files under `.codex/orchestrator/` | runtime boundary, schema, GitHub Project | `big-project-orchestrator/README.md` + `SKILL.md` |

A KINSHIP.md update is **deferred** (see §10) so this proposal does not
unilaterally write relations into other repositories' kinship charters.

---

## 4. Candidate Repo Implications

All three candidate repositories were verified locally under
`/workspace/repos/miadisabelle/`. Their identities below are taken from their
own READMEs; nothing is inferred.

### 4.1 `miadisabelle/hermes-project-worker`

- Identity: standalone project orchestration engine; Hermes runs as a worker
  runtime, not the daemon. Owns queue, approvals, manager loop, API,
  webhooks. State lives under `~/.hermes/projects/`.
- Implication for the structural-tension Project: HPW is the **engine that
  could mutate project-state durably** when the structural-tension Project
  asks it to (e.g. "execute action step", "advance milestone"). It already
  speaks MCP and HTTP. It does **not** know STC vocabulary.
- Boundary it must respect: it does not own the schema. The bridge is
  `coaia-narrative/coaia-github` ↔ HPW (probably via MCP), not HPW ↔ GitHub
  directly for STC fields.
- Port note: HPW listens on `127.0.0.1:8765`. Does not collide with #18 ports
  `4421/4321/4422`.

### 4.2 `miadisabelle/Sha8al-Command-Center`

- Identity: Electron desktop tracker app + MCP server + CLI for milestone-
  driven project execution. Tracker JSON is the source of truth; `docs/
  roadmap.md` is parsed into tasks. MCP namespace is `mcp__talkstore__*`.
  Canonical sub-agent roster is durable.
- Implication: Sha8al is a **local mirror lens** of project state. It
  complements GitHub Projects (which are the cross-repo lens) and
  coaia-visualizer (which is the structural-tension lens). The three view the
  same atomic creative tensions through different perspectives.
- Boundary: Sha8al's tracker JSON does not become the canonical STC source
  of truth. The likely shape is: structural-tension Project (GitHub) is
  authoritative for cross-repo coordination; Sha8al renders a milestone view
  per project; coaia-visualizer renders the STC graph from JSONL. KINSHIP
  alignment between coaia-narrative ↔ Sha8al is **deferred**.

### 4.3 `miadisabelle/big-project-orchestrator`

- Identity: Codex skill (`SKILL.md`) for medium-to-large project loops.
  Durable files in `.codex/orchestrator/` (`new_requirements.md`,
  `current_requirements.md`, `todo.md`, `decisions.md`, `status.md`).
  Local-first; explicitly avoids external LLM providers.
- Implication: BPO is a **plan-loop runtime that pairs with one issue at a
  time**. In the structural-tension Project, BPO would be invoked when an
  issue's `recursion_depth` is high enough to deserve its own milestone loop.
  Its `.codex/orchestrator/` files are essentially a per-issue plan; coaia-
  planning's `sync_chart_to_plan` could write into them (deferred, §10).
- Boundary: BPO does not consume GitHub Project fields directly. The bridge
  is once again `coaia-github` (or, if the user prefers locality, `coaia-
  planning`).

### 4.4 Combined responsibility shape

A first-pass reading of the three is **not** "pick one", but:

- **HPW** = durable engine (executes work / approvals / queue).
- **Sha8al** = local milestone visualization lens.
- **BPO** = per-milestone plan loop skill.
- **GitHub Project (Asterion-candidate)** = cross-repository structural-
  tension memory tying these to coaia-narrative / coaia-visualizer.

This is a directional reading, supported by READMEs. Stronger commitments
require reading their issue/spec layers and is **deferred** (§10).

---

## 5. Phase 2 — Visualizer Proposal Tied to `jgwill/coaia-agent#18`

Anchor: `jgwill/coaia-agent#18` requires that `coaia-agent` runtime install
and launch `coaia-narrative` and `coaia-visualizer`, exposing visualizer ports
`4421:4321` and `4422:4422`, with envs `COAIAN_MF`, `COAIAV_PORT`,
`COAIAV_AUDIO_DIR`, and supporting either manual launch (`coaia-visualizer
-p 4422 -M <memory.jsonl>`) or auto-start.

### 5.1 What `/src/coaia-visualizer/rispecs/` needs in order to render Project fields

Net new (additive) rispec material — none of these are runtime code:

1. **`github-project-runtime-memory-visualization.spec.md`** *(proposed; new
   file, optional)* — defines:
   - a project-lens panel that pulls field values for a given `issue_number`
     and renders them as the same chart the visualizer renders from JSONL,
   - resolution rule: when both sources exist for the same `chartId`, JSONL
     is authoritative for graph; GitHub fields are authoritative for `Status`
     and `accountable_to`/`responsible_for` until `coaia-github` resolves the
     conflict.
2. **Extension to `pde-integration.spec.md`** — add a "Project source badge"
   row alongside the existing PDE/Plan source badges:

   | Source | Badge | Color | Trigger |
   |---|---|---|---|
   | PDE | `🔬 PDE` | amber | `pde_session` line present |
   | Plan | `📋 Plan` | violet | `metadata.plan.planId` present |
   | Project | `🪐 Project` | indigo | `metadata.source.system === 'coaia-github'` or issue ref linked |
   | Manual | `✍️ Manual` | slate | none of the above |

3. **Extension to `planning-integration.spec.md`** — sync indicator gains a
   GitHub-Project value: `synced | diverged | conflict | gh-only` so the user
   can see when an issue exists in the Project but no JSONL has been imported.
4. **Extension to `relation-graph-visualization.spec.md`** — accept an extra
   relation type `linked_to_issue` (target = `<owner>/<repo>#<num>`) so the
   relation graph can render cross-repo links without inventing semantics.

### 5.2 Visual representation

| Concept | Where it appears | What it surfaces |
|---|---|---|
| Project lens | top-level dropdown in visualizer header | which Project (e.g. `Asterion`) is currently bound |
| Issue node | chart card | `goal`, `current_reality`, `Status`, `direction` badge, `🪐 Project` source badge |
| Custom fields | chart detail side panel | full field model from §2.1 with provenance icons |
| Relations | existing relation graph | `contains`, `creates_tension_with`, `advances_toward`, `documents`, `linked_to_issue` |
| STC narrative progression | existing narrative-beat timeline panel | timeline ordered by `mmotEvaluations[*].timestamp` and beat appends |
| Telescoping | existing hierarchy view | `recursion_depth` shown numerically; `parent_tension` link rendered as breadcrumb |
| MMOT phase | direction-tinted ribbon along chart card | latest `mmot_state` |
| Multi-perspective | tab strip per chart | one tab per Project lens the issue participates in |

The visualizer never **writes** to GitHub. Writes go through `coaia-github`
MCP tools (which are the only thing entitled to mutate Project fields).

### 5.3 Connection diagram

```
                ┌──────────────────────────────────────────────┐
                │     GitHub Project: <Asterion-candidate>     │
                │   custom fields per §2.1; relations §2.2     │
                └───────▲─────────────────────────────▲────────┘
                        │ sync_chart_to_project        │ sync_project_to_chart
                        │ create_issue_from_chart      │ (read-only read for renders)
                        ▼                              │
            ┌────────────────────┐         ┌──────────────────────┐
            │  coaia-github      │◄───────▶│  coaia-narrative      │
            │ (MCP bridge)       │  JSONL  │  STC graph + memory   │
            └─────────▲──────────┘         └──────────▲────────────┘
                      │                               │
                      │              .coaia/pde/<uuid>.jsonl
                      │                               │
                      │           ┌───────────────────┴───────┐
                      │           │     coaia-visualizer       │
                      │           │  (CLI -p 4422 -M <jsonl>)  │
                      │           │  exposes 4422:4422,        │
                      │           │           4421:4321        │
                      │           └────────────────────────────┘
                      │
            ┌─────────┴───────────────────────────────────────┐
            │ coaia-agent runtime (issue #18 anchor)          │
            │ - Stage 1 decompose (mcp-pde)                   │
            │ - Stage 2 import-stc (coaia-pde) → JSONL        │
            │ - Stage 3a visualize (start coaia-visualizer)   │
            │ - Stage 3c narrative                            │
            │ - Stage 4 close → optional sync_chart_to_project│
            └─────────────────────────────────────────────────┘
```

---

## 6. Launch / Connection Model for `coaia-agent ↔ coaia-narrative ↔ coaia-visualizer`

Grounding: `pde-stc-session-lifecycle.spec.md`, `visualizer-planning-narrative-flow.spec.md`,
and the body of `jgwill/coaia-agent#18`.

### 6.1 Ports

| Outside (host) | Inside (container) | Service | Source |
|---|---|---|---|
| 4421 | 4321 | coaia-visualizer Next.js dev/prod web | issue #18 |
| 4422 | 4422 | coaia-visualizer MCP/API + audio | issue #18 |

These ports are **already chosen** by the issue body. Nothing in the candidate
repos collides (HPW uses `127.0.0.1:8765`).

### 6.2 Environment variables

| Env | Default | Meaning |
|---|---|---|
| `COAIAN_MF` | `<workdir>/.coaia/pde/<latest>.jsonl` | coaia-narrative memory file path (issue #18) |
| `COAIAV_PORT` | `4422` | visualizer port (issue #18) |
| `COAIAV_AUDIO_DIR` | `<workdir>/.coaia/audio/` | visualizer audio assets directory (issue #18) |
| `COAIAV_MEMORY_PATH` | `$COAIAN_MF` | visualizer CLI `--memory-path` resolver (`coaia-visualizer/rispecs/cli-mode.spec.md` reference) |
| `COAIA_OUTPUT_DIR` | `<workdir>/.coaia/plans/` | coaia-planning output dir for Path-B JSONL (`pde-stc-session-lifecycle.spec.md` §1.3 D-plan layout) |

### 6.3 Memory paths and artifacts

Per `pde-stc-session-lifecycle.spec.md` §2.2:

| Stage | Artifact | Path |
|---|---|---|
| 1 Decompose | `StoredDecomposition` JSON, MD | `.pde/<ts>--<uuid>/pde-<uuid>.{json,md}` |
| 2 Import STC | session JSONL (Path A) | `.coaia/pde/<session-uuid>.jsonl` |
| 3a Visualize | (read JSONL) | same |
| 3b Plan sync | plan JSONL (Path B) | `$COAIA_OUTPUT_DIR/<name>.jsonl` |
| 3c Narrative | appended beats | `.coaia/pde/<session-uuid>.jsonl` |
| 4 Close | session summary | `.pde/<ts>--<uuid>/session-summary.md` |
| (new) Project sync | sync log | `.coaia/pde/<session-uuid>.gh.log.jsonl` *(proposed; lives next to session)* |

### 6.4 Launch modes (both supported, default chosen)

| Mode | Trigger | Pros | Cons |
|---|---|---|---|
| **Manual** | operator runs `coaia-visualizer -p 4422 -M <memory.jsonl>` | explicit; debuggable | session not always observable |
| **Auto-start (recommended default after first slice ships)** | coaia-agent at Stage 2 close starts visualizer if `COAIAV_AUTOSTART=1` | matches issue #18 service framing | port already in use must be detected; agent must avoid re-launch |

Recommendation: ship manual launch first (smaller blast radius). Promote
auto-start to default once the bridge is exercised end-to-end on at least one
real session.

### 6.5 Process boundary

- coaia-agent **never** owns the visualizer process supervision long-term —
  it spawns or attaches; the visualizer is its own unit.
- coaia-agent **never** writes to GitHub Projects directly. It calls
  `coaia-github` MCP tools.
- coaia-narrative remains the schema authority and never speaks HTTP.

---

## 7. First Implementation Slice (3–7 concrete steps)

Each step is named with a RISE phase so the slice can be tracked through the
RISE methodology. None of these implement runtime code in **this** session;
they become near-term issues / PDEs.

1. **Specify** — Land this proposal as a rispec in
   `rispecs/miadi-code/miadi-agent/orchestration-proposals/` (this file).
   Open `jgwill/Miadi#250` thread comment pointing here. Open
   `jgwill/coaia-narrative` issue: "Adopt the GitHub Project field model
   from §2.1 in `coaia-github`". Reference `jgwill/coaia-agent#18` and
   `jgwill/coaia-narrative/rispecs/coaia-github/README.md`.
2. **Reverse-engineer** — In `coaia-narrative`, write a short discovery doc
   that lists the actual Amun project's existing custom fields and reconciles
   them with §2.1 of this proposal. Mark fields that already exist, fields
   that need creation, and fields that need renaming. Output: an updated
   `coaia-github/README.md` field table.
3. **Intent-extract** — In `coaia-agent`, decide via a focused PDE whether
   the first runtime to exercise the bridge is `coaia-agent` itself (most
   likely; matches CLAUDE.md "first concrete runtime") or `runtime/hermes-
   agent`. Decision criterion: which path has the shorter route from JSONL
   to a real `sync_chart_to_project` call.
4. **Specify** — Author `coaia-github`'s MCP tool contracts as a rispec in
   `/src/coaia-narrative/rispecs/coaia-github/`:
   `sync_chart_to_project.spec.md`, `sync_project_to_chart.spec.md`,
   `create_issue_from_chart.spec.md`, `link_chart_to_issue.spec.md`. Each
   spec lists exact GraphQL field IDs (read from the live Amun project, not
   guessed) and the §2.1 field map it implements. **Spec-only** — no
   implementation in this slice.
5. **Specify** — Open a coaia-visualizer rispec
   `github-project-runtime-memory-visualization.spec.md` (proposed in §5.1)
   that defines the project-lens panel, the `🪐 Project` source badge, and
   the `linked_to_issue` relation type. Mark dependent on (4).
6. **Export (smallest end-to-end slice)** — Run **one** real
   `coaia-agent` session against this branch's worktree:
   - Stage 1 decompose a small prompt (this proposal can serve as the
     prompt, recursively).
   - Stage 2 produce `.coaia/pde/<uuid>.jsonl`.
   - Stage 3a launch coaia-visualizer manually (`-p 4422 -M <jsonl>`); verify
     ports 4421/4422 expose the chart per issue #18.
   - Stage 3c append a closing narrative beat that says "field-model
     proposal exported".
   - **Do not** sync to GitHub yet; just confirm the local pipeline works.
7. **Reverse-engineer (last)** — After step 6, write a short MMOT
   acknowledge-analyze entry on what the live run revealed about the field
   model — feed it back into §2.1 before the first real `sync_chart_to_project`
   ever runs.

Steps 1, 4, and 5 are pure spec writes. Step 2 is grounded discovery. Step 3
is a small PDE. Step 6 is the smallest possible runtime exercise that does
not yet touch GitHub. Step 7 is the MMOT loop applied to the slice itself.

---

## 8. Ports / Env / Memory / Artifact Conventions (consolidated)

| Convention | Value | Source |
|---|---|---|
| Visualizer Web port | `4421:4321` | issue #18 |
| Visualizer MCP/API port | `4422:4422` | issue #18 |
| Memory file env | `COAIAN_MF` | issue #18 |
| Visualizer port env | `COAIAV_PORT` | issue #18 |
| Visualizer audio dir env | `COAIAV_AUDIO_DIR` | issue #18 |
| Plan output dir env | `COAIA_OUTPUT_DIR` | `pde-stc-session-lifecycle.spec.md` §1.3 |
| PDE folder | `.pde/<YYMMDDHHMI>--<uuid>/` | `pde-stc-session-lifecycle.spec.md` §1.1 |
| STC session JSONL | `.coaia/pde/<session-uuid>.jsonl` | `pde-stc-session-lifecycle.spec.md` §2.2 |
| Plan JSONL (Path B) | `$COAIA_OUTPUT_DIR/<name>.jsonl` | same |
| Session summary | `.pde/<ts>--<uuid>/session-summary.md` | `visualizer-planning-narrative-flow.spec.md` §8 |
| Project sync log (proposed) | `.coaia/pde/<session-uuid>.gh.log.jsonl` | this proposal §6.3 |
| Direction casing on write | UPPERCASE canonical `Direction` | `schema-evolution-and-ecosystem-metadata.spec.md` |
| Source-system enum | `coaia-narrative | coaia-pde | coaia-planning | mcp-pde | manual | miadi | coaia-github` | extended here for the bridge |

`coaia-github` is added to the `source.system` enum in this proposal because
the schema-evolution spec already lists `manual` and `miadi`; an entity
created by the GitHub bridge needs a distinct origin marker. This requires a
spec update upstream — listed as step 2 above.

---

## 9. Mapping: repo / issue / project / field / relation → STC, PDE, RISE, MMOT, OpenClaw, Hermes, Miadi-Agent, coaia-agent, coaia-narrative, coaia-visualizer

| Concept | Repository | Issue | Project | Field | Relation |
|---|---|---|---|---|---|
| **STC** chart | `jgwill/coaia-narrative` | one issue per chart (or per master chart in cross-repo views) | structural-tension Project | `goal`, `current_reality`, `structural_phase`, `tension_state`, `due_date`, `recursion_depth`, `parent_tension`, `chart_jsonl_path` | `contains`, `creates_tension_with`, `advances_toward`, `documents` |
| **PDE** decomposition | `jgwill/coaia-agent` (mcp-pde, coaia-pde) | one issue per PDE session (or referenced by `pde_decomposition_id`) | same Project, "PDE lens" filter | `pde_decomposition_id`, `direction`, `confidence`, `implicit_intent` | `documents` (PDE → chart), `synced_to_github` |
| **RISE** phase | any repo containing rispecs (`Miadi`, `coaia-narrative`, `coaia-agent`, `coaia-visualizer`) | rispec issues; spec-update issues | `RISE lens` view | `Status` (Reverse-engineer / Intent-extract / Specify / Export), `narrative_arc` | none new |
| **MMOT** evaluation | `jgwill/coaia-narrative` (entity metadata `mmotEvaluations`) | per-session evaluation issues; per-chart MMOT comments | `MMOT lens` view | `mmot_state`, `direction`, `narrative_arc` | `documents` |
| **OpenClaw** model routing | `miadisabelle/workspace-openclaw`, `jgwill/miadi-orchestration-kit` | research issues; routing-policy-simulator issues | `Routing lens` view | `source_system` (informational), `confidence` | none new (read-only research per launch-manifest stop conditions) |
| **Hermes** runtime | `jgwill/Miadi/runtime/hermes-agent`, `miadisabelle/hermes-project-worker` | runtime-boundary issues; HPW execution issues | runtime project lens | `accountable_to`, `responsible_for`, `Status` | `linked_to_issue` |
| **Miadi-Agent** | `jgwill/Miadi/runtime/hermes-agent` (current boundary) | `jgwill/Miadi#250`, `#252`, `#254`, `#258`, `#263`, `#264`, `#265` | structural-tension Project (this proposal lives in its scope) | full §2.1 | full §2.2 |
| **coaia-agent** | `jgwill/coaia-agent` | `#18` | same Project | full §2.1, plus `session_id`, `chart_jsonl_path` | full §2.2 |
| **coaia-narrative** | `jgwill/coaia-narrative` | schema issues; `coaia-github` issues | same Project | schema authority — produces field values | produces all relations |
| **coaia-visualizer** | `jgwill/coaia-visualizer` | rendering issues; aspirational integration specs | same Project, "Visualizer view" lens | reads all of §2.1 | renders all of §2.2 + proposed `linked_to_issue` |

---

## 10. Defer List

The following are **named** as out-of-scope for this proposal but recorded so
they don't get lost:

- **Picking the project codename** (`Asterion` vs `Mnemosyne` vs `HelixCore`
  vs other) — Echolune-derived; needs human choice and search-conflict check.
- **Updating KINSHIP.md** in `coaia-narrative`, `coaia-agent`, `coaia-
  visualizer`, `Miadi`, `hermes-project-worker`, `Sha8al-Command-Center`,
  `big-project-orchestrator` to reflect the structural-tension Project as a
  related hub. Per kinship-hub protocol, this requires user opt-in.
- **Live OpenClaw runtime control** — `plugin-gap-contracts.md` declares
  any mutation a stop condition. Bridge stays read-only until reauthorized.
- **A2A as a transport for the bridge** — branch CLAUDE.md keeps A2A as
  exploratory history. Do not assume A2A; the bridge is MCP + GraphQL.
- **Sacred-path / Tier-3 governance enforcement** at the GitHub Project
  level — `medicine-wheel-governance.spec.md` puts coaia-agent at Tier 3 as
  unentitled; promoting that to a Project-side gate is out of scope.
- **Sha8al ↔ structural-tension Project sync** — Sha8al's `mcp__talkstore__*`
  tracker has its own canonical state. A merge requires reading
  `talkstore-tracker.json` schema, which I have not done in this session.
- **HPW ↔ structural-tension Project execution** — HPW already has a queue
  and approvals model; integrating it as the executor for `Status: Active`
  cards needs `hermes-project-worker/src/` reading.
- **`big-project-orchestrator` `.codex/orchestrator/` ↔ coaia-planning** —
  attractive direction (BPO durable files mirror plan markdown), but needs
  the BPO `agents/` directory read first.
- **Renaming `runtime/hermes-agent` → `runtime/miadi-agent`** — branch
  CLAUDE.md prohibits renaming until the launch contract is stable. This
  proposal does not touch the boundary name.
- **Auto-creating issues from charts** — `create_issue_from_chart` is in the
  spec list (§7 step 4) but not in the first runnable slice (§7 step 6).
  Reason: cross-repo issue creation is irreversible and noisy; we want the
  read-only direction proven first.
- **Adopting `coaia-github` as the `source.system` enum value** in the
  schema-evolution spec — flagged in §8; PR against `coaia-narrative`
  schema-evolution rispec is part of step 1 / 4 follow-up.

---

## 11. Chronicle Seed (for a future `miadi-chronicle`)

> When the local rispec memory and the GitHub coordination surface stopped
> being two parallel descriptions of the same creative tension, the system
> changed character. Issues remained where work physically happens; their
> custom fields became living projections of structural state — desired
> outcome, current reality, structural phase, MMOT evaluation, Medicine-
> Wheel direction, telescoping depth — read from `coaia-narrative` JSONL,
> rendered by `coaia-visualizer`, and held cross-repository inside a single
> Project lens. `coaia-agent` ran a session end-to-end without writing to
> GitHub at all, and only after the local pipeline proved itself did the
> first `sync_chart_to_project` call land. The runtime stayed at
> `runtime/hermes-agent`; OpenClaw remained a directional composition and a
> read-only study; A2A stayed exploratory. What the structural-tension
> Project added was not orchestration of agents but coordination of
> tensions across repositories — the runtime executes, the Project
> orchestrates recursive creation. Naming the place came last; calling it
> by name was a ceremonial choice, not a technical one.

---

## 12. Final Review Checklist (per session constraints)

- [x] No runtime code added.
- [x] No commit, no push.
- [x] Changes intended to be left unstaged.
- [x] Proposal is additive — no existing rispec edited destructively.
- [x] RISE terms used verbatim (Reverse-engineer / Intent-extract / Specify / Export) in §7 and §9.
- [x] "Current Reality" and "Desired Outcome" used (not "Current Structural Reality").
- [x] "tension" used; "gap" appears only when quoting the source rispecs verbatim.
- [x] Repository references use the full `owner/repo` or `owner/repo#num` form.
- [x] Echolune-derived items flagged in source ledger and §1.4.
- [x] Candidate repo claims grounded in their own READMEs (`/workspace/repos/miadisabelle/{hermes-project-worker,Sha8al-Command-Center,big-project-orchestrator}`).
- [x] Uncertainty preserved via §10 defer list rather than invented relations.
