# todo-lists-to-structural-tension-charts

Grounds the factory's reading of an agent's TODO list as evidence. A person gives an intention, and
the agent turns it into a flat, ordered checklist. This packet says what that list holds and leaves
out, what the fields that study plans and observed work say about it, and what a later session
needs to rebuild the structure the list dropped as a structural tension chart. Survey plus four
measured runs, two of them doing real work. The capture and the interpreter were built in the same session (jgwill/Miadi#1277,
jgwill/miadi-orchestration-kit#249).

| | |
|---|---|
| address | `miadi-foundation://todo-lists-to-structural-tension-charts` |
| date | 2026-12-13, revised 2026-12-23 |
| method | `deep-research-foundations`, written by Claude Opus 5.5 in session `be56f953-c7b1-4bc4-8f74-aa1161ac1ad7` and revised by Claude Opus 5.6 in session `f6c33dd8-4755-4afd-9ee5-df8685e33596`, with no research lanes, as Guillaume asked ("I don't want some too complex and a lot of sub-agents") |
| verification | mixed: 7 web sources found 2026-12-13 by their records (not read in full), 6 books or papers cited without an online check and marked `verified: false`, and 9 factory measurements on gaia ([`source-ledger.yaml`](./source-ledger.yaml)) |
| grounds | `@miadi/hooks-interpreter` 0.17.0 `todos` (`packages/hooks-interpreter/src/todos.ts`), the `miadi-session-observability` plugins (Claude 0.1.64, Codex 0.1.10) |
| episode | Episode 595 (miadi-chronicle://595), "From to-do list to structural tension chart: creating observability" |
| tracking | jgwill/Miadi#1277 · jgwill/miadi-orchestration-kit#249 · jgwill/miadi-orchestration-kit#250 |

## Verdict

1. **A TODO list holds one part of a structural tension chart, at one level.** Fritz's chart holds
   a desired result, current reality and the action steps between them, and an action step can
   telescope into a chart of its own. The agents' TODO tools hold the steps only: a text, a status,
   and for Claude's task tools a description and `blockedBy`. Neither the Claude nor the Codex tool
   has a field for what the list is for or what is true now. Those live in the person's prompts and
   steerings, which the capture already keeps.
2. **Plans have been hierarchies for sixty years.** Hierarchical plans (Miller, Galanter and
   Pribram), hierarchical task analysis (Annett and Duncan) and HTN planning (Erol, Hendler and
   Nau) all decompose a goal into sub-goals. Surveys of LLM agent planning name task decomposition
   as the first method. The agent may decompose in its reasoning, then writes the result down as a
   flat list.
3. **The revisions are the evidence, more than the list.** Suchman's account of plans as resources
   for situated action, not programs that determine it, says where to look: the moments the agent
   rewords, deletes, adds or reopens an item. The interpreter's change kinds (`added`, `reworded`,
   `status`, `deleted`, `resync`) are those moments, each with the prompt or turn it answered.
4. **Structure is recoverable from an event log, with a model of what to recover.** Process mining
   discovers process models from event logs, and plan recognition infers a plan hierarchy from
   observed actions. Here the model to recover is the chart: the person's words give the desired
   result, tool results and files give current reality, the list's items give the steps, and a
   subagent's own list or an item's description and dependencies give the telescoping.
5. **On gaia the lists are rarely made.** Claude Code 2.1.346 has no TodoWrite, and its task tools
   are off by default: none of the 400 latest Claude sessions called one. Codex 0.175.0 offers
   `update_plan` to `codex exec` only when configured, and in code mode calls it inside JavaScript
   with no hook. The observability exists. The behaviour it observes is mostly switched off. Claude
   Code 2.1.357 and Codex 0.179.0 were the same on 2026-12-23.
6. **A chart needs the words and the files beside the list.** In two sessions at work, the list hid
   a level behind a prefix, and hid a return that a steering had asked for. Both were found by
   reading the prompts, the list, the files and the commits in one order of time.

## Read in this order

1. [`synthesis.md`](./synthesis.md): each field, what the two runs measured, the mapping from the
   captured records to a chart, what two sessions at work showed, what reads a session now, cautions.
2. [`source-ledger.yaml`](./source-ledger.yaml): every source, what it supports, how it was checked.
