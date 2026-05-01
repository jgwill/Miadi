# Deep-Dive Review

## Executive Recommendation

The multiverse context spec should become the operational context layer that binds terminals, windows, branches, sessions, and approval-gated actions across multiple repositories. It should not replace the existing Miadi Context Layer, which currently composes AvaLangStack narrative and PDE state. The clean evolution is to make `UniverseContextState` a thin Miadi extension alongside `MiadiContextState`, with a strict distinction between:

- **Operational universe**: a real workspace/repo/project environment with terminals, branches, windows, sessions, and action proposals.
- **Interpretive universe**: the existing Engineer/Ceremony/Story three-universe lens used by Miadi-Code and narrative processing.

The first proof slice should be R1+R4: continuously detect terminal universe membership and focus the terminal/window group for a named universe. That slice proves the context engine is useful before adding command execution, Telegram, or broad runtime delegation.

## Current Grounding

### Multiverse Context Spec

`.mia/multiverse-context-spec.md` is a useful draft, but it is still mostly a vision document. It defines the pain clearly: 3 active universes, a 4th planned universe, about 120 terminals, and 50-60 windows. It also names the minimum useful primitive: universe-scoped terminal focus. What it lacks is a typed state contract, detection confidence model, concrete action proposal schema, mode semantics, and a proof path.

### Context Layer Spec

`rispecs/context-layer.spec.md` already defines `MiadiContextState` as a composition of AvaLangStack exports plus thin Miadi fields. It is explicitly a consumption spec, not greenfield design. This creates a strong constraint: the multiverse context work should add an operational state extension rather than pretending the Context Layer is empty.

### A2A / IA2A Grounding

The TypeScript A2A foundation exists and is accurately described by the current specs:

- `lib/a2a-message-broker.ts` stores `A2AMessage` with `payload: any`, a 24-hour Redis TTL, and no persisted `traceId`.
- `app/api/a2a/message/route.ts` accepts `traceId`, but uses it only for logging.
- `app/api/a2a-test/route.ts` still uses `simulateAgentExecution()`.

There is also newer Python IA2A grounding that the current target specs do not sufficiently promote:

- `miadi_py/ia2a.py` defines `ia2a/0.1-alpha`, `message_id`, `trace_id`, nested sender/recipient, idempotent accept, state transitions, `ack`, `task_result`, and `handoff_error`.
- `miadi_py/routes/ia2a.py` exposes `/api/ia2a/message`, `/api/ia2a/messages`, `/api/ia2a/ack`, and `/api/ia2a/process`, with optional bearer/shared-secret auth.
- `miadi_py/hermes_ia2a_adapter/__init__.py` has a Hermes-side adapter with local SQLite correlation by `reply_to` and `trace_id`.
- `tests/test_hermes_ia2a_adapter.py` proves `task_request -> ack -> task_result` and local adapter restart continuity.

That means "real adapter flow" should be framed as "promote the existing IA2A alpha proof into the A2A spec family and decide whether to bridge or supersede the TypeScript A2A route family." It should not be described as nonexistent.

### Wiki Grounding

The `/workspace/wikis/Miadi` pages are intentionally compact and explanatory. The wiki distinguishes provenance, spec, wiki, and retrieval layers. QMD found the wiki promotion lifecycle and A2A/session-inheritance specs, but not `UniverseContextState`, Telegram walking resume, or IA2A adapter documentation. Wiki updates should therefore be concise concept pages after spec stabilization, not copies of the spec.

## Key Inconsistencies and Upgrade Recommendations

### 1. "Universe" is overloaded

Existing Miadi-Code and context-layer material uses "universe" for Engineer/Ceremony/Story. The multiverse spec uses "universe" for repo/project/workspace environments. This will confuse schemas, logs, UI labels, and search.

Recommendation: keep the user-facing term "universe" in the multiverse spec, but define it as `OperationalUniverse`. In schemas, use `UniverseContextState` for the operational layer and keep `ThreeUniverseState` for interpretive analysis.

### 2. Observer mode permits focus but claims read-only

R3 says Observer is read-only. R4 says terminal focus must work even in observer mode. Focusing a terminal/window is a UI side effect, not command execution, but it is still an action.

Recommendation: define action classes:

- `observe`: read state only.
- `focus`: local UI focus only; allowed in observer mode.
- `prepare`: draft commands/prompts/proposals; allowed in observer mode.
- `execute`: send commands, spawn terminals, write files, or mutate runtime state; active-controller only and approval-gated.

### 3. R1 detection lacks confidence and ambiguity handling

The current detection signals are right, but the spec needs a deterministic conflict model. At 120-terminal scale, ambiguous terminals are guaranteed.

Recommendation: require `detection.confidence`, `signals[]`, and a state of `confirmed | inferred | ambiguous | unknown`. Focus operations must exclude ambiguous terminals unless explicitly included by the human.

### 4. Context capture needs privacy, volume, and retention boundaries

R2 says recent commands and agent outputs are captured. That can become high-volume and sensitive.

Recommendation: specify capture budgets and redaction:

- Store terminal metadata continuously.
- Store command/output snippets as bounded ring buffers with byte limits.
- Store hashes or references for large output.
- Redact configured secrets before persistence.
- Make browser content opt-in for v1.

### 5. R1+R4 should be the first proof slice

The current "Suggested Next Steps" already says R1+R4 first. Make it normative:

- No Telegram bridge.
- No command sending.
- No runtime execution.
- No browser observer unless already available.
- Prove terminal inventory, universe grouping, and focus.

### 6. A2A specs need to reconcile A2A and IA2A

The requested changes ask for versioned envelopes with `traceId`, `replyTo`, `expiresAt`, and large payload references. The current Python IA2A proof uses snake_case (`trace_id`, `reply_to`) and `message_id`. Both shapes can coexist only if the specs define a compatibility map.

Recommendation: define `A2AEnvelopeV1` as the canonical spec-facing envelope using lowerCamel fields, then add an IA2A adapter mapping:

| Canonical | IA2A alpha |
| --- | --- |
| `id` | `message_id` |
| `traceId` | `trace_id` |
| `replyTo` | `reply_to` |
| `expiresAt` | `ttl_seconds` plus receive time |
| `from.agentId` | `from.agent_id` |
| `to.agentId` | `to.agent_id` |

### 7. Session inheritance lacks a canonical payload

The current session inheritance spec gives an example with `parent_session_id`, `narrative_context`, `incomplete_work`, and `trace_id`, but it does not define a schema or a required acknowledgement before independent work.

Recommendation: define `SessionContinuityPayloadV1` and require child sessions to emit `session_inheritance_ack` with accepted/rejected fields before starting new work.

### 8. Miadi-Agent parity is still too abstract

The Miadi-Agent spec says it must keep parity with Miadi-Code, but the parity baseline is a list of capabilities rather than an actionable matrix.

Recommendation: add a parity matrix with columns for Miadi-Code command/API, runtime API, logs/traces, ownership boundary, and proof status. Use `04-miadi-code-parity-matrix.md` as the starter.

### 9. STC hierarchy should become multi-universe tension mapping

`rispecs/miadi-code/stc/SPEC.md` is currently chart hierarchy oriented. The multiverse spec needs a higher-level model that links desired outcomes across repos, branches, terminal sessions, and agent sessions.

Recommendation: add `MultiUniverseTensionMap` as a graph whose nodes can be operational universes, repos, branches, sessions, charts, and desired outcomes. Edges should include `learns_from`, `blocks`, `parity_with`, `continues`, `delegates_to`, and `depends_on`.

## Hallucination and Overclaim Register

| Claim or phrase | Risk | Recommendation |
| --- | --- | --- |
| `NCP 9.1` in `.mia/multiverse-context-spec.md` | NCP exists in the repo, but this review found no clear `NCP 9.1` anchor. | Change to "Narrative Context Protocol (NCP; version TBD)" unless a canonical versioned source is added. |
| `runtime/hermes-agent` as if present in this repo | The spec boundary exists, but local `./runtime/hermes-agent` is not present. A Hermes-side IA2A adapter prototype exists under `miadi_py/`. | Say "target boundary" or "proposed deployment path" until the directory/submodule exists. |
| "no real runtime adapter" across all A2A | True for TypeScript `/api/a2a-test`; not true for Python IA2A alpha proof. | Split TS A2A foundation from Python IA2A adapter proof. |
| Absolute paths like `/src/Miadi/rispecs/...` | Some exist on this machine, some do not; repo-relative equivalents exist in the current workspace. | Prefer repo-relative paths in specs, with absolute paths only as environment-specific examples. |
| Telegram walking resume as if existing | QMD and local search did not show a Telegram implementation. | Treat as proposed frontend. Reuse session continuity and A2A before naming Telegram as v1 infrastructure. |
| OpenClaw/Hermes as equivalent choices | OpenClaw exists in `/workspace/repos/*` and has a foundation spec. Hermes runtime boundary has a local spec. Their capabilities and ownership are different. | Add a short evaluation table instead of leaving Q1 open-ended. |
| Browser tab context in v1 | No concrete browser observer was found. | Make browser context opt-in and out of the R1+R4 proof slice. |

## Highest-Value Upgrade Path

1. Normalize terminology: operational universe vs interpretive universe.
2. Add `UniverseContextState` and `ApprovalProposal` schemas.
3. Make R1+R4 the first proof slice with acceptance criteria.
4. Promote IA2A alpha as the real adapter proof for A2A runtime flow.
5. Add parity matrix to Miadi-Agent spec.
6. Add `MultiUniverseTensionMap` to STC spec.
7. Add wiki pages only after the spec language is stable enough to explain compactly.
