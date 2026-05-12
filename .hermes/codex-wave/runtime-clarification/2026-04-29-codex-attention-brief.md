# Codex Attention Brief: Miadi-Agent Runtime Clarification

Audience: Kherix and Guillaume
Repo: `/usr/local/src/mightyeagle`
Branch context: `feat/miadi-agent-runtime-250`

## 1. Confirmed facts from the specs and plan

- `miadi-agent` is meant to emerge from a Hermes-agent fork/runtime boundary at `runtime/hermes-agent`. The product/service identity is `miadi-agent`; the technical boundary remains `runtime/hermes-agent` while the contract stabilizes.
- `CLAUDE.md` defines the branch mission as shaping `hermes-agent` into the runtime that becomes Miadi-Agent inside Miadi, with a thin Miadi adapter and isolated runtime boundary.
- `rispecs/miadi-code/miadi-agent/SPEC.md` names the target boundary as `./runtime/hermes-agent`, the working name as `miadi-agent`, and the intent as a forked Hermes-agent runtime inside the Miadi server/service boundary.
- The updated session brief says this is no longer only a fork-location decision. The runtime must also support a provider-neutral orchestration surface for coding-agent sessions.
- Miadi-Code is the phase-1 capability baseline. Miadi-Agent does not need the same implementation, but it must support the same family of behaviors: prompt decomposition, workspace-aware execution, operator conversation, delegation, service integration, logs, traces, and artifacts.
- The current architectural bias is submodule or pinned checkout first, not a full import.
- Miadi-owned code should remain thin: adapter, launcher, service wiring, config/profile translation, issue/spec traceability, and routing.
- `runtime/hermes-agent` should own bootstrap, task execution lifecycle, session continuity, provider dispatch, runtime logs, traces, and artifacts.
- A2A material is useful design vocabulary and historical exploration, but it is not assumed production-valid. Any A2A reuse needs re-specification and validation from current runtime behavior.

## 2. The 4 most important aspects to advance now

1. Freeze the runtime boundary language and packaging rule.
   Keep `runtime/hermes-agent` as the path, keep `miadi-agent` as the product/runtime identity, and choose submodule vs pinned checkout as the first concrete operating mode.

2. Draft the minimal launch contract.
   Define the invocation shape, required inputs, required outputs, session continuity rule, artifact layout, and error/continuation semantics before moving code across boundaries.

3. Lock the ownership split.
   Prevent adapter bloat by writing down what Miadi owns, what `runtime/hermes-agent` owns, and what belongs in `miadi-orchestration-kit`.

4. Define the phase-1 parity and provider-neutral lifecycle.
   The narrow baseline should be: launch a coding-agent session against a workspace, pass prompt plus scoped context, collect artifacts/logs/results, support human pause/continue points, and normalize `queued`, `running`, `needs-human`, `succeeded`, `failed`, and `continued` states across providers.

## 3. What is already decided vs still unresolved

Already decided:

- The target identity is `miadi-agent`.
- The runtime boundary remains `runtime/hermes-agent` for now.
- The runtime starts from Hermes-agent rather than resurrecting the old generic intelligent-agent idea.
- The Miadi side should stay thin and should not become the hidden runtime.
- Miadi-Code is the capability baseline, not necessarily the implementation template.
- Provider contracts should stay narrow and provider-neutral across tools such as `claude-code`, `gemini`, `copilot`, and `ava-pi-coding-agent`.
- Do not rename `runtime/hermes-agent` to `runtime/miadi-agent` until launch contract and fork policy are stable.

Still unresolved:

- Whether the first checkout mode is submodule or pinned checkout.
- Whether runtime invocation is a separate process boundary, a service container, an internal module, or a package with a launcher.
- The exact minimal launch API/CLI: payload shape, config profile names, environment contract, result schema, and continuation token format.
- Which Miadi-Code parity features are exact requirements now vs acceptable service-native equivalents later.
- Where the orchestration plugin surface stops in `miadi-agent` and starts in `miadi-orchestration-kit`.
- The concrete rename trigger for any future `runtime/miadi-agent` path.

## 4. A recommended RISE execution loop using Codex CLI for draft -> review -> revise -> implement -> review -> revise -> test

Use one small contract slice per loop. Recommended first slice: `runtime/hermes-agent` launch contract and ownership split.

1. Draft
   Run Codex in non-interactive mode to produce a narrow markdown contract proposal only:
   ```bash
   codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
     "Read CLAUDE.md, .hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md, and rispecs/miadi-code/miadi-agent/SPEC.md. Draft a minimal launch contract for miadi-agent at runtime/hermes-agent. Do not edit files."
   ```

2. Review
   Ask Codex for a code-review style critique of the draft against the repo sources and branch rules:
   ```bash
   codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
     "Review the proposed miadi-agent launch contract for contradictions with CLAUDE.md and the active rispecs. Return only blockers, missing decisions, and unsafe assumptions."
   ```

3. Revise
   Feed the review findings back into Codex and request a tighter version:
   ```bash
   codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
     "Revise the miadi-agent launch contract to resolve the review findings. Keep runtime/hermes-agent as the boundary and preserve thin-adapter ownership."
   ```

4. Implement
   Convert the revised contract into the smallest repo change: preferably a rispec or plan file first, not runtime code. If code follows, keep it to adapter/launcher scaffolding plus explicit result schema stubs.
   ```bash
   codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
     "Implement the revised miadi-agent launch contract as the smallest repo-grounded artifact. Modify only the necessary spec or scaffold files. Do not rename runtime/hermes-agent."
   ```

5. Review
   Use `codex review` or `codex exec review` on the resulting diff:
   ```bash
   codex review -C /usr/local/src/mightyeagle
   ```

6. Revise
   Apply only fixes tied to review findings, keeping the diff small:
   ```bash
   codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
     "Revise the current diff using the review findings. Keep changes scoped to the miadi-agent runtime contract."
   ```

7. Test
   Run tests or validations matching the artifact type. For markdown/spec changes, test by checking links, paths, and contradictions. For code, add or run the nearest focused tests before broad suites:
   ```bash
   git diff --check
   rg "runtime/hermes-agent|miadi-agent|Miadi-Code|A2A" CLAUDE.md rispecs .hermes/plans
   ```

## 5. Questions that truly need Guillaume's attention now

1. For phase 1, should the Hermes-agent runtime enter Miadi as a submodule or a pinned checkout?
2. Should the first launch boundary be a separate process/CLI contract, or is an internal service module acceptable if the ownership boundary stays explicit?
3. What is the minimum Miadi-Code parity set that must be demonstrated before calling `miadi-agent` phase 1 viable?
4. Where should provider orchestration live by default: inside `miadi-agent`, or in `miadi-orchestration-kit` consuming a narrow runtime surface?
5. What concrete condition allows a later rename from `runtime/hermes-agent` to `runtime/miadi-agent`?

## 6. The next obvious small action if no more clarification arrives

Create a focused launch-contract draft for `runtime/hermes-agent` that defines:

- invocation: CLI/process entrypoint name and payload shape
- inputs: task payload, workspace path, session/thread context, config profile, provider identity
- outputs: lifecycle status, result summary, artifact paths, transcript/log paths, continuation payload
- states: `queued`, `running`, `needs-human`, `succeeded`, `failed`, `continued`
- ownership: Miadi adapter responsibilities vs runtime responsibilities vs orchestration-kit responsibilities

Keep it as a markdown rispec/plan artifact first. Do not import runtime code, do not rename the boundary, and do not build on A2A as working infrastructure until it is revalidated.
