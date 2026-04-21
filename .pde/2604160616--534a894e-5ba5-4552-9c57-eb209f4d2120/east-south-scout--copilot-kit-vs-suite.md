# 🌅 EAST / 🔥 SOUTH Scout — Miadi Copilot Orchestration Kit vs Suite

> **PDE session:** `534a894e-5ba5-4552-9c57-eb209f4d2120`
> **Study source:** `/workspace/repos/miadisabelle/mia-awesome-copilot/agents/`
> **Strategic context:** Milestone 2 EPIC — "A mature, self-orchestrating Miadi platform where agents, skills, and plugins compose coherently across runtime contexts — enabling creative work to flow from private experimentation to public reusability through RISE-guided structure."

---

## 0. Scout Frame

The `mia-awesome-copilot` agents directory contains **~160+ agent files** spanning 4 runtime surfaces (VS Code Copilot, CLI, multi-agent orchestration, MCP-integrated). Two internal orchestration suites stand out as structural precedent:

| Suite | Plugin | Orchestrator | Pattern |
|---|---|---|---|
| **GEM Team** | `gem-team` | `gem-orchestrator.agent.md` | Phase-routed, never self-implements |
| **RUG** | *(standalone)* | `rug-orchestrator.agent.md` | Pure-delegate, "Repeat Until Good" |

Both enforce the same cardinal rule: **the orchestrator never executes — it routes**. This is the pattern to inherit and Miadi-specialize.

---

## 1. Miadi-Native Copilot Orchestration Kit

**Boundary definition:** Lives inside `.github/` and Copilot CLI runtime. Installable as a `plugin.json`-packaged unit. Scoped to a single session-repository pair.

### 1a. Agent Patterns to Port

These agents from `mia-awesome-copilot` belong in the Miadi Copilot Kit, **adapted to PDE-loop awareness and RISE-guided structure**:

| Source Agent | Miadi Kit Variant | Rationale |
|---|---|---|
| `gem-orchestrator.agent.md` | `miadi-copilot-orchestrator` | PDE-loop-aware routing: reads `.pde/<uuid>.md`, detects phase (EAST/SOUTH/WEST/NORTH), delegates accordingly |
| `gem-researcher.agent.md` | `miadi-scout-east` + `miadi-scout-south` | Decomposed into directional scouts; EAST = vision validation, SOUTH = analysis/precedent |
| `gem-planner.agent.md` + `task-planner.agent.md` | `miadi-rise-planner` | RISE-guided plan (Reverse-engineer → Intent-extract → Specify → Export); writes to `.copilot-tracking/` |
| `gem-reviewer.agent.md` | `miadi-code-review` | Security + PRD/RISpec compliance; gates each NORTH wave |
| `gem-critic.agent.md` | `miadi-critic` | Assumption-challenger before plans promote to RISpec |
| `gem-implementer.agent.md` | `miadi-implementer` | TDD Red→Green→Refactor, respects YAGNI, cites `jgwill/Miadi#N` in commits |
| `gem-debugger.agent.md` | `miadi-debugger` | Root-cause first; four-phase investigation before any fix |
| `one-shot-feature-issue-planner.agent.md` | `miadi-issue-author` | Structural 5-question issue authoring (Context/Desired State/Action Steps/Structural Tension/Related) |
| `specification.agent.md` | `miadi-spec-writer` | Produces RISpec-formatted specs in `rispecs/`; front-matter drives machine-readability |
| `repo-architect.agent.md` | `miadi-repo-architect` | Bootstraps `.github/` + `.pde/` + `rispecs/` folder hierarchy on repo init |
| `agent-governance-reviewer.agent.md` | `miadi-governance-scout` | Policy audit over agent-to-agent delegation chains; trust boundary enforcement |
| `tdd-red.agent.md`, `tdd-green.agent.md`, `tdd-refactor.agent.md` | Keep as-is | Already GitHub-issue-integrated; add `Ref: jgwill/Miadi#N` commit trailer requirement |
| `context-architect.agent.md` | `miadi-context-map` | Pre-change context mapping; prevents unintended ripple across workstreams |
| `doublecheck.agent.md` | `miadi-verify` | Three-layer verification (self-audit, source, adversarial) before oracle validation |

### 1b. What the Kit is NOT Responsible For

- Cross-repo STC routing
- 1500s sleep-validation loop management
- MINO session close ceremonies
- Multi-runtime agent spawning (Gemini / Claude / Codex delegation)

---

## 2. Miadi Orchestration Suite — One Layer Up

**Boundary definition:** Runtime-agnostic coordinator. Operates across Copilot CLI, Gemini CLI, Claude Code, and MCP surfaces. Manages the **metabolic cycle** (intake → sense-making → placement → promotion → execution → return).

### 2a. What Belongs Here

| Concern | Suite Component | Source Pattern |
|---|---|---|
| **PDE loop steering** | Session orchestrator (AGENTS.md / `pde-534a894e-*.md` mandate) | `rug-orchestrator` + Miadi AGENTS.md hard rules |
| **Sleep-validation loops** | 10 × 1500s watchdog; wakes, diffs `.pde/`, spawns subagent team | Miadi PDE session AGENTS.md §4 |
| **Cross-repo STC routing** | `stcbot` / milestone routing; separates repo-level from milestone-level | PDE EAST §"repo-level vs milestone-level" |
| **Multi-agent spawn management** | Spawns `claude-opus-4.6` team (Scout / Implementer / Reviewer / Reviser / Validator) | Miadi PDE AGENTS.md §3 |
| **Webhook replay & oracle** | `webhook-replay-fixtures/` + `validation-checklist.md` | PDE session companion files |
| **Session chronicle** | `tushell-session-chronicle`, `mia-miette-session-perspective` | Existing skills |
| **MINO close ceremony** | Session close, memory distillation, MEMORY.md update | Miadi AGENTS.md |
| **Ecology navigation** | ECOLOGY.md layer traversal; respects kinship boundaries | ECOLOGY.md + KINSHIP.md |
| **PDE → STC pipeline** | `mcp-pde` → `coaia-pde` → `.coaia/pde/<uuid>.jsonl` | AGENTS.md §PDE → STC Pipeline |

### 2b. Suite Agents NOT in the Copilot Kit

| Agent / Skill | Layer | Why Not in Kit |
|---|---|---|
| `rise-pde-session-multi-agents-v2` | Suite | Orchestrates across multiple runtimes; Copilot CLI is one channel |
| `copilot-miadi-session-orchestrator` | Suite | Inherits phase discipline from above; bridges Claws → Miadi |
| `pde-review-companion` | Suite | Operates during 25-min human review window; not Copilot-native |
| `mia-miette-session-perspective` | Suite | Post-session reflection; runs after main session closes |
| `tushell-session-chronicle` | Suite | Session narrative; runs after, not during |

---

## 3. Agents vs Skills vs Plugin Surfaces

### Agents (role-bound, delegated, stateless)

> **Rule:** An agent = a defined role with constrained tools and clear output format. Never accumulates session state.

| Agent | Role Boundary |
|---|---|
| `miadi-copilot-orchestrator` | Routes only; never implements; reads PDE, delegates all phases |
| `miadi-scout-east` / `miadi-scout-south` | Read-only research; produce structured findings JSON |
| `miadi-rise-planner` | Plan only; outputs `plan.yaml` + `.copilot-tracking/` files |
| `miadi-implementer` | TDD code only; no review of own work |
| `miadi-code-review` | Read-only security + spec compliance audit |
| `miadi-issue-author` | One-shot; no follow-up questions; produces GitHub issue draft |
| `miadi-spec-writer` | Writes `rispecs/spec-*.md`; no implementation |

### Skills (reusable bundles, installable assets)

> **Rule:** A skill = SKILL.md + bundled assets (scripts, templates, data). Loaded by an agent or invoked directly.

| Skill (existing or proposed) | Content |
|---|---|
| `structural-issue-authoring` | 5-question template, section scaffolding script |
| `pde-review-companion` | Review checklist, PDE diff reader, clock guard |
| `rise-framework` | `llms-rise-framework.txt` bundle, phase checklists |
| `miadi-commit-discipline` | Commit message template, `git diff --cached` validation script |
| `rispec-scaffold` | RISpec front-matter template, folder bootstrap script |
| `oracle-validator` | Oracle block runner, pass/fail pattern matcher |
| `context-engineering` | Multi-file dependency map generator (already exists as plugin) |

### Plugin Surfaces (composable, installable units)

> **Rule:** A plugin = `plugin.json` declaring agents + commands + skills. Discoverable via Copilot CLI marketplace.

| Plugin | Agents | Skills | Target Runtime |
|---|---|---|---|
| `miadi-copilot-kit` *(proposed)* | orchestrator, scout-east, scout-south, rise-planner, implementer, reviewer, critic, issue-author | rise-framework, structural-issue-authoring, commit-discipline | Copilot CLI |
| `miadi-tdd-suite` | tdd-red, tdd-green, tdd-refactor | oracle-validator | Copilot CLI + VS Code |
| `miadi-spec-tools` | spec-writer, repo-architect, context-map | rispec-scaffold, context-engineering | Copilot CLI + VS Code |
| `gem-team` *(upstream, adapt)* | Full gem-* suite | — | VS Code Copilot |

---

## 4. Runtime Context Mapping

| Runtime | Surface | Kit Components Active |
|---|---|---|
| **Copilot CLI** (main session) | Orchestrator + Scout agents | `miadi-copilot-orchestrator` reads PDE, routes to subagents; `miadi-scout-east/south` produce findings |
| **Copilot CLI** (subagent) | Implementer / Reviewer / Reviser / Validator | `general-purpose` model = `claude-opus-4.6`; spawned per wave |
| **PDE loop steering** | Suite watchdog (1500s sleep loop) | Reads `.pde/<uuid>.md` diff; spawns subagent team on change; ticks checklist |
| **Review companion window** | 25-min human review | `pde-review-companion` skill active; human edits `.pde/` markdown; orchestrator wakes to diffs |
| **VS Code Copilot** | Plugin surface | `miadi-copilot-kit` plugin installable; agents invocable via `@miadi-orchestrator` |
| **Hooks** | Pre-commit / post-push | `miadi-commit-discipline` skill: validates staging, enforces `Ref: owner/repo#N` trailer |
| **Agentic Workflows (gh aw)** | GitHub Actions | `gem-devops` pattern + oracle validator; runs CI oracle, surfaces failures to PDE |

---

## 5. Implementation Target List — Concrete Next Steps

Priority ordered for Milestone 2.

### P0 — Unblock the Kit Boundary

| # | Target | Source to Adapt | Output |
|---|---|---|---|
| P0-1 | Define `miadi-copilot-kit/plugin.json` skeleton | `gem-team` plugin manifest | `plugins/miadi-copilot-kit/.github/plugin/plugin.json` |
| P0-2 | Write `miadi-copilot-orchestrator.agent.md` | `gem-orchestrator.agent.md` + Miadi PDE AGENTS.md | PDE-loop-aware routing: reads EAST/SOUTH/WEST/NORTH phase from `.pde/` |
| P0-3 | Write `miadi-scout-east.agent.md` + `miadi-scout-south.agent.md` | `gem-researcher.agent.md` | Directional findings; structured JSON output (findings per direction) |

### P1 — Core Execution Chain

| # | Target | Source to Adapt | Output |
|---|---|---|---|
| P1-1 | Write `miadi-rise-planner.agent.md` | `gem-planner.agent.md` + `task-planner.agent.md` | RISE-phased plan; writes `plan.yaml` + `.copilot-tracking/` |
| P1-2 | Write `miadi-implementer.agent.md` | `gem-implementer.agent.md` | TDD + `Ref: owner/repo#N` commit trailer enforced |
| P1-3 | Write `miadi-code-review.agent.md` | `gem-reviewer.agent.md` | Security + RISpec compliance; wave gate |
| P1-4 | Create `skills/miadi-commit-discipline/SKILL.md` | Miadi PDE AGENTS.md §commit discipline | Script: `git diff --cached --name-only` validator; trailer injector |

### P2 — Spec and Issue Authoring

| # | Target | Source to Adapt | Output |
|---|---|---|---|
| P2-1 | Write `miadi-issue-author.agent.md` | `one-shot-feature-issue-planner.agent.md` | 5-question structural template; no follow-up; `owner/repo#N` refs |
| P2-2 | Write `miadi-spec-writer.agent.md` | `specification.agent.md` | Writes `rispecs/spec-*.md`; RISE-export front-matter |
| P2-3 | Create `skills/rispec-scaffold/SKILL.md` | Miadi RISpec conventions | Template + `npm run skill:create`-equivalent bootstrap |

### P3 — Suite Boundary Formalization

| # | Target | Source to Adapt | Output |
|---|---|---|---|
| P3-1 | Write `miadi-suite-orchestrator.agent.md` | `rug-orchestrator.agent.md` + Miadi PDE AGENTS.md | Suite-level only; spawns kit agents; manages 1500s loops |
| P3-2 | Formalize `plugins/miadi-tdd-suite/plugin.json` | `tdd-red/green/refactor` + `oracle-validator` skill | Composable TDD surface |
| P3-3 | Document kit/suite boundary in `PLATFORM-NEEDS.md` | Existing PLATFORM-NEEDS.md catalog | Crisp one-page boundary diagram (Kit = per-session, Suite = cross-runtime) |

### P4 — Governance

| # | Target | Source to Adapt | Output |
|---|---|---|---|
| P4-1 | Write `miadi-governance-scout.agent.md` | `agent-governance-reviewer.agent.md` | Trust boundary audit for agent delegation chains |
| P4-2 | Create `hooks/miadi-commit-gate/hooks.json` | Miadi commit discipline | Pre-commit hook: blocks commit if no issue ref + no `git diff --cached` check |

---

## 6. Key Structural Tensions to Resolve

1. **Kit autonomy vs Suite oversight** — the Copilot Kit can operate standalone (per-repo session), but the Suite must be able to inject PDE updates mid-session. Define the `.pde/` polling contract explicitly.

2. **gem-orchestrator's `disable-model-invocation: true`** — this is the pattern to enforce in `miadi-copilot-orchestrator`. It prevents the orchestrator from responding without routing, which is critical for loop fidelity.

3. **Skills as cross-plugin shareable units** — `rispec-scaffold` and `commit-discipline` should live as first-class skills discoverable independently of any plugin, following the `agentskills.io/specification` pattern.

4. **Plugin surface vs workflow surface** — distinguish: plugins install into runtime (CLI / VS Code); workflows (`gh aw`) run in GitHub Actions CI. `oracle-validator` needs both surfaces — as a skill (kit) and as a workflow step (Actions).

---

*Scout artifact — EAST/SOUTH angles. WEST (risk/blockers) and NORTH (implementation) to follow as separate passes.*
