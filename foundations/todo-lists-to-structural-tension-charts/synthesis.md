# Synthesis: from a TODO list to a structural tension chart

Date 2026-12-13. Sources by id in [`source-ledger.yaml`](./source-ledger.yaml).

## Context layer

| term | meaning here |
|---|---|
| TODO list | the checklist an agent keeps with a tool: Claude Code's `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet` (2.1.x) or `TodoWrite` (earlier), Codex's `update_plan` |
| todos ledger | `_claude_todos.jsonl`, `_codex_todos.jsonl`: one normalized line per call, in the session folder |
| timeline | what `miadi-hooks-interpret todos <session>` folds from the ledger: each list, each call, what it changed |
| structural tension chart (STC) | Fritz's chart: desired result, current reality, action steps; an action step can be a chart of its own (telescoping) |
| steering | a person's words to a running session after its opening prompt |

Fields, each one a separate question: (1) structural dynamics, (2) hierarchical planning and task
analysis, (3) plans and situated action, (4) recovering structure from event logs, (5) relational
research paradigms.

## Intent

Guillaume, 2026-12-13: a TODO list "is something flat… something linear that doesn't consider some
structure. Therefore, we need observable of that fact", so that the lists can be transformed later
"into what we call structural tension chart, which have different level of hierarchy and relational
structure". The packet serves the session that does that transformation, and the people who will
judge whether a chart rebuilt from a session is faithful to it. It supports one decision: what that
session reads, and what it writes.

## 1. Structural dynamics (fritz-1989, fritz-1999, systems-thinker-fritz)

Fritz defines structural tension as the difference between a desired result and current reality,
and the chart puts the two and the action steps in one view. Practitioners describe telescoping:
an action step of a master chart becomes the desired result of a smaller chart with its own reality
and steps. Fritz separates creating, which brings a result into being, from problem solving, which
takes action to make something go away; he describes the second as producing oscillation.

What the agents' lists hold, measured on the live runs (factory-claude-run, factory-codex-run):

| chart part | Claude task tools | Codex `update_plan` |
|---|---|---|
| desired result | none | none |
| current reality | none | none; the optional `explanation` says why a change was made |
| action steps | `subject`, `description`, `status`, `activeForm`, `owner` | `step`, `status` |
| relations between steps | `blockedBy`, `blocks`, and order | order only |
| telescoping | a subagent's own TodoWrite list (`todos@<agent>`); the task list is shared with subagents | a child transcript's list (`plan@<agent>`) |

## 2. Plans as hierarchies (miller-1960, annett-1967, erol-1994, huang-2024)

Miller, Galanter and Pribram described plans as hierarchies of nested units. Hierarchical task
analysis decomposes a goal into sub-goals and plans that order them. HTN planning formalizes the
same decomposition and its complexity. Huang et al. survey LLM agent planning and list task
decomposition first among its methods. An agent with a flat checklist tool can decompose in its
reasoning and still record one level. The hierarchy, when there was one, is in the transcript's
reasoning and the subagent launches, not in the list.

## 3. Plans and situated action (suchman-2007)

Suchman argues that plans are resources for action, not programs that determine it, and that the
course of action is formed in the situation. For a TODO list this places the evidence in its
revisions. In the Codex run the agent reworded "Draft an outline" into "Outline the opening, two
supporting points, and close" and said why in `explanation`. In the Claude run a task was reworded
and another deleted. Each such change answers a prompt, a tool result or a steering, and the
ledger names the prompt (`prompt_id`) or the turn (`turn_id`) so the two can be read together.

## 4. Recovering structure from an event log (vanderaalst-2016, kautz-1986, otel-genai-agent-spans)

Process mining discovers a process model from an event log, then checks conformance between the
log and the model. Plan recognition infers the plan an actor follows from the actions observed.
Both recover structure from a sequence, and both need a model of what to recover. The model here is
the chart. OpenTelemetry's generative AI agent conventions, still in Development status, name a
`plan` span beside `invoke_agent` and `execute_tool`: a standard place where a harness could one
day emit what the factory now derives from tool calls.

The mapping a later session can apply:

| chart part | read from | in the capture |
|---|---|---|
| desired result | the opening prompt and each steering, in the person's words | `_claude_UserPromptSubmit.jsonl`, `_codex_UserPromptSubmit.jsonl`, the steering ledger, an episode's `.pde/` |
| current reality | what the agent found and changed | tool results, `_claude_files_written.jsonl`, `written/`, commits in `_claude_publications.jsonl` |
| action steps | the list's items in their last state, and the ones deleted | `_<harness>_todos.jsonl`, folded by `todos` |
| telescoped charts | a subagent's list, an item's description and `blockedBy` | `list` `todos@<agent>` or `plan@<agent>`, `item.description`, `item.blocked_by` |
| advancing or oscillating | status moving forward against items reopened, reworded back and forth, or deleted and re-added | the timeline's change kinds per item |
| a change of understanding | a rewording or deletion right after a steering | timeline steps joined to prompts by `prompt_id` or `turn_id` |

## 5. Relational paradigms (wilson-2008, bartlett-2012)

Wilson describes research as relational: knowledge is held in relationships, and a method is
accountable to them. Bartlett, Marshall and Marshall describe Two-Eyed Seeing, the Mi'kmaw
guiding principle of learning to see with the strengths of Indigenous knowledges and of mainstream
knowledges together. Guillaume names the bias the flat list carries: work read as a sequence of
problems to clear, with no structure around it. A chart rebuilt from a session reads each step in
relation to the intention it serves and to the steps beside it. The sources ground that reading.
They do not make a chart Indigenous, and this packet does not claim so.

## What the next session needs (jgwill/miadi-orchestration-kit, the recommendation issue)

1. **Inputs, in one read.** The prompts and steerings in order, the todos timeline with its change
   kinds, the files and commits, and the PDE if one exists. `miadi-hooks-interpret digest` and
   `todos` give the first three today. Nothing yet joins them into one document.
2. **One chart per intention.** The desired result in the person's words, current reality from
   evidence with its source, action steps from the list in their last state, telescoped where a
   subagent list or a dependency shows a level. Oscillation is marked where the timeline shows it.
3. **Then the work.** The chart shows what the flat list left out. The same session either
   restructures the remaining work as charts or finishes it, reviews it and revises it in another
   pass over the code.
4. **The lists have to exist.** On gaia the task tools are off by default and `update_plan` is off
   in `codex exec`. A seat whose work is to be charted needs them on.

## Cautions

- A missing list is not a missing plan. Most sessions on gaia have no TODO tool at all.
- The two runs were asked to make, change and complete a list. They show the shapes, not how an
  agent uses a list unprompted.
- Lists without ids (TodoWrite, `update_plan`) are diffed by text, then by position. A reordering
  combined with a rewording can be read as two rewordings.
- A Codex code-mode call whose argument is a variable is listed as `unparsed`; its list is unknown
  at that step.
- Fritz's own texts were not read online for this packet. The definitions above follow the books
  as remembered and one secondary source (see the ledger), and should be checked against the books.
