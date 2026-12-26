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

side ledgers (_terminal_binding, _claude_files_written, _claude_publications)
   └──► read.ts as side_ledger records ──► project.ts: binding, files_written,
        publications, creations with their copies under written/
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
miadi-hooks-interpret activity <id>...    when each was last active: last typed text and last reply,
                                          from the transcript; a start or resume is not activity
                                          (--idle-over <days> keeps only the idle ones)
miadi-hooks-interpret join     [<id>...]  session id → live pane, team, episode, inventory record
miadi-hooks-interpret memory   [<key>]    what Claude memorized: the newest copy of each memory file
miadi-hooks-interpret search   <words>    which sessions said, wrote, ran or committed it, with the moments
miadi-hooks-interpret draft    <uri>      one saved Tide draft by its miadi-tmux address

  --json  --root <dir>  --no-dedupe  --include-aggregate  --include-transcripts  --max-bytes <n>
  watch:  --interval <ms>  --once-on-change  --quiet  --ticks <n>
  fleet:  --since <45m|2h|3d>  --limit <n>
  digest: --no-git
  join:   --episode <folder>  --live  --inventory <dir>  --registry <dir> (repeatable)
  search: --since <t>  --until <t>  --team <id>  --session <id>  --kind <k,...>
          --limit <n>  --moments <n>  --budget <ms>
```

Session root: `--root`, else `$MIADI_SESSIONDATA_ROOT`, else `/src/_sessiondata` (the same
default `hooks-core` uses). The package ships compiled CommonJS in `dist/` and runs on Node 24.

## A draft before launch

Run this on the host and as the Unix account named in the address:

```sh
miadi-hooks-interpret draft 'miadi-tmux://account@host/session' --json
```

This reads the version saved by `tide drafts list --json --text`. It uses the draft's
reserved session ID when tmux has one, so a rename can still resolve to the saved draft.
The plain command prints the saved shell line. `--json` includes the draft ID, state,
version, saved pane, launch target and text. Drafts with no unique open match return
an error. A draft waiting for its first Tide observation becomes readable once Tide saves it.

## The digest

`digest` answers what an agent needs to judge a session, in one call and a few thousand
characters per session, so that agent never reads the raw ledgers or the transcript:

- **prompts:** how many came from a person and how many from other sessions or the harness
  (`<cross-session-message>`, task notifications, local commands), the mission, and the last
  twelve a person typed. The last three keep 800 characters, the others 200. A prompt the
  person attached images to carries them under it (0.13.0).
- **images:** the images people attached to prompts, by prompt, with the absolute path of each
  kept file, so a reader replaying the session opens the screenshot beside the words that came
  with it. A prompt older than the twelve listed is named with the start of its text.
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
  run ended. A stamped session-end record newer than the binding line's last start closes the
  session: hermes writes a binding start and no binding end.
- **pushes, pull requests, files written,** and how many subagent replies came back.
- **published:** the Artifact pages, GitHub issues, comments, pull requests, releases and npm
  versions in the session's publication index, with the prompt each one answered. Commits
  from the index join the commit list, checked in the tree the index recorded.
- **created:** each path with the newest copy of it under the session's `written/` folder,
  when the session has a files-written index, so a reader opens the file a session wrote even
  after it was moved or deleted.
- **memory:** each memory file the session wrote under `<config>/projects/<key>/memory/`, with
  its type and description read from the copy and the path of the copy. `MEMORY.md` is marked
  as the index.
- **binding:** the session's name, team, episode, pane and host from its binding line, and
  the miadi-run mission that started it: the pinned tracing prompt (`miadi-tracing:<domain>/prompt/<name>@<version>`)
  and its trace.
- **ceremony** (0.19.0, jgwill/Miadi#1124): each ceremony the session was started for, by its address, with its role
  and its participation: `miadi-ceremony://<id> as worker (participation p2)`. `named, no participation written` says
  that the ceremony was named at the launch and that no place was written there. Whether the session still takes part
  is on the wheel: `GET /api/participations?session_id=<id>` on a Miadi answers it.

Measured 2026-10-07 on gaia: four sessions in 1.1 s and 26 KB, where three agents reading
the same kind of sessions raw had taken 180 to 210 KB of tool output each.

## Search inside sessions

`search <words>` answers which sessions said, wrote, ran or committed something, so a reader
finds a session without opening the capture's files. A moment matches when it holds every
word, without regard to case. `"a phrase"` is one word, and `owner/repo#n` also matches that
issue's or pull request's URL, and `#n` in a commit of that repository.

| kind | what it is |
|---|---|
| `prompt` | what a person typed |
| `message` | a prompt another session or the harness wrote (a task notification, a cross-session message) |
| `reply` | the main agent's text: each stamped turn of the progressive ledger, and a turn's last message when no stamped turn holds it |
| `command` | a command a tool ran |
| `file` | a file written, from the files-written index, else a write tool's input |
| `commit`, `push` | from the publication index, else from what git printed |
| `publication` | an issue, comment, pull request, page or release |

Each session comes with its name, team, episode and host from the binding line, how many
moments matched by kind, and the newest moments (5 by default, `--moments`), each with its
kind, time and an excerpt of at most 200 characters around the first word. A time marked
`at_inferred` is an upper bound: Claude stamps no hook record, so a prompt's time is the first
stamped record of the same prompt, else the ledger's last write.

`--since` and `--until` take a duration back from now (`2h`, `3d`), a date or an ISO time.
`--team` reads the binding line's team, `--session` takes ids or prefixes of 8 characters or
more, `--kind` takes kinds from the table.

The scan stats every session directory. The read goes newest first and stops once `--limit`
sessions matched (10 by default) or `--budget` milliseconds passed, and `bounds.not_read`
names how many candidates it left. A ledger is parsed only when its bytes hold every word,
and then only its lines that hold them. Measured 2026-11-10 on gaia: "Konsole" over the
newest 380 of 6,047 sessions in 9 s, and a word in no session over all of them (4.2 GB) in
27 s.

```ts
import { searchSessions } from "@miadi/hooks-interpreter";

const { sessions, bounds } = await searchSessions({ query: "Konsole", since: "3d", limit: 5 });
```

## What Claude memorized

Claude Code keeps a project's memory in `<config>/projects/<key>/memory/`, one Markdown file
per memory and `MEMORY.md` as its index, readable by the user that ran the session only.
The capture copies each memory file a session writes to that session's `written/` folder.
`memory` lists the newest copy of each file across the capture root, by project, with its
type, description, the session that wrote it, how many writes the capture holds, and the
copy's absolute path, so an agent that is not Claude, or runs as another user, can read it.
`memory <key>` keeps the projects whose key contains `<key>`.

A session's projection carries the same notes as `memories`. They come from
`_claude_memory.jsonl` when the capture keeps it, else from the files-written lines whose path
is a memory file. A memory file removed later is still listed, because the capture does not
see removals. Measured 2026-10-30 on gaia: 68 memory files in 8 projects, read from 149 session
folders in 1.5 s.

## Images attached to a prompt

The hook record of a prompt holds its text only. Since plugin 0.1.50 the kit's capture keeps
each image a person attached, from the iOS app, the web or a paste, in the session folder with
one line in `_claude_images.jsonl`: under `images/<message_uuid>/` since plugin 0.1.52 (layout
2), under `images/<prompt_id>/` before. Since 0.13.0 that index is read as a side ledger, and a
prompt meets its images:

- by the prompt id both records carry;
- when several captured prompts share that id (queued messages), by the start of the prompt's
  text, which a layout 2 line carries as `prompt_text`;
- not at all when the line's id sits on several transcript lines (`prompt_lines` > 1) and its
  text matches no prompt: a forked session's copied history carries one id on every copied
  prompt, and those images belong to prompts the fork never received (0.13.1).

`projection.images` holds every line of the index, in index order, each with `prompt_seq`, the
`seq` of the prompt it was joined to, or `null`. `projection.prompts[].images` holds the same
objects under their prompt, in the order the person attached them, with `path` relative to the
session dir, `media_type`, `bytes`, `sha256`, and `kept_from`: `file` for the original Claude
Code saved for an upload, `transcript` for one decoded from the transcript, which may be
downscaled. `digest` lists each prompt's images under it with absolute paths, and an `images`
line counts every transcript line that carried images, lists the last twelve, and names those
joined to no captured prompt with the start of their own text. `session` gives the counts.

Measured 2026-11-19 on gaia: the 14 photos of one prompt of session 5ffaf964, all from the
uploaded originals.

## TODO lists and how they changed

Since 0.17.0 `todos <id>...` rebuilds each TODO list an agent kept: every call that changed it,
what the call added, reworded, moved between statuses or deleted, and the list as it ended.
`--items` prints the whole list after each call, `--json` the timeline (`buildTodoTimeline`).
The digest names each list with its call count, how it ended, and its open items.

It reads the capture's todos ledger, a side ledger of one normalized line per call:
`_claude_todos.jsonl` (claude kit 0.1.64: `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`,
`TodoWrite`) and `_codex_todos.jsonl` (codex kit 0.1.10: `update_plan`, including the calls
Codex code mode makes inside `exec`). A Claude session captured before the ledger is read from
its PostToolUse records with the same normalization (`todoRecordFromHook`).

- **Lists.** `tasks` is Claude Code's task list, one per session and shared with its subagents.
  `todos` is a TodoWrite list and `todos@<agent_id>` a subagent's. `plan` is Codex's checklist.
- **Task tools carry ids**, so an update is applied to its task: a `subject` is a rewording, a
  `status` a move, `deleted` a deletion. A `TaskList` or `TaskGet` is compared with what was
  folded; a disagreement is a `resync` change, never a silent overwrite.
- **TodoWrite and update_plan send the whole list** without ids. Two lists are matched by text,
  then an unmatched item where an unmatched one stood is the same item reworded; the rest are
  added or removed (`diffTodoLists`). Since 0.18.1 an open item written where a completed one
  stood is another step, so a new plan over a finished one reopens nothing. A Codex call whose argument was code the capture did not
  run (`op` `unparsed`) leaves the list as it was and says so.

Measured 2026-12-13 on gaia with Claude Code 2.1.346 and Codex 0.175.0: a picnic and a talk
list, each created, reworded, extended and completed by a live agent.

## A session in order of time

Since 0.18.0 `timeline <id>` puts one session in one document, in order of time: the opening
prompt (`P1`), each steering (`S1`, `S2`…), each change of a TODO list, the files written and the
commits, then the lists as they ended with what was deleted from them. It prints Markdown, and
`--json` gives the same view (`readTimeline`, `renderTimeline`). Times are UTC.

- **What an entry answers.** Each step, file and commit names the words it answers, by Claude's
  `prompt_id` or Codex's `turn_id`. A text typed while the agent works carries the running turn's
  id, so an entry answers the latest words at or before it that carry its id. A turn that a
  notification opened answers the latest words before it, and `answers_by` says `time`.
- **Where a time comes from.** Claude's hook records carry none, so the transcript gives it,
  joined by `tool_use_id` or by the words. `at_source` names it for each entry: `transcript`,
  `capture` (the record's own), `same_call` (another ledger's), `bound` (a prompt placed at the
  first call of its turn, so it was typed no later) or `unknown` (listed last).
- **Bounds.** At most `--limit` entries (default 150). The words are kept first, then the steps
  that changed what the list says, the commits, the status moves and the files. A gap stands
  where entries were left out and counts them by kind. `--since`, `--until` and `--kind` narrow
  the view. Files written one after the other are one entry. A long text is cut, and `--full`
  prints it whole. The section "Left out" names every bound that took something away.
- **Where a list went back on itself.** Under each list: an item completed and then reopened, a
  wording returned to, an item deleted and added again (`todoReturns`).
- **Whose captures.** The session's folder, each ledger in it and the transcript are opened only
  when the account that runs the command owns them. Another account's session is refused.

A message another agent's session sends through a steering inbox is no prompt record and is not
in the view. A capture without a files-written index lists only the files a write tool or a patch
named, and says so.

Measured 2026-12-23 on gaia: a session of five days (16 typed texts, 18 groups of files, 7
commits) reads in 2.1 s and 15,600 characters.

## The join

`join` answers where a session stands now, keyed by its session id. It reads three sources
for what each one is:

- **The binding line**, `<root>/data/terminal_bindings.jsonl`. The session-observability hooks
  append one line per session start, rename, end or observation, with the pane, team and
  episode at that moment. This is history: each field takes the newest line that carries it,
  so an end line with no pane keeps the pane recorded before it. A session asked for by id
  that this file does not hold is read from its own copy, `<root>/<id>/_terminal_binding.jsonl`.
- **The live registry**, `~/.claude/sessions/<pid>.json` by default (`--registry` adds others).
  Claude Code keeps one entry per running session with its tmux pane now. An entry counts
  only while its pid runs and is the same process (`procStart` equals the start time in
  `/proc/<pid>/stat`), so a reused pid never makes a dead session look live.
- **The inventory**, `<dir>/<session_id>.json` with `--inventory <dir>`. It is read as a dated
  snapshot (`modified_at`). Its stored pane is never used. Since 0.6.0 the snapshot carries
  what the record says by title: `mission`, `episode`, `work_completed`, `held_decisions` and
  `next_steps`, each entry with whom it waits on when the record names one; since 0.7.0 also
  `repo` (`owner/repo`), `tmux_session_name` and `evidence` (the refs of `links.evidence`); since 0.10.0
  `trace` (the `owner/repo@sha` refs of `links.trace`), `related` (episodes, issues, circles,
  ceremonies, foundations, sessions), `missions` (`{id, how, given_at, episode}`) and `capabilities`
  (`{capability, relation, version, evidence}`). The keeper's
  descriptions and file lists stay in the record. With `episode` and `inventoryDir` together,
  `sessionJoins` also returns the sessions whose record names that episode folder, including a
  session whose line carries only the `declared` fallback and one no line on this host holds.

**Ceremonies (0.19.0, jgwill/Miadi#1124).** A session's join and observation carry `ceremonies: [{ id, role?,
participation?, source? }]`, one entry per ceremony its lines name, in first-seen order. A later line that names the
ceremony without its participation never removes it.

**Missions (0.8.0, jgwill/Miadi#868).** `linkMissions(joins, missions)` gives each session the
missions it belongs to, in `missions: [{ id, how, of? }]`. `sessionJoins` does the same when you
pass `missions` (what a host reads from miadi-run's records: `id`, `promptName`, `seats`,
`signers`). `how` is one of four values, strongest first:

- `received`: its `session.mission` line, or the record's seat.
- `signed`: it wrote one of the mission's events.
- `fork-of`: it was launched with `--resume <id> --fork-session` from a session that belongs, and `of` names that session. The join keeps only the parent id, as `fork_of`, never argv.
- `named-after`: its name or tmux session begins with the prompt's name.

The links are made over every session before an episode filter, so a fork's parent outside the
episode still counts.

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
- **Side ledgers are read for what they are.** The session-observability capture keeps
  four ledgers beside the hook stream: the session's binding line
  (`_terminal_binding.jsonl`), the files-written index (`_claude_files_written.jsonl`, one line
  per file any tool call created, changed or moved, with its copy under `written/`), the
  publication index (`_claude_publications.jsonl`) and the memory index
  (`_claude_memory.jsonl`, one line per memory file Claude wrote). Their records are marked
  `mapping_source: "side_ledger"` and counted in `report.side_ledgers`. Their stamps never
  make a stream look ordered: for `ordering` they count as unstamped records, as the binding
  line did before 0.5.0. They are kept out of the time window and the state's newest record. The projection reads them into
  `binding`, `files_written`, `publications`, `memories` and `creations`. A session without them reads
  as before: creations come from write tools' inputs alone, and the classification says so.
- **Plans are derived.** `plan_or_pde.proposed` is derived from `ExitPlanMode` and
  `exit_plan_mode` tool calls (`update_plan` until 0.16: it is Codex's TODO checklist, read
  as a TODO list since 0.17.0), and kept out of the main stream so a
  derivation is never mistaken for a capture. Codex Plan Mode calls no tool: its plan is a
  rollout item the Stop hook leaves out of `last_assistant_message`. Since 0.12.0 the Codex
  capture's plans index (`_codex_plans.jsonl`, one line per plan with its file under `plans/`)
  is a side ledger, each line is a plan with the file's first heading as its summary, and the
  digest lists the plans.
- **A Codex plan turn is one reply.** The Codex capture writes the Stop event as Codex sent it
  and an `AssistantResponse` record carrying the reply with its plan (`plan_restored_from`).
  Since 0.12.0 the restored record stands for its turn and the Stop of the same turn and
  message is collapsed, so the digest's last reply holds the plan.
- **One call recorded twice is one run.** A second `tool.before` with a `tool_use_id` already
  seen is skipped (0.12.0). The legacy Codex hooks wrote each shell call again in
  `_codex_bash_commands.jsonl` in a shape of their own, and the copy read as a call that never
  finished.
- **The last typed turn reads a Codex rollout** (0.12.0): its `item_completed` UserMessage
  items, or `user_message` events before Codex 0.16x. The `role: "user"` response items are
  skipped, because Codex puts its AGENTS.md instructions there too.
- **`watch` polls.** Producers replace their files by rename, which leaves a file watcher
  silent. `watch` checks every `--interval` (3 s by default), prints only what changed, and
  has no channel back to the observed agent. A new publication is printed even under
  `--quiet`, because it reached people outside the session. Steering belongs to the surface that owns the
  agent.
- **`pane` reports confidence.** No event on disk carries `TMUX_PANE`, so a session is matched
  to a tmux pane by working directory, and a pane is named only when the match is unique.
- **`fleet` scans everything and projects a bounded number.** What `--limit` left out is
  named in `bounds.not_projected`.
- **`search` scans everything and reads newest first.** What `--limit` or `--budget` left
  unread is named in `bounds.not_read`. `readSession`'s `lineFilter` and `fileFilter` are how
  it reads only what holds the words.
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
filtered_out                   one-line records a lineFilter skipped unparsed
unmapped_native_events         native names no map claimed, with counts
side_ledgers                   records read from the capture's side ledgers, by stem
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
