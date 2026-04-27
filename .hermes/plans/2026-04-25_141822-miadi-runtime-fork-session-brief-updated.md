# Miadi Runtime Fork Session Brief (Updated)

## Goal
Prepare a grounded decision brief for the Miadi runtime fork planning session in `/usr/local/src/mightyeagle`, now including the new orchestration-layer dependency signaled by `jgwill/miadi-orchestration-kit#3`.

## Readiness check
- Workspace root: `/usr/local/src/mightyeagle`
- Branch: `feat/miadi-agent-runtime-250`
- Working tree: clean
- Remote: `origin = git@github.com:jgwill/Miadi.git`
- Declared submodules: `llms`, `lib/coaia-narrative`
- Submodule status: both present and initialized

## Confirmed repo and issue evidence
- Existing sandbox plan already anchors the work on `jgwill/Miadi#250` and `jgwill/Miadi#254`.
- `rispecs/miadi-code/miadi-agent/SPEC.md` defines `miadi-agent` as the service/runtime name while keeping the technical boundary at `./runtime/hermes-agent`.
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` recommends starting as a submodule or pinned checkout rather than a full import.
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` frames A2A as the delegation and continuation contract for the runtime boundary.
- `jgwill/miadi-orchestration-kit#3` adds a second design pressure: the runtime is not only a fork boundary, it is also expected to drive an orchestration plugin layer for software-development sessions and later broader agent orchestration.
- That issue explicitly points toward parity-oriented orchestration across `claude-code`, `gemini`, `copilot`, and `ava-pi-coding-agent` rather than a single-tool runtime.

## What changed because of the invitation update
The session is no longer only about where the fork lives.
It is also about what the fork must be capable of orchestrating.

That shifts the meeting from a pure packaging debate toward a runtime-contract debate with two layers:
1. runtime boundary and fork policy
2. orchestration capability contract for coding-agent sessions

## Recommended decision direction
1. Keep the technical boundary as `runtime/hermes-agent` until stabilization.
2. Keep `miadi-agent` as the service/spec/product name.
3. Prefer submodule or pinned checkout first, not a full imported codebase.
4. Keep Miadi-owned logic in a thin adapter/launcher/config layer.
5. Treat A2A plus launch contract as the first runtime contract.
6. Add an orchestration capability contract as the second runtime contract.
7. Define the runtime so it can drive plugins without binding itself to one coding agent implementation.

## Session decisions to force
### A. Fork operating mode
- submodule
- pinned checkout
- full import

Recommended: submodule or pinned checkout first.

### B. Runtime invocation model
- separate process boundary
- internal service module

Recommended bias: separate process boundary first, unless an internal module clearly reduces complexity without collapsing ownership boundaries.

### C. Orchestration surface
Settle whether `miadi-agent`:
- directly owns coding-agent orchestration logic, or
- exposes a stable plugin/runtime surface that `miadi-orchestration-kit` consumes and extends

Recommended bias: runtime exposes a narrow orchestration contract; orchestration-kit owns pluggable flows and contribution chains.

## Two contracts that now need to exist
### 1. Minimal launch contract
- invocation shape: CLI entrypoint or service process
- required inputs: task payload, workspace path, session/thread context, config profile
- required outputs: success/failure status, artifact paths, continuation payload, trace/log references
- runtime state: session continuity and restart expectations
- ownership split: adapter-only vs runtime-internal

### 2. Minimal orchestration contract
- provider identity: `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`, future providers
- common task envelope: prompt, workspace mounts, policy flags, execution mode, expected artifacts
- common lifecycle states: queued, running, needs-human, succeeded, failed, continued
- transcript/artifact contract: where logs, outputs, patches, and summaries land
- parity surface: what every provider must support to count as compatible
- escalation path: how a provider requests human approval or handoff

## Proposed session sequence
1. Confirm fork operating mode: submodule vs pinned checkout.
2. Freeze the boundary language: runtime path stays `runtime/hermes-agent`, product/runtime name stays `miadi-agent`.
3. Decide process model: separate runtime process vs internal service module.
4. Define minimal launch contract.
5. Define adapter responsibility split:
   - Miadi owns orchestration entrypoints, routing, issue/spec linkage
   - runtime owns bootstrap, execution lifecycle, delegation, continuity
6. Define orchestration-kit relationship:
   - what belongs in `miadi-agent`
   - what belongs in `miadi-orchestration-kit`
7. Define the parity protocol for coding-agent providers.
8. Define parity scope against Miadi-Code:
   - must-have now
   - acceptable later
9. Decide rename trigger for `runtime/miadi-agent`.

## Suggested responsibility split
### Miadi platform owns
- user-facing routing and service integration
- spec and issue traceability
- orchestration entry surfaces
- persistence and surrounding product concerns

### `runtime/hermes-agent` owns
- agent bootstrap
- task execution lifecycle
- session continuity
- provider dispatch shim
- logging and trace emission

### `miadi-orchestration-kit` owns
- reusable orchestration recipes/plugins
- contribution-quality chains
- cross-provider workflow composition
- upstream/fork maintenance flows
- maintainable parity rules for supported coding agents

## Immediate parity baseline to settle
Short must-match list for phase 1:
1. launch a coding-agent session against a workspace
2. pass prompt plus scoped context
3. collect artifacts/logs/results in a stable layout
4. support human-review pause/continue points
5. normalize success/failure/continuation status across providers

Everything else can be staged later.

## Risks to watch
- Full import now would blur ownership and worsen fork drift.
- Premature rename would create churn without architectural gain.
- Adapter bloat would hide a missing runtime contract.
- Orchestration logic could leak into the runtime and make provider parity harder.
- Provider-specific quirks could dominate unless the common protocol is kept intentionally small.

## Best outcome for this session
Leave with:
- one fork mode decision
- one process-boundary decision
- one minimal launch contract
- one minimal orchestration contract
- one adapter/runtime/orchestration-kit responsibility table
- one short phase-1 parity list
- one explicit rename trigger

## References
- `.hermes/plans/2026-04-23_220603-miadi-agent-runtime-fork-plan.md`
- `.hermes/plans/2026-04-25_141152-miadi-runtime-fork-session-brief.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md`
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `rispecs/hermes-agent-runtime/README.md`
- `https://github.com/jgwill/miadi-orchestration-kit/issues/3`
