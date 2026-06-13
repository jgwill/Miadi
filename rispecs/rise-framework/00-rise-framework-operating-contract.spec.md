# RISE Framework Operating Contract

**Status:** First-wave hardening for `jgwill/Miadi#428`
**Canonical source:** `/workspace/repos/jgwill/llms-txt/llms-rise-framework.txt`
**Local scope:** Miadi runtime, package, cockpit, and agent-orchestration specifications
**Related anchors:** `jgwill/Miadi#250`, `jgwill/Miadi#265`, `jgwill/Miadi#428`

---

## Desired Outcome

Agents and developers can apply RISE in this repo without guessing whether they are writing an aspiration, a runtime contract, a package checklist, or an implementation plan.

A useful RISE pass should leave behind a spec artifact that answers:

1. What result is Miadi trying to create?
2. What current repo reality proves the need and constrains the shape?
3. What structural tension is being resolved?
4. Which package, runtime, adapter, or operator surface owns the next action?
5. How will the next agent verify that the spec was actually applied?

---

## Current Reality

The repo already contains many RISE and rispec surfaces:

- the global RISE framework source in `llms-txt`;
- legacy and active rispecs under `rispecs/`;
- Miadi-Agent runtime contracts under `rispecs/miadi-code/miadi-agent/contracts/`;
- Tide runtime evidence under `rispecs/tide-runtime/` and `packages/tide/`;
- A2A and hooks package contracts under `rispecs/a2a/`, `packages/a2a-contracts/`, and `packages/hooks-core/`;
- local skill guidance such as `skills/software-development/miadi-python-typescript-parity-rise/SKILL.md`.

The inconsistency is not lack of RISE material. The inconsistency is that the route from framework language to concrete package/runtime work is scattered.

---

## Structural Tension

### Tension 1 — Creative orientation vs. operational ambiguity

RISE asks agents to preserve desired outcomes and beloved qualities. Runtime work also needs exact ownership, schemas, commands, and acceptance criteria. If the spec remains only inspirational, implementation agents cannot safely act on it.

### Tension 2 — Framework authority vs. repo-local application

`llms-rise-framework.txt` is the conceptual authority. This repo still needs a local operating surface that says where to write, what to update, and how to verify package/runtime consequences.

### Tension 3 — Runtime inspiration vs. runtime adoption

Issue `#428` shows Gas Town / BridgeMind patterns are useful evidence for cockpit and agent orchestration. They should influence Miadi's runtime contracts without importing opaque vocabulary or making Claude Code/Gas Town the hidden default runtime.

---

## Operating Modes

Choose one mode before editing.

| Mode | Use when | Required output |
| --- | --- | --- |
| **Archaeology** | Reverse-engineering an existing prototype, package, or external system | Beloved qualities, useful mechanisms, anti-copy boundaries |
| **Boundary** | Deciding where a runtime/package/adapter lives | Ownership table, in/out scope, upgrade path |
| **Parity** | Python, TypeScript, CLI, package, or runtime surfaces overlap | Parity decision and reverse-parity targets |
| **Runtime contract** | Agent launch/session/provider/cockpit behavior changes | Envelope/schema/lifecycle states, logs/artifacts, safety path |
| **Export** | Turning RISE language into implementation work | Changed paths, acceptance criteria, validation commands |

If a task spans several modes, write the mode order explicitly. Do not blend all modes into one essay.

---

## Required Spec Shape

Every new or revised Miadi RISE spec SHOULD include these sections:

1. **Status / Anchors** — issue numbers, source artifacts, current branch or package surface.
2. **Desired Outcome** — one concrete result, not a list of problems.
3. **Current Reality** — repo-grounded facts and paths.
4. **Structural Tension** — why the current shape naturally pressures a change.
5. **Operating Mode** — archaeology, boundary, parity, runtime contract, export, or ordered mix.
6. **Ownership Boundary** — what Miadi owns, what the runtime/package/provider owns, and what remains read-only evidence.
7. **Acceptance Criteria** — observable conditions for done.
8. **Verification Path** — cheapest command or review path, even for docs-only changes.
9. **Next Smallest Action** — one scoped action a future agent can take without reinterpreting the whole framework.

---

## Vocabulary Standardization

Use these terms consistently:

| Prefer | Avoid / clarify | Reason |
| --- | --- | --- |
| **Desired Outcome** | Desired Structural State, vague Desired State | Outcome keeps RISE pointed at creation, not static comparison. |
| **Current Reality** | Problem list only | Reality includes existing assets, constraints, and proofs. |
| **Structural Tension** | Pain points, blockers, vibes | Tension names the productive pressure between outcome and reality. |
| **Natural Progression** | Forced roadmap | RISE should show why the next step follows from the structure. |
| **Acceptance Criteria** | Inspirational conclusion | Future agents need observable done conditions. |
| **Verification Path** | Trust the narrative | Specs must be checkable against repo state or package behavior. |

---

## Applying RISE to Packages and Runtime Work

When touching package or runtime surfaces, add a concrete mapping:

| Surface | What to name in the spec |
| --- | --- |
| `packages/tide` / Tide runtime | session lifecycle, daemon/socket boundary, scene/context state, CLI command surface |
| `packages/hooks-core` | event schema authority, observer/interpreter responsibilities, hook safety limits |
| `packages/a2a-contracts` | message/envelope schema authority, ack/result/error semantics |
| `rispecs/miadi-code/miadi-agent/contracts` | Miadi-Agent launch/session/provider/cockpit ownership contracts |
| `rispecs/hermes-agent-runtime` | runtime boundary, fork/submodule policy, adapter surface |
| `rispecs/tide-runtime/deep-dive-review` | evidence snapshots and promotion checklists, not necessarily current canon |

A RISE spec that mentions a package but does not name the package's owned contract surface is incomplete.

---

## Acceptance Criteria for a RISE Hardening Change

A hardening pass is acceptable when:

- [ ] It identifies the canonical source and local owning spec family.
- [ ] It standardizes Desired Outcome / Current Reality / Structural Tension language.
- [ ] It names at least one concrete runtime, package, adapter, or operator surface affected.
- [ ] It distinguishes inspiration/evidence from owned implementation.
- [ ] It adds or updates an index so the next agent can find the artifact.
- [ ] It includes a cheap verification path such as `git diff --check`, schema validation, package tests, or a targeted documentation review.

---

## Next Smallest Action

For the next wave, promote this operating contract into a reusable checklist in the agent instructions (`AGENTS.md` / `CLAUDE.md`) or into a package-local RISE template, then run it against one real implementation slice: the WorkspaceCockpit runtime-composition contract suggested by Episode 033 and the Tide cockpit evidence.
