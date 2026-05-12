# Miadi Runtime Fork Session Brief

## Goal
Prepare a grounded decision brief for the Miadi runtime fork planning session in `/usr/local/src/mightyeagle`.

## Readiness check
- Workspace root: `/usr/local/src/mightyeagle`
- Branch: `feat/miadi-agent-runtime-250`
- Working tree: clean
- Remote: `origin = git@github.com:jgwill/Miadi.git`
- Declared submodules: `llms`, `lib/coaia-narrative`
- Submodule status: both present and initialized

## Confirmed repo evidence
- Existing plan already anchors the work on `jgwill/Miadi#250` and `#254`.
- `rispecs/miadi-code/miadi-agent/SPEC.md` already defines `miadi-agent` as the service/runtime name while keeping the technical boundary at `./runtime/hermes-agent`.
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` recommends starting as a submodule or pinned checkout rather than a full import.
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` already frames A2A as the delegation/continuation contract for the runtime boundary.

## Recommended decision direction
1. Keep the boundary as `runtime/hermes-agent` until stabilization.
2. Use `miadi-agent` for service naming, specs, and future config keys.
3. Prefer submodule or pinned checkout first, not full codebase import.
4. Keep Miadi-owned logic in a thin adapter/launcher/config layer.
5. Treat A2A plus launch contract as the first concrete runtime contract.

## Proposed session sequence
1. Confirm fork operating mode: submodule vs pinned checkout.
2. Freeze the boundary language: runtime path stays `runtime/hermes-agent`, product/runtime name stays `miadi-agent`.
3. Define minimal launch contract:
   - input task envelope
   - config/env surface
   - output/result envelope
   - logs/artifacts location
4. Define adapter responsibility split:
   - Miadi owns orchestration, routing, issue/spec linkage
   - runtime owns bootstrap, execution lifecycle, delegation, continuity
5. Define parity scope against Miadi-Code:
   - must-have now
   - acceptable later
6. Decide rename trigger for `runtime/miadi-agent`:
   - only after contract is stable and fork policy is settled

## Minimal launch contract to settle in session
- Invocation shape: CLI entrypoint or service process
- Required inputs: task payload, workspace path, session/thread context, config profile
- Required outputs: success/failure status, artifact paths, continuation/handoff payload, trace/log refs
- Runtime state: session continuity expectations and restart behavior
- Ownership split: what is adapter-only vs runtime-internal

## Risks to watch
- Full import now would blur ownership and increase fork drift.
- Premature rename would create churn without architectural gain.
- Adapter bloat would hide a missing runtime contract.
- Parity goals will stay fuzzy unless expressed as a short must-match list.

## Suggested outcome for this session
Leave with:
- one fork mode decision
- one minimal launch contract
- one adapter/runtime responsibility table
- one short parity baseline list
- one explicit rename trigger

## References
- `.hermes/plans/2026-04-23_220603-miadi-agent-runtime-fork-plan.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `rispecs/hermes-agent-runtime/README.md`
