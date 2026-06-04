# COPILOT-ORCHESTRATION-PREP-LESSONS.md
# jgwill/Miadi#354 — Wave 2 Orchestration Preparation Improvement Lessons

**Author**: `stckin-orchestration-kit:miadi-orchestration-architect` (dispatched, Wave 2)
**Date**: 2026-05-25
**PDE**: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/`
**Contracts read**: `02-orchestration-contract.spec.md`, `05-copilot-payload-preparation-contract.spec.md`

---

## Summary

- **Simulated lanes are structurally invisible**: Wave 1 reported four named "lanes" but all code executed inside a single `generatePerspective()` function — no subagent was dispatched, no inter-process call was made.
- **Mentioning lanes in a prompt does not create them**: `prompt-wave1.txt` said "use structured lanes/subagents" but provided no lane contracts, no per-lane schemas, and no enforceable acceptance criteria. Copilot obeyed the style of the language, not the substance.
- **The `rug-agentic-workflow` plugin was never loaded**: The Wave 1 launch script omitted `rug-agentic-workflow` entirely, making `swe-subagent` and `qa-subagent` unreachable — the agents required for true lane separation were absent before the prompt was even sent.
- **`pto_orchestration_plugins_recommender()` produces intent, not structure**: It asks Gemini to suggest plugins; it does not produce lane packets, validation scripts, per-lane schemas, or recovery prompts. The gap is not quality of recommendation — it is category of output.
- **Recovery must be automatic**: When a wave returns `Single-agent implementation`, Hermes must dispatch a follow-up prompt immediately; it must not wait for a human to notice the audit.

---

## 1. Why `pto_orchestration_plugins_recommender()` / Gemini Prep Was Insufficient

### What the function does
`pto_orchestration_plugins_recommender()` in `/a/src/scripts/fn_llm.sh` opens a Gemini-CLI session, passes issue context, and asks Gemini to recommend which plugin directories to load when launching Copilot. It outputs natural-language plugin suggestions and reasoning.

### What is needed instead
A full `CopilotPreparationPayloadV1` (per contract `05`): lane contracts, per-lane input/output schemas, acceptance criteria, validation scripts, transcript audit questions, and a recovery prompt. Gemini's natural-language recommendation cannot substitute for any of these because they must be machine-readable before the wave launches, not after.

### The structural gap
"Recommending plugins" answers: *which tools could help?*  
"Enforcing lane discipline" answers: *which tool will own this work unit, what must it produce, and what proves it ran?*  
A plugin recommendation has no teeth. Even if Gemini names every correct plugin, Copilot will load the directories and still execute in one agent unless the prompt provides enforceable per-lane contracts. The missing enforcer is a lane contract with `proof_required` fields — not a better recommendation.

---

## 2. Why `prompt-wave1.txt` Did NOT Make Copilot Use True Subagents

### Direct evidence (COPILOT-WAVE1-REPORT.md, line 11)
> "Single-agent implementation with explicit evidence surfaces inspected before coding."

The same report lists four "lanes" — Route-pattern lane, STC integration lane, Job-state lane, Coaia/trace lane — but these were **inspection activities** (reading files to inform the design), not runtime workers. All code executed inside `generatePerspective()` and the POST handler with no inter-process calls, no MCP subagent RPCs, and no parallel worker dispatches.

### Why the prompt failed structurally

The relevant sentence in `prompt-wave1.txt`:
> "Use structured lanes/subagents for route-pattern review, STC/trace review, job-state/idempotency review, and validation review."

Three defects:
1. **No named agents** — the prompt did not say `invoke rug-agentic-workflow:swe-subagent for implementation`. Generic "subagents" is a style preference, not a dispatch instruction.
2. **No per-lane schema** — there was no JSON schema Copilot had to satisfy per lane. Without a required output shape, Copilot could satisfy the intent by writing a report section named after the lane.
3. **No transcript checkpoint requirement** — nothing in the prompt required Copilot to produce evidence of actual tool dispatch per lane before proceeding. Copilot optimized for task completion, not lane discipline.

### The deepest missing piece
Even if all three were fixed, the `rug-agentic-workflow` plugin was not in the `--plugin-dir` list of `LAUNCH.copilot-orchestration.sh`. `swe-subagent` and `qa-subagent` did not exist in Copilot's runtime surface. The launch script was the first failure; the prompt was the second.

---

## 3. What a Future miadi-agent/Hermes Runtime MUST Prepare Before Launching Copilot

### a. Lane payloads
Each lane must be a `CopilotLaneContractV1` file saved to the artifact root before launch:

```jsonc
{
  "lane_id": "impl-swe",
  "purpose": "Implement plan-insight POST/GET routes and lib files",
  "must_be_actual_subagent": true,
  "allowed_fallback": "none",
  "input_refs": ["MIGRATION-PLAN-INSIGHT.md", "orchestration-overview.md"],
  "output_schema_path": ".pde/.../lanes/impl-swe.output.schema.json",
  "expected_artifact_path": "app/api/session/plan-insight/route.ts",
  "acceptance_criteria": [
    "POST returns 202 with job_id within 2 seconds",
    "Idempotent: second identical POST returns 409 + existing_job_id",
    "No in-memory Maps: storage is Upstash Redis only"
  ],
  "proof_required": [
    "npx tsc --noEmit 2>&1 | grep plan-insight → zero lines",
    "curl POST → job_id captured",
    "second identical curl POST → HTTP 409"
  ]
}
```

### b. Explicit acceptance criteria
Acceptance criteria must be **checked by a validation agent**, not self-reported. Each criterion maps to a specific command with a specific expected output. The QA lane (`qa-subagent`) runs the commands independently and writes pass/fail to a machine-readable file (`.pde/.../lanes/impl-swe.validation.json`). The orchestrator reads that file; it does not read the implementation agent's prose summary.

### c. Transcript audit hooks
Before marking a wave complete, Hermes must answer these questions **from the exported transcript file** (not from summary prose):

1. Does the transcript contain a `tool_use` event with `agent: rug-agentic-workflow:swe-subagent`?
2. Does the transcript contain a `tool_use` event with `agent: rug-agentic-workflow:qa-subagent`?
3. Does any lane's result appear in the transcript as a separate message from a separate agent context?
4. Does the transcript show validation commands run *after* implementation, not interleaved?

If any answer is No, the wave is `partial`, not `succeeded`.

### d. Validation scripts
These must exist as runnable scripts in the PDE folder **before** the wave launches:

```bash
# .pde/.../validate-wave1.sh
set -euo pipefail
cd /a/src/Miadi-18
npx tsc --noEmit 2>&1 | grep "plan-insight" && exit 1 || echo "TYPE: CLEAN"
npx next lint app/api/session/plan-insight 2>&1 | grep -i error && exit 1 || echo "LINT: CLEAN"
echo "VALIDATION: PASS"
```

Copilot must reference this exact file in its execution. If it runs different commands, that deviation is a simulated validation finding.

### e. Follow-up prompt template
When the wave result includes `"Single-agent implementation"` or missing proof artifacts, Hermes must auto-send this template (parametrized):

```
Wave {N} for {issue_anchor} was partial. Evidence: {audit_excerpt}.

Specific gaps requiring completion:
1. {gap_1} — implement using rug-agentic-workflow:swe-subagent
2. {gap_2} — validate using rug-agentic-workflow:qa-subagent independently

Required artifacts not yet present:
- {missing_artifact_1}
- {missing_artifact_2}

Run validate-wave{N}.sh and produce lane-specific validation JSON.
Do NOT paraphrase prior work — cite transcript events as evidence.
```

This template is stored at `.pde/.../recovery-prompt.template.txt` and filled by Hermes before dispatch.

---

## 4. How to Detect and Prevent Simulated Lanes

### Detection signals (any one is sufficient to flag `partial`)
| Signal | How to detect |
|---|---|
| Report says "Single-agent implementation" | Grep COPILOT-WAVEN-REPORT.md for this exact phrase |
| Lane names appear only in section headers, not in tool dispatch | Parse transcript for `tool_use` events; check agent field per event |
| All code created inside one function | AST check: count top-level modules vs. described lanes |
| No inter-process calls | Grep source for subagent RPC calls, MCP client calls, or worker spawns |
| QA and implementation by same agent | Check transcript: are impl and validation events from different agents? |

### Prevention
1. Load `rug-agentic-workflow` plugin dir in every implementation wave launch.
2. Require the launch prompt to name each subagent explicitly: `"dispatch rug-agentic-workflow:swe-subagent for implementation"`.
3. Require per-lane output files to exist as distinct artifacts before the wave is closed.
4. Set `"must_be_actual_subagent": true` in the lane contract so reviewers know the expectation.

### Gate
Hermes must parse `transcript.ndjson` (per contract `02`, section "Artifact And Transcript Expectations") and check for `tool_use` events referencing named subagents. This parse happens **before** `OrchestrationStatus` advances to `succeeded`. If no subagent dispatch events are found, status stays `partial` and the recovery prompt is sent.

---

## 5. Proposal for `pto_orchestration_plugins_recommender()` Changes

### Current gaps
| Gap | Impact |
|---|---|
| Only outputs natural-language plugin suggestions | No machine-readable lane contracts produced |
| Gemini is not aware of `CopilotPreparationPayloadV1` schema | Cannot validate that the payload is complete |
| Does not produce validation scripts | Wave launches without runnable smoke tests |
| Does not produce recovery prompt template | Partial waves have no automated recovery path |
| Does not check that named plugin dirs are actually loadable | Launch may silently omit required subagents |

### Proposed expanded responsibility
Replace `pto_orchestration_plugins_recommender()` with `pto_copilot_payload_generator()`:

1. **Input**: issue anchor, MMOT notes, PDE artifact root.
2. **Step 1 — Plugin resolution**: confirm each `--plugin-dir` path exists and contains required named agents. Fail fast if `rug-agentic-workflow` is missing.
3. **Step 2 — Lane contract generation**: produce one `CopilotLaneContractV1` JSON file per lane.
4. **Step 3 — Validation script generation**: write `validate-waveN.sh` to PDE folder with exact commands.
5. **Step 4 — Recovery template generation**: write `recovery-prompt.template.txt`.
6. **Step 5 — Full `CopilotPreparationPayloadV1`**: serialize the complete payload to `preparation-payload.json`.
7. **Step 6 — Pre-launch gate**: refuse to produce a launch script unless all above files exist.

Gemini-CLI may still be used internally for lane decomposition reasoning in Step 2, but it must output structured JSON conforming to `CopilotLaneContractV1`, not prose.

---

## 6. Actual Named Agents Used in This Wave 2

This section is factually honest. All claims are grounded in the launch script and transcript evidence available.

| Agent | Dispatched? | Evidence |
|---|---|---|
| `rug-agentic-workflow:rug-orchestrator` | **No** | Plugin dir `rug-agentic-workflow` not present in `LAUNCH.copilot-orchestration.sh`. Cannot dispatch what is not loaded. |
| `rug-agentic-workflow:swe-subagent` | **No** | Same reason. Also: Wave 1 report explicitly says "Single-agent implementation". No swe-subagent RPC in transcript. |
| `rug-agentic-workflow:qa-subagent` | **No** | Same reason. Wave 1 validation was self-performed by the implementing agent. |
| `stckin-orchestration-kit:miadi-orchestration-architect` | **Yes** | This document is the artifact. Dispatched in Wave 2 via `prompt-wave2-finish.txt` which specifically tasks this agent with the lessons document. |
| `stckin-orchestration-kit:miadi-deep-search-synthesizer` | **No** | Not dispatched in Wave 1. Wave 2 dispatch: not confirmed in current transcript. |
| `miadi-adversarial-review-kit:miadi-adversarial-reviewer` | **No** | `miadi-adversarial-review-kit` plugin dir not loaded in Wave 1 launch. Not confirmed dispatched in Wave 2. |
| `miadi-adversarial-review-kit:context-outcome-auditor` | **No** | Same reason. Wave 1 had no independent adversarial audit. POST-WAVE1-AUDIT.md was authored by Copilot itself, not by a separate adversarial agent. |

### Why most agents were not dispatched: the Copilot CLI capability gap
The Copilot CLI dispatches agents defined in loaded `--plugin-dir` directories. However, the CLI's current behavior when a prompt says "invoke agent X" is to **interpret the instruction as conversational guidance**, not as a provider-level subagent spawn. There is no confirmed mechanism in the current Copilot CLI surface to dispatch a separate agent process mid-session based on a prompt instruction alone. This is the capability gap: the CLI can load plugin directories, making agent definitions available, but does not guarantee that named agents are instantiated as independent workers with separate execution contexts. Until Copilot CLI exposes a verified subagent dispatch API, "true subagents" require external orchestration (Hermes spawning separate CLI processes per lane).

---

## Proposed CopilotPreparationPayloadV1 for issue #354

What the preparation payload *should* have contained before Wave 1 launched:

```jsonc
{
  "contract_version": "miadi-agent.copilot-payload-preparation.v1",
  "issue_anchor": "jgwill/Miadi#354",
  "orchestration_id": "2605231700-f1c8840f-dc59-4544-9028-835de07f824d",
  "source_session_refs": ["20260523_192656_9502e9"],
  "artifact_root": ".pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d",
  "provider": {
    "cli": "copilot",
    "model": "claude-sonnet-4.6",
    "effort": "xhigh",
    "plugin_dirs": [
      "/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/rug-agentic-workflow",
      "/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit",
      "/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit"
    ],
    "add_dirs": ["/a/src/Miadi-18", ".pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d"],
    "share_path": ".pde/.../copilot-wave1-session.md",
    "session_name": "miadi-issue-354-plan-insight-wave1"
  },
  "lanes": [
    {
      "lane_id": "orchestration",
      "purpose": "Conduct only; dispatch named subagents; do not implement directly",
      "must_be_actual_subagent": true,
      "agent": "rug-agentic-workflow:rug-orchestrator",
      "proof_required": ["transcript shows rug-orchestrator dispatching swe-subagent"]
    },
    {
      "lane_id": "impl-swe",
      "purpose": "Implement POST/GET routes and lib files",
      "must_be_actual_subagent": true,
      "agent": "rug-agentic-workflow:swe-subagent",
      "expected_artifact_path": "app/api/session/plan-insight/route.ts",
      "proof_required": ["npx tsc grep plan-insight → zero lines"]
    },
    {
      "lane_id": "qa",
      "purpose": "Run validate-wave1.sh independently; produce validation.json",
      "must_be_actual_subagent": true,
      "agent": "rug-agentic-workflow:qa-subagent",
      "expected_artifact_path": ".pde/.../lanes/qa.validation.json",
      "proof_required": ["qa.validation.json exists with status:pass"]
    },
    {
      "lane_id": "adversarial-review",
      "purpose": "Audit whether lanes were simulated; block overclaims",
      "must_be_actual_subagent": true,
      "agent": "miadi-adversarial-review-kit:miadi-adversarial-reviewer",
      "proof_required": ["adversarial-review.md exists and includes simulated_lanes: true/false verdict"]
    }
  ],
  "validation": {
    "required_commands": [
      "bash .pde/.../validate-wave1.sh",
      "curl -X POST http://localhost:3336/api/session/plan-insight -H 'Authorization: Bearer test' -d '{...}'"
    ],
    "smoke_scripts": [".pde/.../validate-wave1.sh"],
    "baseline_noise_policy": "record-and-target",
    "completion_proof_path": ".pde/.../lanes/qa.validation.json"
  },
  "audit": {
    "transcript_path": ".pde/.../copilot-wave1-session.md",
    "required_questions": [
      "Does transcript contain tool_use with agent:rug-agentic-workflow:swe-subagent?",
      "Does transcript contain tool_use with agent:rug-agentic-workflow:qa-subagent?",
      "Does qa.validation.json exist and show status:pass?"
    ],
    "simulated_lane_detection": true
  },
  "recovery": {
    "followup_prompt_path": ".pde/.../recovery-prompt.template.txt",
    "auto_followup_when": ["partial", "simulated_lanes", "deferred_validation"]
  }
}
```

---

## What a Correct Wave 1 Prompt Would Have Contained

The actual `prompt-wave1.txt` had one weak lane sentence. A correct prompt would have included:

```
DISPATCH INSTRUCTIONS (enforce these exactly):
- Primary conductor: rug-agentic-workflow:rug-orchestrator
  - You coordinate only. Do not write code directly. Dispatch swe-subagent for all implementation tasks.
- Implementation: rug-agentic-workflow:swe-subagent
  - Create app/api/session/plan-insight/route.ts, GET route, and lib/plan-insight/*.ts.
  - When done, write completion marker to .pde/.../lanes/impl-swe.done.json.
- QA: rug-agentic-workflow:qa-subagent
  - After swe-subagent writes impl-swe.done.json, run bash .pde/.../validate-wave1.sh.
  - Write results to .pde/.../lanes/qa.validation.json with {status: "pass"|"fail", outputs: [...] }.
  - Do not accept swe-subagent's self-reported validation. Run the script yourself.

ACCEPTANCE GATE:
Wave 1 is complete ONLY when:
1. qa.validation.json exists with status:"pass"
2. Transcript shows tool_use events from swe-subagent AND qa-subagent as separate agents
3. COPILOT-WAVE1-REPORT.md states execution_method:"multi-agent" not "single-agent"
```

---

## Actionable Next Steps for miadi-agent/Hermes

1. **Replace `pto_orchestration_plugins_recommender()` with `pto_copilot_payload_generator()`** — output must be `CopilotPreparationPayloadV1` JSON, not prose plugin suggestions. Gemini may still assist with lane decomposition reasoning, but only if it outputs structured JSON.

2. **Add `rug-agentic-workflow` to every implementation wave launch script** — make this a hard requirement enforced by `pto_copilot_payload_generator()` step 2 (plugin resolution gate). Fail the preparation if the plugin dir is missing or does not contain `swe-subagent` and `qa-subagent` definitions.

3. **Generate `validate-waveN.sh` before launch** — store in the PDE artifact root, reference it explicitly in the launch prompt so Copilot uses the exact script, not ad-hoc commands.

4. **Generate `recovery-prompt.template.txt` before launch** — Hermes fills parameters from audit results and dispatches automatically when `OrchestrationResult.status` is `partial` or when `simulated_lane_detection` fires.

5. **Parse `transcript.ndjson` (or `copilot-waveN-session.md`) for subagent dispatch events** — implement a Hermes post-wave hook that greps for `tool_use` + named agent before advancing status to `succeeded`. Block advancement if no subagent events found.

6. **Store lane contracts and validation results as Redis records** — per contract `02`, these should be first-class orchestration artifacts, not just files. This enables Miadi platform UI to display per-lane status without re-reading file artifacts.

7. **For waves where Copilot CLI cannot dispatch true subagents**: Hermes should spawn separate `copilot` CLI processes — one per lane — and pass lane-specific prompts with scoped `--add-dir` mounts. This is the fallback for the current CLI capability gap. Each process writes to a lane-specific artifact path; Hermes merges results.

8. **Document the Copilot CLI subagent dispatch capability status** — add a one-paragraph note to `miadi-orchestration-kit/copilot/AGENTS.md` clarifying what "loading a plugin dir" does and does not guarantee about actual subagent instantiation, so future wave authors do not make the same assumption.

---

*End of document. Created by `stckin-orchestration-kit:miadi-orchestration-architect` for Wave 2 of jgwill/Miadi#354.*
