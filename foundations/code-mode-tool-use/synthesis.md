# code-mode-tool-use: synthesis

Part of miadi-foundation://code-mode-tool-use. Sources by id are in [`source-ledger.yaml`](./source-ledger.yaml).

## 1. Code as the agent's action

- **The baseline.** ReAct has the model "generate both reasoning traces and task-specific actions in
  an interleaved manner" (`yao-2022-react`). Each action is one call, and its result comes back
  before the next. This is how a Claude Code seat works with Code Mode off.
- **The program as the action.** CodeAct consolidates the agent's actions into executable Python and
  reports "up to 20% higher success rate" across 17 models on API-Bank and its M3ToolEval benchmark,
  and "up to 30% fewer actions" (`wang-2024-codeact`). The paper attributes the gain to control flow
  and data flow: a loop, a condition, or one result passed into the next call, inside one action.
- **The interpreter does the computing.** PAL "offloads the solution step to a runtime such as a
  Python interpreter" (`gao-2022-pal`). Program of Thoughts reports about 12% over chain of thought
  on numerical tasks (`chen-2022-pot`). Both keep the model for reading and writing, and give
  arithmetic and iteration to code.

## 2. Executable skill libraries

- Voyager keeps "an ever-growing skill library of executable code for storing and retrieving complex
  behaviors", refined by "environment feedback, execution errors" (`wang-2023-voyager`).
- DynaSaur lets the agent "dynamically create and compose actions as needed", and "generated actions
  are accumulated over time for future reuse" (`nguyen-2024-dynasaur`).
- Anthropic's post on code execution with MCP: "Adding a SKILL.md file to these saved functions
  creates a structured skill" (`jones-kelly-2025-code-execution-mcp`).

The three agree that code an agent wrote and saw work is worth keeping, described so that a later
task can find it. None of them keeps the session that wrote it as provenance. The factory's capture
already holds that link (section 5).

## 3. Provider implementations

| provider | what the model writes | where it runs | what enters the context |
|---|---|---|---|
| smolagents `CodeAgent` (`roucher-2024-smolagents`, `hf-smolagents-readme`) | Python, tools as functions | a sandbox (Blaxel, E2B, Modal, Docker). The local executor "is not a security sandbox" | what the code prints or returns |
| Cloudflare Code Mode (`varda-pai-2025-code-mode`) | TypeScript against an API generated from the MCP schema | a fresh V8 isolate per snippet, no internet, MCP reached through bindings that hold the keys | what the code logs |
| Anthropic code execution with MCP (`jones-kelly-2025-code-execution-mcp`) | code against tools presented as files | the agent's execution environment | "intermediate results stay in the execution environment by default" |
| Anthropic programmatic tool calling (`anthropic-docs-ptc`, `anthropic-2025-advanced-tool-use`) | Python calling tools marked `allowed_callers` | the code execution container | the code's final output |
| Claude Code Code Mode (`claude-code-docs-code-mode`) | JavaScript with `$`, `file()`, `edit()`, `tools.*` | the user's session, each call through its permission rules and hooks | what the script returns or logs |

Reported effects, each the vendor's own measurement: 150,000 to 2,000 tokens on one example
(98.7%, Anthropic MCP post). Average 43,588 to 27,297 tokens on complex research tasks (37%,
advanced tool use post). On BrowseComp and DeepSearchQA, an average of 11% more performance with 24%
fewer input tokens (programmatic tool calling docs). Cloudflare's reason is an argument, not a
measurement: models "have seen a lot of code" and few tool calls.

## 4. Tracing a code action

- **Spans nest.** "Spans can be nested, as is implied by the presence of a parent span ID: child
  spans represent sub-operations" (`otel-traces-concepts`).
- **A tool call is a span.** The GenAI conventions name it `execute_tool {gen_ai.tool.name}`, kind
  `INTERNAL`, with `gen_ai.tool.call.id` required when the provider supplied one, and arguments and
  result opt-in because they may hold sensitive data (`otel-genai-execute-tool`). An agent run is an
  `invoke_agent` span (`otel-genai-agent-spans`). Both are at status Development.
- **The API names the run.** In programmatic tool calling every `tool_use` block has a `caller`.
  For a call from code its `tool_id` "is the `id` of the code execution `server_tool_use` block
  that made the call, so you can match each programmatic `tool_use` to the code execution run that
  produced it" (`anthropic-docs-ptc`).
- **Claude Code does not.** Its OpenTelemetry events report a script's calls under each tool's
  usual name. Calls from code have `tool_use_id` values starting `repl_` or `toolu_cc_`, and when
  several scripts share a `request_id` "the events don't show which piece of code made the call"
  (`claude-code-docs-code-mode`). Claude Code's trace spans (`claude_code.interaction` →
  `claude_code.tool`) must stay off in Code Mode (same page, Requirements), so the span tree is not
  available to a Code Mode seat.

A reader that wants a script and its calls as one unit has to build the parent-child link itself
from what the session records.

## 5. What the factory measured

Verified by Mia on 2026-11-28 in a Code Mode seat, Claude Code 2.1.332 (jgwill/Miadi#1113):

1. Every call a script makes fires PreToolUse and PostToolUse under its usual tool name, with a
   `tool_use_id` of the form `repl_<uuid>` and no field naming its script.
2. The `REPL` call's PostToolUse fires when the script ends, with `tool_response` {`code`,
   `result`, `stdout`, `stderr`, `toolsUsed`, `refusedCalls`}.
3. The transcript writes inner calls as assistant records with `isVirtual: true`.
4. A `REPL` call's tool_result is `(dispatched #N)`. Its output arrives later as an
   `<event kind="repl-eval" eval="N">` in a queue-operation record and in a Poll result.
5. A `repl-mode` record marks the session.
6. A steering correction emitted by a hook on an inner call reaches the model when the script ends.
7. Parallel calls fire their hooks at once. The kit's line writer appended a record and its newline
   in two writes, so 10 of 569 PreToolUse lines of the measuring session held two records, each
   followed by an empty line, and `miadi-hooks-interpret` read 63 of 416 records before it was
   taught to split them. Fixed in the writer (`miadi-session-observability` 0.1.56,
   jgwill/miadi-orchestration-kit 8773bc3) and the reader (`@miadi/hooks-interpreter` 0.14.0).
8. A subagent started from a Code Mode seat also works in Code Mode: its scripts and calls carry
   its `agent_id`, so a call is placed under a script of its own thread.

The scout notes of 2026-11-24 (miadi-chronicle://257, `scratch/t8-scout-code-mode-observability-261124-2611241946/notes.md`) add counts from two sessions:
`tool_input.code` present for every `REPL` PreToolUse (51 of 51, 17 of 17), 185 and 68 inner calls
with `repl_` ids, receipts 47 and 13 with events for 46 and 12 (the rest still running). In the
transcript the inner calls fall after the `REPL` row returned, so the transcript alone does not
place them. The join by `(dispatched #N)` and `eval="N"` rests on two strings with no contract.

Against the documentation: the docs say a script appears as a collapsed Code row, while the JSONL
holds a `tool_use` named `REPL` with `input.code`. The docs say a `PreToolUse` hook matching
`REPL` reads `tool_input.code`, which the factory confirmed.

## 6. The factory review and what was measured

miadi-review://ff18f2b1-ee74-4e40-8746-c1cd37d22d3b, "Engineering Review: Claude Code Experimental
Code Mode", of Chase AI's video https://youtu.be/IyuUR51Mu4I. Version 5, kind
`software-factory-pattern-review`, created 2026-11-19.

| claim in the review | in the factory |
|---|---|
| A script batches calls with `Promise.all` and filters output inside the program before returning | consistent: the session capture records each inner call on its own and the script's returned value in the `REPL` PostToolUse. Token effect not measured |
| Sessions start with about 20,000 fewer tokens, tool descriptions replaced by REPL primitives | not measured |
| Scripts run in the background up to two hours in auto or bypass mode | consistent: the receipt and the later event were measured (section 5). The two-hour limit is in Claude Code's docs, not measured |
| Terminal only, no Remote Control | consistent: chronicle-tui 0.27.1 refuses Code Mode with Remote Control (`767b2942`, jgwill/Miadi#1081), and the docs list Remote Control as unavailable |
| 63% and 71% fewer tokens read on FastAPI and Django tasks, 11 s to 15 s on a single read | the presenter's measurements, not reproduced |

Its Internal Usage section (2026-11-19, marked as intended direction, not authorized) proposes a
context-preparation capability, working name Context Compiler: a Jev read gate selects sources, an
evidence-gathering program runs the permitted calls in parallel, and a context manifest carries the
result to up to three sessions. Specification 02 walks beside its program step.

## 7. What this changes for the three specifications

- **01, interpretable scripts.** The factory builds the link Claude Code does not record: a call
  with a `repl_` id belongs to the script whose run contains it, checked against that script's
  `toolsUsed` and `refusedCalls`, and a call that cannot be placed is shown as not placed. Shaped
  as a parent with child `execute_tool` spans, the reading stays exportable.
- **02, context scripts.** A seat's opening reads (mission, episode, wheel, issues, last digest) are
  the case every provider measures: many reads, filtered in code, a bounded return. Kept beside the
  mission, the script is the "save work to files and resume later" of the MCP post.
- **03, script recipes.** Section 2's libraries, with the provenance they lack: the factory's capture
  names the session, the call and the episode that wrote each script.

## 8. Cautions

- Code Mode is experimental and "may change or be removed in any release" (`claude-code-docs-code-mode`).
  The `repl_` prefix, the receipt and the event strings are observed behaviour, not a contract.
- In Code Mode a `PreToolUse` hook can see a compound command such as `cd 'app' && git push`. A
  guard has to check each part.
- `refusedCalls` can repeat a refused call's input unchanged. A recipe or a reading that copies a
  `tool_response` copies that input too.
- `allowed_callers` "is not a hard API-level block on direct calls" and is not a security boundary
  (`anthropic-docs-ptc`).
- Agent code needs an execution boundary. smolagents warns its local executor is not one. In Claude
  Code the boundary is the permission rules and hooks each inner call passes through.
