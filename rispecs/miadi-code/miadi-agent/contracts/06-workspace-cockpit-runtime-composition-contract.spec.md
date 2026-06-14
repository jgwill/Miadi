# WorkspaceCockpit Runtime Composition Contract

**Status:** Proposed next contract, first drafted from Episode 033 and `jgwill/Miadi#428`
**Contract slot:** `06` in Miadi-Agent phase-1 contracts
**Related anchors:** `jgwill/Miadi#250`, `jgwill/Miadi#265`, `jgwill/Miadi#428`
**Grounding:** `../../../rise-operating-surface/01-gastown-bridgemind-runtime-crosswalk-428.md`, `../../../rise-operating-surface/00-rise-framework-operating-contract.spec.md`, Tide runtime specs

---

## Desired Outcome

WorkspaceCockpit becomes the Miadi-owned runtime habitat where an operator can compose, resume, inspect, and trust work across sessions without copying BridgeMind/Gas Town vocabulary or making any one agent provider the hidden runtime.

The cockpit is not a dashboard of panes. It is a projection of runtime truth.

---

## Current Reality

- Miadi-Agent contracts already define launch, orchestration, responsibility, ACP session presets, and Copilot payload preparation.
- Tide / IronSilk surfaces carry runtime truth for named sessions, focus, daemon lifecycle, and operator UI evidence.
- Hermes Navigator and ACP work point toward editor/operator surfaces, but they do not yet define a unified cockpit composition contract.
- Issue `#428` identifies useful external patterns: durable worktree state, role supervision, mail/task buses, formula workflows, and orchestration/runtime separation.
- The same issue warns that external vocabulary, Claude-default assumptions, and Go/DoltHub coupling should not become Miadi canon.

---

## Structural Tension

Miadi needs an operator room where agent work is visible and resumable. Existing runtime/package work already has pieces of that room, but without a composition contract each surface can become another isolated pane, dashboard, or provider-specific wrapper.

The natural progression is to define WorkspaceCockpit as a contract over existing runtime truth before building a visual surface.

---

## Ownership Boundary

| Owner | Owns | Does not own |
| --- | --- | --- |
| Miadi platform / Miadi-Agent | cockpit contract, workspace registry interpretation, provider policy, artifact routing, issue/PDE linkage | provider internals, raw terminal state as source of truth |
| Tide / IronSilk runtime | named sessions, daemon/socket truth, focus/breadcrumb state, runtime health | product naming, Miadi governance decisions |
| Hermes Navigator / editor surfaces | review/projection surfaces, operator affordances, ACP-facing interaction | canonical runtime state if it is not emitted by runtime contracts |
| Provider lanes (Claude, Copilot, Gemini, Hermes) | task execution inside a bounded session | becoming the conceptual definition of Miadi-Agent |
| External inspirations | evidence and patterns | vocabulary authority, implementation authority |

---

## Required Cockpit Inputs

A WorkspaceCockpit implementation needs these inputs as file-backed or schema-backed artifacts:

1. **Workspace registry** — known repos, package roots, runtime roots, and evidence-only paths.
2. **Named sessions** — session IDs, provider, purpose, status, resume handle, and last verified artifact.
3. **Layout / preset artifacts** — reusable cockpit layouts, editor presets, or launch bundles.
4. **Breadcrumbs and focus state** — what the operator or agent is currently working on and why.
5. **Provider/runtime boundary display** — which lane is doing work and which runtime contract contains it.
6. **Approval and safety gates** — when human permission is required, including billing, destructive git operations, secrets, and external publishing.
7. **Issue/PDE/chronicle lineage** — why the work exists and where its story/commit/issue traces live.

---

## Minimal Data Shape

The normative v1 draft lives beside this contract:

- schema: `schemas/workspace-cockpit.v1.schema.json`
- fixture: `fixtures/workspace-cockpit.v1.example.json`

The inline object below is a readable summary of the schema, not a replacement for validation.

```json
{
  "workspace_id": "miadi-agent-runtime",
  "schema_version": "workspace-cockpit.v1",
  "source": "miadi-agent.contracts.workspace-cockpit.v1",
  "runtime_truth": {
    "provider": "tide|hermes|claude-code|copilot|gemini|other",
    "session_id": "string",
    "resume_handle": "string|null",
    "status": "idle|working|blocked|needs-human|complete"
  },
  "operator_projection": {
    "layout": "string",
    "focus": "string",
    "breadcrumbs": ["string"],
    "visible_boundaries": ["runtime", "provider", "repo", "issue"]
  },
  "lineage": {
    "issues": ["jgwill/Miadi#428"],
    "pde_paths": [],
    "chronicle_refs": [],
    "artifacts": []
  },
  "gates": {
    "requires_human": false,
    "reason": null
  }
}
```

This shape is intentionally minimal. Package-specific schemas can refine it later, but they should not remove the v1 separation between runtime truth, operator projection, lineage, and safety gates.

---

## Acceptance Criteria

- [ ] The cockpit displays session/runtime state from a named runtime truth source, not from screen-scraped vibes alone.
- [ ] Provider identity is visible and separate from Miadi-Agent identity.
- [ ] Workspace registry entries distinguish writable repo roots from read-only evidence roots.
- [ ] Layout/preset artifacts can be reviewed and committed.
- [ ] Approval gates are explicit and cannot be hidden by a pretty UI.
- [ ] Issue/PDE/chronicle lineage is visible for each substantial session.
- [ ] External inspiration is translated into Miadi terms; no Gas Town / BridgeMind vocabulary is imported as default canon.

---

## Verification Path

For a docs/spec pass:

```bash
git diff --check -- rispecs/rise-operating-surface rispecs/miadi-code/miadi-agent/contracts
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null
```

For a future implementation pass:

- validate the fixture and any emitted cockpit payloads against `schemas/workspace-cockpit.v1.schema.json`;
- prove one named session can be opened, resumed, and displayed;
- prove a provider boundary is visible for at least two provider lanes;
- verify issue/PDE lineage survives a session restart.

---

## Next Smallest Action

Use the new `workspace-cockpit.v1` schema and fixture as the review gate for the first implementation slice. The next implementation decision is whether WorkspaceCockpit belongs first in `packages/tide`, a Miadi-Agent adapter package, or a Hermes Navigator projection surface.
