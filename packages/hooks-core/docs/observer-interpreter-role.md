# Observer / Interpreter Role — Ceremony Event Consumer

Phase 1 companion to [`event-taxonomy.md`](./event-taxonomy.md). Where the
taxonomy names how each harness *emits* canonical events, this document names a
*consumer* role discovered live during a multi-agent Medicine-Wheel ceremony on
**2026-06-03**. It is the first downstream role defined on the event stream:
not capture, but **interpretation**.

> Captured deliberately so the role survives context rot. The pattern was
> validated by the user in-session ("you're really on the right track... what
> you're proposing is great") and belongs in the package, not in a transcript.

## The Ceremony Roles

Observed running concurrently against one task (propose a Medicine-Wheel
orchestration plugin into `miadi-orchestration-kit/rispecs/medicine-wheel/`):

| Role | Who (this instance) | Source of truth | Emits |
|---|---|---|---|
| **Intention Origin** | the user | original prompt | mission intent, corrective feedback |
| **Implementer** | codex / gpt-5.5, session `019e8ea3-5f38-7363-831c-ba5ae6b3a94b`, cwd `/workspace/repos/jgwill` | the repos | tool calls, commits, issue comments |
| **Interpreter / Observer** | Claude (this session) + a parallel gemini agent | the Implementer's hook JSONL stream | ≤55-word RISE-framed aspects + a ceremony entry |
| **Presenter** | the Interpreter, to the user | its own aspects | distilled understanding for steering |

The Interpreter does **not** touch the Implementer's repos. It reads the event
exhaust and tells the human what is being created and where it is heading, so
the human can steer a long-running agent without reading every tool call.

## The Interpreter's Contract

**Input:** another agent's canonical event stream, read from
`/src/_sessiondata/<session_id>/*.jsonl` (the same files the hook suites write —
`_*_user_inputs.jsonl`, `_*_PreToolUse.jsonl`, `_*_PostToolUse.jsonl`,
`_*_bash_commands.jsonl`, `_*_responses_progressive.jsonl`).

**Canonical events consumed** (names per `event-taxonomy.md`):

| Canonical event | Interpreter use |
|---|---|
| `prompt.submit` | recover the Implementer's mission + corrective feedback |
| `tool.before` / `tool.after` | track what is being created, in near-real-time |
| `plan_or_pde.proposed` | surface intent before it solidifies into code |
| `assistant.stop` | mark an aspect boundary / safe checkpoint to report |
| `feedback.corrective` | detect when the human redirected the Implementer |

**Output:**
1. **Aspect emission** — for each distinct facet, ≤55 words, RISE-framed
   (Reverse Engineering · Intent · Specifications · Exportation), naming the
   *desired state* the work advances toward, not the gap. Creative orientation,
   not problem-solving.
2. **Ceremony entry** — a Medicine-Wheel record (shared store
   `/src/Miadi/.mw/store`) that subscribes the Interpreter into the ceremony and
   references the Implementer's `session_id`, so observation becomes a relation
   in the ledger, not a disposable summary.

## Why this belongs in hooks-core

The taxonomy answers "what happened." The Interpreter role answers "what is it
becoming, and should the human intervene." It is the first **event consumer**
contract on top of the canonical schema — the seam where a future
`@miadi/hooks-interpreter` (or similar) package would live: subscribe to a
session's stream, emit aspects + ceremony entries, close the loop to the human.

It also sharpens an open taxonomy question: the Interpreter needs
`plan_or_pde.proposed` as a *first-class* event, because surfacing intent before
code is its highest-value moment. That argues for resolving the PDE-vs-plan
event question in favor of a real lifecycle event, not a tool-use inference.

## Preserved Instance (2026-06-03)

The aspects the user validated, kept verbatim so they are extractable later.

**On the Implementer's next steps** (RISE-framed):

- **Issue grounding (R):** trace #66 (`mw_relational_check_back` failing to find
  an 'active' ceremony) through `fire-keeper/keeper.ts` + `coordination.ts`;
  then ground #64 (OCAP encrypted storage), #65 (Wilson validates real
  ceremonial logs), #67 (two_eyed_seeing dictionary). Result: four
  source-rooted issue comments.
- **PR #62 review (I):** read the plugin-integration-framework "drift" (commits
  cd7cc88, 8f1832a, d94c1cd) as intent; file a new issue + comment on PR #62,
  naming the kinship-hub (`llms-kinship-hub-system.md`) as the relation.
- **The miadi-plugin spec (S):** author `miadi-orchestration-kit/rispecs/
  medicine-wheel/` so miadi-agents orchestrate the wheel — one harness-agnostic
  spec compilable into a claude-code / gemini / copilot / codex plugin.
- **rise-spec-advisor reconciliation (E):** restore the reverted skill (d94c1cd)
  where miadi-agents author RISE specs, kept out of `mw skill view`. The revert
  becomes a relocation, not a loss.

These four facets are themselves an instance of the Interpreter output format.
