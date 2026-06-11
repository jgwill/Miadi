# Miadi-Agent Copilot Payload Preparation Contract

**Document ID**: `miadi-agent-copilot-payload-preparation-contract-v1`
**Status**: Draft / MMOT-derived
**Created**: 2026-05-25
**Issue anchors**: `jgwill/Miadi#354`, `jgwill/Miadi#250`, `jgwill/Miadi#252`
**Source MMOT**: `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/mmot/README.md`

---

## Purpose

Define what `miadi-agent` / Hermes-runtime is responsible for before launching a Copilot implementation wave.

The issue #354 wave showed that simply asking a preparatory Gemini session to recommend plugins, then passing a broad prompt to Copilot, is insufficient. Copilot may load plugin directories but still implement in one monolithic lane while merely reporting that it used "lanes".

This contract exists to prevent simulated orchestration. It makes Miadi-Agent accountable for preparing a payload that can be audited before and after launch.

---

## Current Reality

- Wave 1 for `jgwill/Miadi#354` implemented useful plan-insight code.
- The exported transcript and post-wave audit show the work was single-agent and lane-simulated.
- The prompt mentioned structured lanes/subagents but did not provide enforceable lane payloads, schemas, transcript checkpoints, or a required post-wave recovery loop.
- The existing `pto_orchestration_plugins_recommender()` flow in `/a/src/scripts/fn_llm.sh` is insufficient as a standalone preparation mechanism.

---

## Desired Outcome

Before launching Copilot, Miadi-Agent produces a complete orchestration payload that contains:

1. **Intent packet** — originating user ask, issue anchor, desired outcome, current reality, scope boundaries.
2. **Lane packet** — explicit lanes with inputs, outputs, schema, acceptance criteria, and proof requirements.
3. **QMD grounding packet** — explicit lexical signal, implicit semantic need, retrieved context excerpts, and ambiguity resolutions from PDE preparation.
4. **Provider payload** — exact Copilot command, plugin dirs, add-dir mounts, prompt file, share/export path, model/effort, and policy flags.
5. **Validation packet** — commands/scripts that Copilot must run and the reviewer must rerun.
6. **Transcript audit packet** — questions that must be answered from the exported session transcript, not from final summary claims.
7. **Recovery packet** — follow-up prompt template to send automatically if the first wave is partial or simulated.
8. **Chronicle packet** — value questions and narrative hooks so implementation evidence can become Miadi Chronicle material.

---

## Non-Goals

- Do not assume loaded `--plugin-dir` means plugin skills or subagents were used.
- Do not rely on Gemini prep as the sole source of launch quality.
- Do not require human repetition of context after a partial wave.
- Do not let provider-specific quirks leak into Miadi product persistence.

---

## Payload Shape

```ts
interface CopilotPreparationPayloadV1 {
  contract_version: "miadi-agent.copilot-payload-preparation.v1";
  issue_anchor: string;
  orchestration_id: string;
  source_session_refs: string[];
  artifact_root: string;

  intent: {
    originating_ask_path: string;
    desired_outcome: string;
    current_reality: string;
    scope_boundaries: string[];
    mmot_notes?: string[];
  };

  provider: {
    cli: "copilot";
    model: string;
    effort: "high" | "xhigh";
    plugin_dirs: string[];
    add_dirs: string[];
    share_path: string;
    session_name: string;
    flags: string[];
  };

  lanes: CopilotLaneContractV1[];

  qmd_grounding?: {
    explicit_terms: string[];
    semantic_need: string;
    ambiguity_resolutions: { text: string; status: "open" | "resolved"; resolved_as?: string }[];
    context_citations: string[];
    execution_prompt_path?: string;
  };

  validation: {
    required_commands: string[];
    smoke_scripts: string[];
    baseline_noise_policy: "record-and-target" | "fail-fast";
    completion_proof_path: string;
  };

  audit: {
    transcript_path: string;
    audit_prompt_path: string;
    required_questions: string[];
    simulated_lane_detection: boolean;
  };

  recovery: {
    followup_prompt_path: string;
    auto_followup_when: ("partial" | "simulated_lanes" | "deferred_validation" | "missing_artifacts")[];
  };

  chronicle?: {
    question_layer_path: string;
    event_cards_path: string;
    value_lenses: string[];
  };
}

interface CopilotLaneContractV1 {
  lane_id: string;
  purpose: string;
  must_be_actual_subagent: boolean;
  allowed_fallback: "explicit-simulated-lane-report" | "none";
  input_refs: string[];
  output_schema_path?: string;
  expected_artifact_path: string;
  acceptance_criteria: string[];
  proof_required: string[];
}
```

---

## Required Copilot Agent Names For Implementation Waves

Miadi-Agent must not launch Copilot with vague language like "use appropriate subagents". The launch payload must name the actual Copilot plugin agents and the reason each is present.

For issue `jgwill/Miadi#354`, the required agent roster is:

| Agent / Surface | Source plugin | Required role in prompt |
| --- | --- | --- |
| `rug-agentic-workflow:rug-orchestrator` | `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/rug-agentic-workflow` | Active primary Copilot agent via `--agent rug-agentic-workflow:rug-orchestrator`; conductor only, not direct implementer. |
| `rug-agentic-workflow:swe-subagent` | `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/rug-agentic-workflow` | Implementation lane for code fixes. |
| `rug-agentic-workflow:qa-subagent` | `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/rug-agentic-workflow` | Independent QA/validation lane. |
| `stckin-orchestration-kit:miadi-orchestration-architect` | `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit` | Orchestration-preparation and payload-quality lane. |
| `stckin-orchestration-kit:miadi-deep-search-synthesizer` | `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit` | Evidence/session/transcript synthesis lane. |
| `miadi-adversarial-review-kit:miadi-adversarial-reviewer` | `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit` | Dissenting review; blocks overclaims. |
| `miadi-adversarial-review-kit:context-outcome-auditor` | `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit` | Checks whether STCKin/context-layer outcomes were actually met. |

If any named agent cannot be invoked by the current Copilot CLI/provider surface, the final report must say exactly which named agent failed to dispatch and why. Merely loading the plugin directory is not proof of agent use.

## Required Lanes For Implementation Waves

At minimum, Miadi-Agent should prepare these lanes and bind each lane to an explicit agent name:

1. **Primary orchestration lane — `rug-orchestrator`**
   - Reads the charter, dispatches named subagents, and refuses to do implementation directly.

2. **Code implementation lane — `swe-subagent`**
   - Implements scoped code changes.
   - Must not own final validation alone.

3. **Storage/idempotency lane — `swe-subagent` plus `qa-subagent` review**
   - Reviews race conditions, persistence, TTL, and duplicate behavior.
   - Produces explicit atomicity proof or known limitation.

4. **Validation lane — `qa-subagent`**
   - Runs tests/smokes independently of implementation claims.
   - Produces command outputs and pass/fail status.

5. **Orchestration-preparation lane — `Miadi Orchestration Architect`**
   - Explains how the launch prompt/script should have been prepared.
   - Produces reusable improvements for future Copilot waves.

6. **Transcript/evidence synthesis lane — `Miadi Deep Search Synthesizer`**
   - Reads exported transcript/session artifacts and extracts evidence.

7. **Adversarial audit lane — `miadi-adversarial-reviewer` and `context-outcome-auditor`**
   - Determines whether the wave truly met the MMOT and context-layer outcomes.
   - Must distinguish actual delegation from named sections in a report.

8. **Chronicle/value lane — main orchestrator synthesis**
   - Captures product/UX value and implications for Miadi Chronicle.
   - Does not block code completion, but preserves why the wave matters.

---

## Simulated Lane Detection

A wave must be flagged as `partial` when any of the following are true:

- The final report says `Single-agent implementation`.
- The transcript contains lane names but no separate task/subagent/tool invocation evidence.
- Plugin directories were loaded but no plugin skill/agent affordance was invoked or referenced in execution evidence.
- The same agent implemented, validated, and audited itself with no independent transcript-backed review.
- Mandatory validation was deferred or only described.

---

## Recovery Rule

When a wave is partial, Miadi-Agent must not stop at a summary. It must produce and, when authorized by policy, dispatch a follow-up prompt that:

- names the exact MMOT failure,
- references the transcript and audit paths,
- scopes code fixes to known gaps,
- requires validation artifacts,
- requires an orchestration-preparation lessons artifact,
- and records whether true subagents were actually possible in the provider surface.

For `jgwill/Miadi#354`, this recovery prompt is:

`/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/prompt-wave2-finish.txt`

---

## Relationship To Existing Contracts

- Extends `02-orchestration-contract.spec.md` by defining a provider-specific preparation packet for Copilot waves.
- Supports `03-responsibility-table.spec.md` by making Miadi-Agent responsible for payload completeness, not just runtime launch.
- Complements the launch contract: the launch contract starts work; this contract decides whether the launch is properly prepared and auditable.

---

## Acceptance Criteria

This contract is satisfied when a Copilot wave has:

- a saved originating ask,
- a prompt file,
- a launch script,
- explicit lane contracts,
- validation scripts/commands,
- transcript export path,
- post-wave audit prompt,
- recovery prompt template,
- and a final report that includes actual vs simulated subagent evidence.

---

## Open Questions

- Which Copilot CLI/provider surfaces can actually instantiate plugin-defined subagents today?
- Should Miadi-Agent spawn Hermes subagents outside Copilot to enforce real lane separation when Copilot cannot?
- Should the platform store lane contracts and transcript audits as first-class Redis records?
- Should post-wave audit be mandatory for all implementation waves or only MMOT-marked waves?
