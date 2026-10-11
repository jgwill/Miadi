# @miadi/hooks-interpreter

Read another agent's session trace and tell a person what it is doing, and whether to step in.

In the Miadi stack, `@miadi/hooks-core` records what happened in a session. This package reads
those records, and the raw logs other agents write into the same folders, and answers what the
session is becoming. It projects a session into its mission, tools, creations, corrections and
state, writes four short RISE aspects about it, and builds a ceremony entry. It only reads: it
never writes into session data or into the observed agent's repositories. `digest` runs
read-only git commands in those repositories to check commits.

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
                        pane.ts ◄── tmux correlation, confidence not identity ┤
                      digest.ts ◄── what an inventory needs, bounded ─────────┘

binding line ──┐
live registry ─┼──► sessions.ts ──► SessionJoin: live pane, recorded pane, team, episode,
inventory ─────┘                    inventory snapshot, keyed by session id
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
miadi-hooks-interpret digest   <id>...    bounded: prompts, last reply, commits vs origin, pushes
miadi-hooks-interpret join     [<id>...]  session id → live pane, team, episode, inventory record

  --json  --root <dir>  --no-dedupe  --include-aggregate  --include-transcripts  --max-bytes <n>
  watch:  --interval <ms>  --once-on-change  --quiet  --ticks <n>
  fleet:  --since <45m|2h|3d>  --limit <n>
  digest: --no-git
  join:   --episode <folder>  --live  --inventory <dir>  --registry <dir> (repeatable)
```

Session root: `--root`, else `$MIADI_SESSIONDATA_ROOT`, else `/src/_sessiondata` (the same
default `hooks-core` uses). The package ships compiled CommonJS in `dist/` and runs on Node 24.

## The digest

`digest` answers what an agent needs to judge a session, in one call and a few thousand
characters per session, so that agent never reads the raw ledgers or the transcript:

- **prompts:** how many came from a person and how many from other sessions or the harness
  (`<cross-session-message>`, task notifications, local commands), the mission, and the last
  twelve a person typed. The last three keep 800 characters, the others 200.
- **last reply:** the main session's last `assistant.stop`, never a subagent's. A long reply
  keeps its first 600 and last 1,800 characters, because a named next step sits at the end.
- **typed:** the time and opening words of the last text typed into the session, from the
  tail of its transcript. A seat that steers with `tmux send-keys` lands there exactly as a
  person does, so it is not called the person's.
- **commits:** from Claude Code's own `tool_response.gitOperation` when it recorded one, else
  from git's output (a quiet `git commit -q` records nothing). Each is checked in the tree it
  was made in: the origin's `owner/repo`, and whether a remote-tracking branch holds it. A
  commit that a later rebase replaced is not on origin, and `git cherry` then says whether its
  change is on origin's default branch under another sha (`rebased, change on origin`).
- **state:** the session's state, where closed comes from the last start or end on its
  binding line when it has one. A resumed session is not reported closed because an earlier
  run ended.
- **pushes, pull requests, files written,** and how many subagent replies came back.

Measured 2026-10-07 on gaia: four sessions in 1.1 s and 26 KB, where three agents reading
the same kind of sessions raw had taken 180 to 210 KB of tool output each.

## The join

`join` answers where a session stands now, keyed by its session id. It reads three sources
for what each one is:

- **The binding line**, `<root>/data/terminal_bindings.jsonl`. The session-observability hooks
  append one line per session start, rename, end or observation, with the pane, team and
  episode at that moment. This is history: each field takes the newest line that carries it,
  so an end line with no pane keeps the pane recorded before it.
- **The live registry**, `~/.claude/sessions/<pid>.json` by default (`--registry` adds others).
  Claude Code keeps one entry per running session with its tmux pane now. An entry counts
  only while its pid runs and is the same process (`procStart` equals the start time in
  `/proc/<pid>/stat`), so a reused pid never makes a dead session look live.
- **The inventory**, `<dir>/<session_id>.json` with `--inventory <dir>`. It is read as a dated
  snapshot (`modified_at`). Its stored pane is never used.

The pane to steer or peek is `live.pane_id`. `recorded` stays beside it with the time it was
written. A recorded pane is never promoted to a live one, because after a tmux restore
another occupant may hold it. An episode whose `source` is `declared` is the exported
`MIADI_CHRONICLE_PROD_EPISODE` fallback, so it binds no session to that episode.

```ts
import { sessionJoins, observeEpisodeSessions, parseBindingLines } from "@miadi/hooks-interpreter";

const [me] = sessionJoins({ sessionIds: [sessionId], inventoryDir });
me.live?.pane_id;   // where it runs now, or no live block when it does not run here

// pure, no fs: the sessions that worked in one episode, from lines the host read
observeEpisodeSessions(parseBindingLines(jsonl), "2026-10-10-episode-552-what-an-episode-holds");
```

No join or observation carries `argv`, `cwd`, `transcript_path` or `pid`.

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
