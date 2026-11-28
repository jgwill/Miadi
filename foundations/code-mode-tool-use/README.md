# code-mode-tool-use

Grounds the factory's Code Mode seats: what the research and the providers say about an agent that
acts by writing a program whose calls are its tool calls, instead of one tool call per turn, and
what makes such a session readable afterwards. Survey only. Nothing in the code was changed.

| | |
|---|---|
| address | `miadi-foundation://code-mode-tool-use` |
| date | 2026-11-28 |
| method | `deep-research-foundations`, one Opus-class lane with WebSearch and WebFetch, dispatched by Mia (Opus 5.5) from session `3623a66e-66f8-4beb-9199-ad542621ef4d`, miadi-tmux://mia@gaia:t8-ensure-codemode-session-observable-cockpit-2611280637 |
| verification | mixed: 17 web sources read 2026-11-28, all verified. 5 factory sources read from an issue, a commit, scratch notes, a kit skill and one review. 2 sources marked `verified: false` and one more claim under `not_verified` ([`source-ledger.yaml`](./source-ledger.yaml)) |
| grounds | `rispecs/code-mode-tool-use/` (rise://jgwill/Miadi/rispecs/code-mode-tool-use/README.md) |
| tracking | jgwill/Miadi#1114 (this packet and the specifications) · jgwill/Miadi#1113 (Code Mode in the session capture and the cockpit) |

## Verdict

1. **Code as the action is an established line of research.** ReAct interleaves reasoning with one
   action per step. CodeAct makes the action a Python program and reports up to 20% higher success
   and up to 30% fewer actions across 17 models. PAL and Program of Thoughts hand the computation to
   an interpreter. The gain comes from control flow and data flow inside one action.
2. **Four providers built the same shape between 2024 and 2026.** smolagents, Cloudflare, Anthropic
   (API and Claude Code) present tools to the model as functions in code, run the code outside the
   model, and let only what the code returns enter the context. Their token figures are each
   vendor's own measurement on its own examples.
3. **A code action is readable afterwards only when each call names the run that made it.**
   Anthropic's API does this with `caller.tool_id`. OpenTelemetry does it with a parent span.
   Claude Code's Code Mode does not: an inner call carries a `repl_` id and no field naming its
   script (measured 2026-11-28). The factory's readers have to place each call under its script,
   which is jgwill/Miadi#1113.
4. **Kept code becomes a skill.** Voyager and DynaSaur keep generated code as a library for later
   tasks, and Anthropic describes saved working code plus a `SKILL.md` as a skill. The factory's
   session capture already keeps every script's code.

## Read in this order

1. [`synthesis.md`](./synthesis.md): each field, what the factory measured, the factory review's
   claims and which were measured, what this changes for the three specifications, cautions.
2. [`source-ledger.yaml`](./source-ledger.yaml): every source, what it supports, how it was checked.

## Context layer

**Terms.**

- *Code action*: one action whose content is a program. The calls it makes are its children.
- *Script*: in Claude Code's Code Mode, the JavaScript of one `REPL` call.
- *Inner call*: a tool call a script makes (`$`, `file()`, `write()`, `edit()`, `tools.*`). It fires
  PreToolUse and PostToolUse under its usual tool name (Bash, Read, Write, Edit, `mcp__…`) with a
  `repl_<uuid>` id.
- *Receipt* and *event*: a `REPL` call returns `(dispatched #N)` at once. The script's output arrives
  later as `<event kind="repl-eval" eval="N">`, joined by the number.
- *Programmatic tool calling*: the Anthropic API's name for the shape, with the code in a code
  execution container.
- *Session capture*: the hook records under `/src/_sessiondata/<session>/` written by the kit's
  `miadi-session-observability` plugin. "Capture" alone is ruled for the device domain
  (`rispecs/capture/capture-vocabulary.spec.md`), so this packet says *session capture*.
- *Recipe*: a script that worked, kept with its lineage so another agent reruns it. A factory word
  this packet introduces for `rispecs/code-mode-tool-use/03-script-recipes.spec.md`, not a term
  from the sources.

**Fields.**

| # | field | discipline | what it gives this packet |
|---|---|---|---|
| 1 | Code as the agent's action | language-model agents | CodeAct, ReAct as the one-call-per-turn baseline, PAL, Program of Thoughts |
| 2 | Executable skill libraries | lifelong-learning agents | Voyager, DynaSaur: generated code kept and reused |
| 3 | Provider implementations | software engineering practice | smolagents CodeAgent, Cloudflare Code Mode, Anthropic code execution with MCP, programmatic tool calling, Claude Code Code Mode |
| 4 | Tracing a code action | observability engineering | OpenTelemetry traces, the GenAI `execute_tool` span, Claude Code's OpenTelemetry events |
| 5 | Factory evidence | this repository | jgwill/Miadi#1113 measurements, the scout notes of 2026-11-24, the factory review miadi-review://ff18f2b1-ee74-4e40-8746-c1cd37d22d3b |

**Source quality.** Papers are cited from arXiv with the venue their comments field gives. Vendor
posts and documentation were read on 2026-11-28. The OpenTelemetry GenAI conventions are at status
Development. Factory evidence comes from its issues, commits, scratch notes and reviews, never from a
raw session capture (those are read through `miadi-hooks-interpret` only).

**Crosswalk.** `agent-harness-and-controlled-language/` grounds the guards, which apply to inner
calls (the session-lookup guard refused two inner Bash calls, jgwill/Miadi#1113).
`tracing-provider-vocabulary/` keeps "trace" as the word for one run record.
`self-improving-agent-loops/` holds the rule a recipe's check follows: a score the agent cannot
write. `agentic-skill-lineage-knowledge-weaving/` holds skill lineage. EURY/QMD is offline
(`AGENTS.md`), so no index is updated.

## Intent understanding

**Current reality.** Since jgwill/Miadi#1081 and jgwill/Miadi#1082, factory seats start in Code Mode
(`mctgocm`, `mctshcm`, `mctdraftcm` in `scripts/fn_miadi.sh`, and New session in the cockpit). A seat
writes one script per step, and the harness records each call the script makes. The readers
(`miadi-hooks-interpret`, the cockpit's dialogue) show a script as one opaque call surrounded by
calls that belong to nobody. No packet said what this way of working offers the factory.

**Guillaume, 2026-11-28.** "the efficiency observed by many of the YouTube contributors that we
reviewed actually goes so much forward toward that direction where the agent are actually generating
code to execute their tool calling"

**Desired outcome.** The factory reads a Code Mode session as the scripts it ran, a seat makes its
context in one script kept beside its mission, and scripts that worked are kept as recipes that other
agents rerun, each naming the session that wrote it.

**Who this is for.** Agents that write or read Code Mode sessions, the keepers of
`@miadi/hooks-interpreter`, tide-runtime and jgwill/miadi-orchestration-kit, and Guillaume, who
decides what the factory keeps.

**Decisions it supports.** The three specifications of `rispecs/code-mode-tool-use/`.

## Not done

- No field files. Each field is its section in `synthesis.md` plus its ledger entries.
- No token or turn count was measured in factory seats. The figures quoted are the sources'.
- Nothing was built.
