# Gas Town / BridgeMind Runtime Crosswalk for Miadi-Agent

**Issue:** `jgwill/Miadi#428`
**Status:** First-wave RISE crosswalk
**Purpose:** Preserve the useful runtime insight from Gas Town / BridgeMind without copying its vocabulary or making its runtime assumptions Miadi canon.

---

## Desired Outcome

Miadi-Agent gains a clearer runtime-orchestration and cockpit contract: it can learn from Gas Town-style worktree/session supervision and BridgeMind-style operator composition while keeping Miadi's own language, boundaries, and provider-neutral runtime path.

---

## Current Reality from #428

The issue review identifies several useful mechanisms:

- persistent agent state through worktrees / durable ledgers;
- hierarchy of supervision roles such as daemon, deacon, witness, and worker;
- mail / task-item style coordination between autonomous panes;
- TOML or formula-like workflow descriptions;
- a clear separation between orchestration layer and inference/runtime layer.

It also identifies limits:

- Claude Code is too central as the privileged runtime in the source system;
- naming such as Polecat, Convoy, Wasteland, and Seance is imaginative but not portable for Miadi collaborators;
- a Go-only core encourages shell-out integration rather than typed Node/Python library contracts;
- federation assumptions should not become a hidden governance dependency.

---

## Structural Tension

Miadi needs a runtime habitat where human and agent work can be resumed, inspected, and trusted. Gas Town / BridgeMind show good structural patterns for this, but adopting them wholesale would import external vocabulary, runtime defaults, and governance assumptions.

The productive move is therefore a **translation layer**, not a copy.

---

## Translation Table

| External pattern | Miadi interpretation | Miadi-owned contract surface |
| --- | --- | --- |
| Persistent worktree / hook state | Durable session and artifact lineage | `rispecs/miadi-code/miadi-agent/contracts/*`, Tide session store |
| Mayor / Deacon / Witness hierarchy | Orchestrator, supervisor, observer/interpreter roles | `packages/hooks-core`, Miadi-Agent orchestration contract |
| Mail / nudge / task bus | A2A/IA2A-style envelope or issue/PDE work item | `packages/a2a-contracts`, `rispecs/a2a/`, PDE specs |
| Formula / molecule workflow | Explicit task graph or launch preset | Miadi-Agent launch contract, ACP preset contract |
| Claude Code default runtime | One supported provider, not the runtime identity | provider-neutral runtime boundary under `runtime/hermes-agent` / Miadi-Agent |
| Cockpit / operator composition | WorkspaceCockpit as runtime truth projection | future `06-workspace-cockpit-runtime-composition-contract.spec.md` |

---

## What Miadi Should Adopt

1. **Durable agent identity separate from transient sessions.** A worker may restart, but its trace, artifacts, and responsibility should remain inspectable.
2. **A supervision ladder.** Distinguish runtime health, task progress, issue/PDE interpretation, and human escalation instead of making one agent do all roles.
3. **Workflow descriptions as artifacts.** Task graphs and launch presets should be files that can be reviewed, committed, and re-run.
4. **Cockpit as composition, not dashboard.** The operator surface should project runtime truth: sessions, layouts, breadcrumbs, approvals, focus, and provider boundary.
5. **Provider neutrality.** Claude Code can be a lane; it must not become the conceptual definition of Miadi-Agent.

---

## What Miadi Should Not Copy

- Do not import external role names as Miadi canon unless they are deliberately translated.
- Do not assume Claude Code is the privileged or only autonomous runtime.
- Do not hide critical coordination in untyped terminal nudges when a schema/contract can carry it.
- Do not couple federation to one external platform before Miadi's data/governance boundary is explicit.
- Do not turn BridgeMind visual inspiration into implementation scope before the runtime contract exists.

---

## RISE Export: Next Contract Slice

The implementation-facing spec is now the sixth Miadi-Agent contract:

`rispecs/miadi-code/miadi-agent/contracts/06-workspace-cockpit-runtime-composition-contract.spec.md`

It defines:

- workspace registry inputs;
- named sessions and resume handles;
- layout/preset artifacts;
- breadcrumbs and focus state;
- provider/runtime boundary display;
- approval and safety gates;
- relation to Tide runtime truth and Hermes Navigator surfaces.

This keeps BridgeMind as a spark while making WorkspaceCockpit a Miadi-owned contract.

---

## Acceptance Criteria

A future cockpit/runtime wave satisfies this crosswalk when:

- [ ] the cockpit contract names owned Miadi terms instead of importing Gas Town vocabulary;
- [ ] runtime/provider boundaries are visible in the operator surface;
- [ ] workflow/session artifacts are file-backed or schema-backed;
- [ ] Tide/IronSilk remains the runtime truth source where appropriate;
- [ ] Miadi-Agent carries the product/contract boundary;
- [ ] issue `#428` remains linked as inspiration and limitation evidence, not implementation authority.
