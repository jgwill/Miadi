# @miadi/hooks-interpreter

Read another agent's session trace and tell a person what it is doing, and whether to step in.

In the Miadi stack, `@miadi/hooks-core` records what happened in a session. This package reads
those records, and the raw logs other agents write into the same folders, and answers what the
session is becoming. It projects a session into its mission, tools, creations, corrections and
state, writes four short RISE aspects about it, and builds a ceremony entry. It only reads: it
never writes into session data or touches the observed agent's repositories.

Works with:

- `@miadi/hooks-core`: its canonical event map is applied first.
- `@miadi/hooks-gateway`: owns transport and delivery, which this package does not.

```
sessiondata JSONL ──► read.ts ──► InterpreterEvent[] ──► project.ts ──► SessionProjection
                                                             ▲                │
                                                    classify.ts               │
                                              (what each count is worth)      │
                                                                              │
                                                          aspects.ts ◄────────┤
                                                        (4 RISE aspects,      │
                                                         ≤55 words each)      │
                                                         ceremony.ts ◄────────┤
                                                        (built, never written) │
                                                                              │
                       watch.ts ◄── poll ── diff ── emit ONLY what is new ────┤
                       fleet.ts ◄── many sessions, one line each ─────────────┤
                        pane.ts ◄── tmux correlation, confidence not identity ┘
```

## Install / use

```bash
npm install @miadi/hooks-interpreter
```

```ts
import { interpretSession } from "@miadi/hooks-interpreter";

const { projection, aspects, ceremony } = await interpretSession(
  "ace95c7d-9ca8-464b-b4dc-f77157241257"
);
```

```
miadi-hooks-interpret session  <id|dir>   projection: mission, tools, creations, corrections, state
miadi-hooks-interpret aspects  <id|dir>   4 RISE aspects + the ceremony entry
miadi-hooks-interpret agents   <id|dir>   launch/output correlation, orphans named
miadi-hooks-interpret ceremony <id|dir>   the ceremony entry alone
miadi-hooks-interpret watch    <id|dir>   poll; print ONLY what is new since the last emission
miadi-hooks-interpret pane     <id|dir>   best-effort tmux correlation, confidence and candidates
miadi-hooks-interpret fleet               one line per session across the whole capture root

  --json  --root <dir>  --no-dedupe  --include-aggregate  --include-transcripts  --max-bytes <n>
  watch:  --interval <ms>  --once-on-change  --quiet  --ticks <n>
  fleet:  --since <45m|2h|3d>  --limit <n>
```

Session root: `--root`, else `$MIADI_SESSIONDATA_ROOT`, else `/src/_sessiondata` (the same
default `hooks-core` uses). The package ships compiled CommonJS in `dist/` and runs on Node 24.

## How it reads

- **Five producers, five shapes.** Claude, Codex, Gemini, Hermes and openclaw write different
  JSONL into the same folders. The reader takes all of them, including pretty-printed JSON
  inside a `.jsonl` file. Alias ledgers holding identical records are collapsed. Aggregate
  ledgers that repeat every other file are skipped unless `--include-aggregate` is given.
  Large files are streamed and cut at `--max-bytes` (64 MiB by default), and a cut file is
  named in the report.
- **Time is stated, not assumed.** Where a producer writes no timestamp (Claude writes none),
  an event's time is the file's modification time, an upper bound, and is flagged
  `at_inferred`. `report.ordering` says how far the order of events can be trusted, and tool
  calls are paired without relying on it.
- **Aspects are assembled, not generated.** Same projection, same bytes: no model, no network,
  no key. Each of the four aspects is at most 55 words, by construction. A detail is added only
  while it fits, so the desired-state sentence is never the part that gets cut.
- **Corrections carry their evidence.** Each correction a person made is graded:

  | confidence | meaning |
  |---|---|
  | `rejected-tool-recorded` | the record names the tool the person rejected, with their words |
  | `distinct-feedback-field` | a correction-only field carried the text, with no rejected tool |
  | `ledger-filename-only` | only the name of the file it landed in says it is a correction |

  A record contradicted by the session itself (it is the first prompt, or it is the mission)
  moves to `corrections_disputed` with its reason, unless it names a rejected tool. Nothing is
  dropped silently. A `ledger-filename-only` count is a ceiling on redirections, not a count
  of them.
- **Plans are derived.** `plan_or_pde.proposed` is derived from `ExitPlanMode`,
  `exit_plan_mode` and `update_plan` tool calls, and kept out of the main stream so a
  derivation is never mistaken for a capture.
- **`watch` polls.** Producers replace their files by rename, which leaves a file watcher
  silent. `watch` checks every `--interval` (3 s by default), prints only what changed, and
  has no channel back to the observed agent. Steering belongs to the surface that owns the
  agent.
- **`pane` reports confidence.** No event on disk carries `TMUX_PANE`, so a session is matched
  to a tmux pane by working directory, and a pane is named only when the match is unique.
- **`fleet` scans everything and projects a bounded number.** What `--limit` left out is
  named in `bounds.not_projected`.
- **The ceremony entry is built, never written.** `buildCeremonyEntry()` returns it with
  `written: false` and a `store_hint`, and the caller decides where it goes.

## Reading the report

`ReadReport` is the honesty surface. Nothing vanishes quietly:

```
files_read / files_skipped     every skip states its reason
lines_seen / records_parsed
malformed_skipped              lines that never became JSON
multiline_recovered            pretty-printed records rescued
duplicates_collapsed           alias-ledger records collapsed
truncated_files                read cut short; tail NOT read
unmapped_native_events         native names no map claimed, with counts
ordering                       how far the array order can be trusted
```

## Boundary

`hooks-interpreter` owns:

- reading and normalising heterogeneous sessiondata JSONL into `InterpreterEvent`
- projecting a session into mission / tools / creations / corrections / state
- RISE aspect emission under an enforced word budget
- subagent launch↔output correlation, orphans included
- building the ceremony entry

`hooks-interpreter` does **not** own:

- provider hook behaviour or JSONL writing (that is `hooks-core`)
- transport, ledger or worker dispatch (that is `hooks-gateway`)
- writing into the Medicine-Wheel store, or any act on the Implementer's repos

## Limits

It makes a long run legible, not steerable, and it cannot tell who it is watching. "Live" means
within `--interval`, and only for what a producer has already written to disk. There is no
`trace_id` in the data and no cross-session causality: two sessions that worked on the same
thing are two rows.
