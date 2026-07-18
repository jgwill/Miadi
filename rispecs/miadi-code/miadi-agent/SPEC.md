# Miadi-Agent Runtime RISE Specification

**Version**: 1.1  
**Document ID**: miadi-agent-runtime-rise-spec-v1.1  
**Status**: Active (boundary populated and daemon live since ep141 — `jgwill/Miadi#493`)  
**Target Boundary**: `./runtime/hermes-agent`  
**Working Name**: `miadi-agent`

---

## Core Creative Intent

Miadi-Agent is the execution runtime that lets Miadi operate as a living, conversational service rather than only a CLI or web application. It is the forked Hermes-agent runtime that will live inside the Miadi server/service boundary and act as the agentic counterpart to the existing Miadi-Code tooling.

The intent is not merely to duplicate an old agent folder. The intent is to create a **stable runtime layer** that can:
- converse with the user inside the Miadi space
- execute delegated work reliably
- preserve continuity across sessions
- match, at minimum, the capabilities already proven in Miadi-Code
- remain replaceable as a forked runtime boundary rather than becoming tangled in app code

---

## Related Specifications

| Specification | Path | Relationship |
|---|---|---|
| Miadi-Code master spec | `../SPEC.md` | Baseline capability inventory and current platform intent |
| PDE spec | `../pde/SPEC.md` | Prompt decomposition and task structuring baseline |
| STC spec | `../stc/SPEC.md` | Structural tension and workspace-aware execution model |
| Dashboard spec | `../dashboard/SPEC.md` | Human-facing operator experience reference |
| Multiline input spec | `../multiline-input/SPEC.md` | Input ergonomics reference |
| Miadi-Agent phase-1 contracts | `./contracts/README.md` | Launch, orchestration, responsibility, and ACP editor-session contract surface |
| Phase 1 launch contract | `./contracts/01-launch-contract.spec.md` | Minimal runtime launch/result contract for `runtime/hermes-agent` |
| Phase 1 orchestration contract | `./contracts/02-orchestration-contract.spec.md` | Provider-neutral orchestration surface above launch |
| Phase 1 responsibility table | `./contracts/03-responsibility-table.spec.md` | Implementation-ready ownership split across Miadi, runtime, provider shim, and orchestration kit |
| ACP session preset contract | `./contracts/04-acp-session-preset-contract.spec.md` | Miadi-owned workspace preset, anchors, metadata, and artifact routing above raw ACP |
| Herd-runtime family (deployed path) | `./herd-runtime/README.md` | The live daemon-ingress path: topology, webhook ingress, plugin tiering, receipted delegation, device runtime, package substrate map (`jgwill/Miadi#496/#456/#349/#497/#498/#499`) |
| Miadi-Agent A2A runtime spec | `./a2a/SPEC.md` | A2A **v1 historical**; v2 = `@miadi/a2a-contracts` (authority rule in `./herd-runtime/06-package-substrate-map.spec.md`) |
| MAPE-K Architecture spec | `./ARCHITECTURE_MAPE-K.md` | Self-adaptive system breakdown (Monitor, Analyze, Plan, Execute, Knowledge) |
| Hermes Agent Runtime sketch | `/src/Miadi/rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | Cross-repo runtime boundary sketch |
| Episode 099 review loop | `/src/Miadi/rispecs/episode-099-review-loop/README.md` | Concrete webhook-driven review chain for plan perspective, audio review, return-to-session decisions, and execution authorization gates |
| Episode 099 runtime spaces | `/src/Miadi/rispecs/miadi-runtime-episode-099-functional-spaces/README.md` | Functional decomposition of the review loop into runtime spaces for `miadi-agent` / `miadi-runtime` |
| GitHub issue #250 | `jgwill/Miadi#250` | Tracking anchor for the Hermes/miadi-agent runtime boundary |
| GitHub issue #299 | `jgwill/Miadi#299` | Tracking anchor for the ACP-backed VS Code operator surface |
| GitHub issue #456 | `jgwill/Miadi#456` | Tracking anchor for Episode 099 webhook review-loop implementation pack |
| GitHub issue #457 | `jgwill/Miadi#457` | Tracking anchor for Episode 099 runtime functional spaces |

---

## Current Reality (post-ep141)

- `runtime/hermes-agent` is a git submodule → upstream `NousResearch/hermes-agent`
  pinned at `06c72970` (`runtime/hermes-agent.miadi-pin`; fork policy Adopted —
  no fork, adapter-layer resolution).
- The **MightyEagle** daemon runs live on eury (systemd user unit, gateway
  webhook ingress on loopback 14141, provider `openai-codex`); **Yaupon**
  answers `hermes -z` oneshots on Ilex at the same pin. Deployment specs:
  `./herd-runtime/`.
- The Miadi adapter is thin and real: `runtime/hermes-plugins/miadi` (8 tools,
  two capability tiers) + `.github-hooks/handlers/mightyeagle_dispatch.sh` —
  no runtime internals imported into app code.
- Coordination receipts flow through `@miadi/hermes-conductor`
  TerminalEventContract JSONL under `/src/_sessiondata/<session_id>/` — the
  realized session root. (The `.miadi/sessions/<id>/` root in contracts
  01/02/04 remains the aspiration for the file-based launch path below.)
- Miadi-Code still carries the proven command-and-context capability baseline.
- The ACP editor seam remains proven by `/workspace/repos/miadisabelle/hermes-vscode`
  (`hermes acp` stdio JSON-RPC) and remains the first editor-native surface to build.
- **Not yet real**: the file-based launch contract (`miadi-agent.launch.v1`),
  delegation orchestration through it, ACP preset wiring, parity validation —
  see `STATUS.md`.

---

## Structural Tension

### Tension 1: Capability parity vs. implementation freedom

Miadi-Agent must be capable of the same family of behaviors that Miadi-Code already supports, but it does not need to share the same internal implementation.

### Tension 2: Service boundary vs. codebase entanglement

The runtime should live inside the Miadi server/service ecosystem, but remain isolated enough that upgrades, rollbacks, and replacement stay possible.

### Tension 3: Forked runtime vs. long-term maintenance

Forking Hermes-agent gives us a starting point, but the fork must not become an unbounded rewrite that cannot be maintained or reasoned about.

---

## Desired Outcome

Miadi-Agent can run inside the Miadi service boundary and provide a durable agent space where we can:
- talk to the platform through the agent
- delegate work to the agent
- inspect and evolve the agent’s behavior
- keep parity with Miadi-Code features
- later move the runtime behind a clearer package/container boundary if needed

## Architecture & Governance: The MAPE-K Loop

The transition from a virtualized utility to a primary host process is governed by the MAPE-K architecture (Monitor, Analyze, Plan, Execute over Knowledge). In this model, Miadi-Agent acts as the central nervous system, orchestrating classical deterministic tools as co-processors.

For the structural decomposition and implementation-facing guidance of this loop, refer to the following artifacts:
- **MAPE-K Architecture spec**: `./ARCHITECTURE_MAPE-K.md`
- **Governance PDE**: `.pde/2605221303--e5f2797c-8248-4eb9-b63a-81ad6ff84d8f/AGENTS.md`

This PDE provides the structural roadmap for the self-adaptive execution boundary, detailing how the agent senses project state (Monitor) and actuators (Execute) work through context-aware launch configurations.

---

## Phase 1 Contract Surface

Phase 1 should stabilize three concrete artifacts before broad runtime import or rename work begins:
- `./contracts/01-launch-contract.spec.md` — launch/result contract for `runtime/hermes-agent`
- `./contracts/02-orchestration-contract.spec.md` — provider-neutral orchestration envelope above launch
- `./contracts/03-responsibility-table.spec.md` — ownership split across Miadi, runtime, provider shim, and orchestration kit

These documents intentionally keep A2A in a reference position until a real runtime adapter proves the narrower launch/orchestration path from repo reality.

---

## Capability Parity Baseline

Miadi-Agent should be at least capable of the same functional areas as Miadi-Code:

1. **Prompt understanding and decomposition**
   - parse complex prompts
   - split tasks into actionable units
   - preserve implicit requirements

2. **Workspace-aware execution**
   - read the active repo context
   - work against mapped local paths
   - understand STC/workspace state

3. **Structural tension / chart-driven planning**
   - preserve desired outcome vs current reality framing
   - reason about progress steps
   - coordinate with chart-like state if applicable

4. **Interactive operator conversation**
   - respond inside the Miadi space
   - maintain session continuity
   - support human-in-the-loop refinement

5. **Task execution and delegation**
   - create files, scripts, plans, or follow-up work
   - hand off sub-tasks cleanly
   - support future Copilot/agent delegation workflows

6. **Service integration**
   - run inside Miadi server/service boundaries
   - expose a narrow API or command surface
   - produce logs, traces, and artifacts that the platform can inspect

7. **Webhook review-loop processing**
   - consume `miadi.*` review events from a platform receiver
   - prepare sectioned review packs from Miette perspective artifacts
   - route revision or approval events back to source sessions
   - preserve the difference between plan approval and execution authorization
   - *(the event contract is realized in `@miadi/hooks-core` 0.5.0 —
     `PLAN_REVIEW_EVENT_TYPES`, correct-by-construction approval ≠
     execution-authorization builders, `discoverPlanPerspectives`; the
     receiver leg is deployed per `./herd-runtime/02`; wiring the two is the
     remaining work)*

---

## Realized Shape (ep141)

```text
<repo>/
  runtime/
    hermes-agent/            # submodule → upstream, pinned (no fork)
    hermes-agent.miadi-pin   # parent-side pin record
    hermes-plugins/miadi/    # the adapter layer — hermes plugin, 8 tools, 2 tiers
  .github-hooks/handlers/mightyeagle_dispatch.sh   # ingress bridge
  scripts/{ilex_oneshot.sh, mightyeagle_rollback.sh}
```

The adapter lives **outside** the submodule — Tension B resolved without a
fork: upstream stays pristine, Miadi behavior lives in plugin + dispatch +
scripts. Runtime state (`HERMES_HOME`) lives per-host, per `herd-runtime/01`.

The Miadi-side code stays thin:
- an adapter layer (the plugin)
- service launch wiring (systemd user unit)
- contract translation
- environment/config loading

The runtime itself should own:
- execution lifecycle
- agent bootstrap
- conversation/task handling
- logging/tracing
- capability dispatch

## ACP-first Operator Surface

The first editor-native surface for Miadi-Agent should be ACP-backed rather than bespoke.

Working interpretation:

```text
VS Code sidebar / future Miadi operator panel
  -> ACP client
  -> `hermes acp` runtime session
  -> Miadi adapter / orchestration hooks
```

Why this matters:
- it preserves one authoritative runtime session model
- it allows session reuse and continuity to stay with the runtime
- it lets Mighty Eagle and IronSilk host discussion with Miadi-Agent in-place
- it reduces the risk of building a second agent implementation inside the editor shell

What remains Miadi-specific:
- workspace declarations and launch presets
- session metadata and artifact routing
- PDE/STC-aware context injection
- policy over which tools, repos, and runtime profiles are exposed

The implementation-facing contract for this layer is `./contracts/04-acp-session-preset-contract.spec.md`. It defines the Miadi-owned preset and editor-session metadata that sit above the raw ACP `session/new`, `session/load`, `session/prompt`, `session/update`, permission, and cancellation flow already proven by `/workspace/repos/miadisabelle/hermes-vscode`.

## Phase-1 Continuity And Governance Guardrails

These guardrails are now part of the phase-1 runtime shape:

- **Chronicle vs aspiration register**: chronicle artifacts record what happened; aspiration records hold desired states, tensions, hypotheses, and future-facing intent. They must remain separate durable artifacts and cross-link by `trace_id`.
- **PDE lineage**: PDE stays first-class as a typed family within chronicle lineage; it should not be flattened into a generic note stream prematurely.
- **Inbox authority**: inbox/event ingestion starts append-and-adjudicate only. Low-risk transitions such as `receipt`, `ack`, `route`, and `needs-review` may be whitelisted first, but semantic or execution state transitions require an explicit authority contract and approved scope.
- **Visible surfaces**: consultation peek / canvas surfaces are read models built from canonical artifacts. They improve operator visibility but do not become the source of truth for authority or lineage.

---

## Creative Advancement Scenarios

### 1. Conversation inside the service
**Desired Outcome**: the platform can hold an actual discussion with the agent in its own space.  
**Current Reality**: the old agent concept never became durable.  
**Natural Progression**: the service hosts a dedicated runtime boundary that maintains state across turns.  
**Resolution**: the agent becomes a living participant instead of a dead folder.

### 2. Capability parity without entanglement
**Desired Outcome**: Miadi-Agent can do at least what Miadi-Code can do.  
**Current Reality**: Miadi-Code already carries the proven workflow surface.  
**Natural Progression**: Miadi-Agent adopts the same capability map while keeping a separate runtime boundary.  
**Resolution**: we preserve function while improving architecture.

### 3. Replaceable runtime
**Desired Outcome**: the agent runtime can be upgraded or swapped later.  
**Current Reality**: tightly coupled agent code tends to become brittle.  
**Natural Progression**: the fork is treated as a boundary with a narrow contract.  
**Resolution**: the service can evolve without freezing the runtime forever.

### 4. Editor-native discussion in Mighty Eagle and IronSilk
**Desired Outcome**: the operator can open the active code/runtime workspace and talk to Miadi-Agent there.
**Current Reality**: the Hermes VS Code fork already proves an ACP-backed sidebar surface.
**Natural Progression**: Miadi reuses that ACP pattern and adds Miadi-specific workspace context, launch presets, and artifact routing.
**Resolution**: the extension becomes part of the Miadi-Agent setup rather than an unrelated convenience tool.

---

## Initial Acceptance Criteria

- A named runtime boundary exists at `./runtime/hermes-agent` or its equivalent sandboxed deployment path.
- The runtime can be checked out from a pinned fork or submodule without mixing into unrelated app code.
- A local contracts surface exists under `./contracts/` for launch, orchestration, responsibility ownership, and ACP session presets.
- Miadi-Agent can receive and execute delegated tasks in the Miadi service context.
- Miadi-Agent can also be reached through an ACP-backed editor surface that preserves runtime session continuity.
- Phase-1 artifacts preserve chronicle / aspiration separation while cross-linking through `trace_id`.
- A visible operator read model can project lane state and linked artifacts without becoming authority-bearing.
- Episode 099 review-loop events preserve `source_session_id`, `trace_id`, `plan_pane_id`, and approval/authorization separation.
- The runtime supports the same core capabilities as Miadi-Code or a clearly documented equivalent.
- The old “intelligent agent” idea is replaced by a concrete, inspectable runtime contract.

---

## Open Questions

- Is Miadi-Agent best shipped as a local process, service container, or separate package?
- Which Miadi-Code features must be exact parity, and which can be service-native equivalents?
- What is the minimum API surface the Miadi server/service needs from the runtime?
- Which parts of the ACP session model should remain runtime-native, and which should be translated into Miadi-specific operator metadata?
- Should the runtime eventually become its own repo, or remain a forked boundary under Miadi?

---

## Notes

This spec intentionally treats Miadi-Code as the capability baseline, not the final destination. The runtime is allowed to differ in implementation as long as it can still participate in the same work flows and remain a good conversation partner inside the Miadi space.
