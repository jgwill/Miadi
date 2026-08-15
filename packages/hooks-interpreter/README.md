# @miadi/hooks-interpreter

The **Interpreter / Observer** role over Miadi hook streams.

`@miadi/hooks-core` answers *what happened*: it normalises each harness's native
hook events onto a canonical taxonomy and writes sessiondata. This package
answers *what is it becoming, and should the human intervene*. It reads another
agent's exhaust, projects the session, and emits RISE aspects plus a ceremony
entry — without touching the Implementer's repositories.

The role is specified in
[`@miadi/hooks-core` `docs/observer-interpreter-role.md`](../hooks-core/docs/observer-interpreter-role.md)
and named as a package in `docs/distributed-event-architecture.md:153`.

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

Session root: `--root`, else `$MIADI_SESSIONDATA_ROOT`, else `/src/_sessiondata`
(the same default `hooks-core`'s CLI uses).

The package ships compiled CommonJS in `dist/`. It does **not** ship `.ts`
entrypoints — that is the defect `jgwill/Miadi#425` tracks, where a package's
`.ts` main fails under Node ≥24. Verified building and running on Node v24.18.0.

---

## What is real

Everything below was measured on this host on 2026-08-15, against
`/src/_sessiondata` (4,169 session directories). Where a number in the brief that
commissioned this package disagrees, the tree is live and had moved; the figures
here are the re-measured ones.

- **The reader ingests raw, heterogeneous, un-enveloped JSONL.** Five producers
  write five different shapes into the same directory. It reads all of them.
- **Canonical mapping goes through `hooks-core`'s `NATIVE_EVENT_MAP` first.**
  Anything that map claims is marked `mapping_source: "record_native"`.
- **The five contract events are all reachable**: `prompt.submit`,
  `tool.before` / `tool.after`, `assistant.stop`, `feedback.corrective` — and
  `plan_or_pde.proposed` through a documented derivation (see *Seams*).
- **Aspects are deterministic assembly, not an LLM call.** Same projection, same
  bytes, no network, no key, no model — stated in `src/aspects.ts` the way
  `lib/plan-insight/generatePerspective.ts` states it. A test asserts the
  determinism, and another asserts every aspect of a real session is ≤55 words.
- **The ≤55-word limit is enforced by construction**, not by truncation: the
  assembler adds a detail only while it fits, so the desired-state sentence is
  never the thing that gets cut. `validateAspect()` re-checks, and the test suite
  fails on an over-limit aspect.
- **Agent launch/output correlation names its orphans.** Measured across the
  whole root: **813 launch manifests · 1,728 outputs · 924 outputs with NO
  manifest · 9 manifests with no output.** Most returned agent work has no
  dispatch record; that is the interesting half, and it is surfaced as
  `orphan_outputs`, never filtered.
- **`watch` is live and polls** (see *Seams* for why polling). A tick that
  changes nothing prints nothing; a tick that changes something prints only the
  change. The baseline header is emitted exactly once.
- **`fleet`'s scan is complete, and only its projection is bounded.** Every
  directory under the root is stat'd — 4,134 of them in **798 ms** on this host,
  files included — and `bounds.not_projected` names what `--limit` left out.
- **`corrections` carries its own confidence** and refuses records that
  contradict themselves. See *The correction count* below; this is the one
  behavioural change in 0.2.0.

## What is a seam

Named honestly rather than faked.

| seam | why |
|---|---|
| **No envelope.** No `schema_version`, `trace_id`, `routing`, `idempotency_key`, `captured_by` on claude records. | `hooks-core`'s `fileSink` writes the *stamped payload*, not the envelope, on purpose (`src/sinks/fileSink.ts:1-8`), and the live claude producer is bash that does not stamp at all. `InterpreterEvent` is its own shape. A reader that required `HookEventEnvelope` would read nothing that exists. |
| **No `trace_id` anywhere.** | It is not in the data. No field was invented to hold it. When a producer starts writing one, it goes on `InterpreterEvent` and `at_source`-style provenance goes with it. |
| **`plan_or_pde.proposed` is derived, not read.** | `hooks-core` reserves the name and says in its own comment that nothing is wired to it; no file in the root carries it. `derivePlanProposals()` synthesises it from `tool.before` on `ExitPlanMode` / `exit_plan_mode` / `update_plan`. It is deliberately **not** injected into the main stream, so nobody can mistake a derivation for a capture. Delete it the day a producer emits the real event. |
| **`openclaw` is not a `hooks-core` agent kind.** | `AGENT_KINDS` has five; openclaw writes into the same root anyway. It lives in this package's own `InterpreterAgent` union and maps through this package's own `FALLBACK_EVENT_MAP`, marked `mapping_source: "fallback"`. |
| **The ceremony entry is built, never written.** | The contract puts the record in the shared Medicine-Wheel store. Writing to a shared surface is an outward act with other occupants; `buildCeremonyEntry()` returns the record with `written: false` and a `store_hint`, and the caller decides. |
| **Version is read from the shipped manifest, never a literal.** | `interpreterVersion()` reads `package.json`, and answers `"unknown"` rather than guessing. A constant drifts — `stateloom-mcp` reported `0.2.0` for two releases while the registry served `0.2.2`. |
| **`watch` polls; it does not subscribe.** | `fs.watch` is inotify, and inotify is per-inode. Producers here rewrite `last_*.json` by replace-and-rename, which strands a watch on an unlinked inode and then goes silent forever; the root is also reached through `/src` → `/a/src`, so a watch can be registered on one spelling while writes arrive through the other. A watcher whose failure mode is silence is worse than one that costs a stat. Latency is therefore bounded by `--interval` (default 3s), never by the producer. |
| **`watch` has no channel back in.** | It makes a long run *legible*; it does not make it *steerable*. There is no way to send anything to the observed agent from here, and this package will not grow one — steering belongs to the surface that owns the agent, not to its observer. |
| **`pane` correlates on `cwd`, which is not an identifier.** | The real join key, `TMUX_PANE`, is present in 5 of 8 live agent environments and in **no event on disk** (`jgwill/binscripts#158`). Verified here: on one session the string `TMUX_PANE` appears 63 times across 7 ledgers and *every* occurrence is inside a `tool_input` — an agent typing a tmux command — never a producer field. So `pane` matches recorded `cwd` against `pane_current_path`, reports a confidence, and names a pane **only** on `unique-cwd-match`. Measured on this host: 11 live panes share `/home/mia/workspace` and 6 share `/a/src/Miadi-18`, so `ambiguous-N-panes` is the common answer, not the corner case. |
| **`fleet --limit` bounds the projection.** | The scan is complete; the deep read is not. `bounds.not_projected` is always populated and the rendered footer states it, because a silent truncation reads as "covered everything". |

## The correction count — the one behavioural change in 0.2.0

0.1.0's uncertainty reporting covered **time** (`at_source`, `at_inferred`) and
**order** (`report.ordering`). It covered **meaning** not at all. So the package
flagged doubt on the dimensions it had thought of and bought unearned confidence
on the one it had not — and it spent that confidence on the single most
load-bearing number it produces, because a human reads "N human redirections" as
a verdict on himself.

**What it got wrong.** On live session `20260815_183136_0830ca2e` a one-line
greeting — *"we are two with the same limit then ;)"* — was reported as
`corrections 1` with `rejected_tool: ?`, while the **same record** was reported
as the mission. It carries `is_first_turn: true`. A prompt is not a redirection
of itself.

**Where that came from — not `hooks-core`.** `NATIVE_EVENT_MAP.hermes` maps
`pre_llm_call` → `prompt.submit`; nothing upstream calls this record a
correction. The decision is made *here*, by this package's own
`SYNTHETIC_LEDGER_STEMS` rule that for a synthetic ledger the filename outranks
the record. That rule is still right — only the filename knows the hermes
ledger's intent — and it is also **not evidence**: a producer's choice of
filename is a label, not a measurement. So the fix belongs here. (The producer
defect is real too, and worth reporting: hermes writes *every* user turn into a
ledger named `corrective_feedback`.)

**Measured across the whole root, 2026-08-15:**

| ledger | sessions | records | name a rejected tool | duplicate a prompt | `is_first_turn` |
|---|---|---|---|---|---|
| `_claude_CorrectiveFeedback.jsonl` | 219 | 700 | **700 / 700** | — | — |
| `_hermes_corrective_feedback.jsonl` | 491 | 705 | **0 / 705** | **691 (98%)** | 291 |

Claude's ledger discriminates and its count is worth something. Hermes's is a
copy of the prompt stream wearing a different filename.

**What 0.2.0 does.** Every corrective record is graded:

| confidence | meaning |
|---|---|
| `rejected-tool-recorded` | the record names the tool the human rejected, with his words. A measurement. |
| `distinct-feedback-field` | a correction-only field carried the text; no rejected tool. |
| `ledger-filename-only` | nothing in the record says correction — only the name of the file it landed in. |

and checked against the session's own prompts for **contradictions**
(`first-turn-of-session`, `is-the-mission`) and **weaknesses**
(`duplicate-of-prompt`). A record is excluded from `corrections` only when a
contradiction beats filename-only evidence — so a greeting that is the mission
is dropped, while a genuine mid-session *"too short, that excludes the title"*
is kept and flagged weak. **A measurement always outranks an inference**: a
record naming a rejected tool is never excluded, whatever contradicts it.

Nothing is discarded. Excluded records move to `corrections_disputed`, each
carrying its `reason`, and `classification.corrections` reports the grades, the
**floor** (what the headline number is worth — a count is only as good as its
worst member) and a one-sentence `note`. `classification.derived` extends the
same treatment to `plans_proposed`, `creations`, `state`, `mission` and `agents`.

The CLI never prints a bare integer beside an unknown rejected tool:

```
corrections 0 counted · 1 excluded
          0 correction(s) counted, 1 excluded as contradictions. Evidence:
          ledger-filename-only×1. Excluded records are kept in
          `corrections_disputed` with their reason — nothing was dropped silently.
  ⚐ EXCLUDED: [J. Guillaume D-Isabelle] we are two with the same limit then ;)
     Excluded: only the ledger's filename called this a correction, and the same
     text is this session's first prompt — a prompt is not a redirection of itself.
```

**This is a behaviour change, deliberately.** `SessionProjection.corrections`
holds fewer items than it did in 0.1.0. The type is unchanged and additive
(`Correction` gained `confidence`, `evidence`, `disputed_by`, `counted`,
`reason`), every 0.1.0 export still resolves, and `corrections ∪
corrections_disputed` is exactly what 0.1.0 called `corrections`.

## What the reader had to tolerate

Each of these is a real file on this host, and each one silently produced a wrong
answer before it was handled.

**1. Pretty-printed JSON inside a `.jsonl` file.**
`_claude_CorrectiveFeedback.jsonl` is multi-line objects — one measured file is
26 lines holding 2 records. A line-by-line parser reads **zero** corrections from
it, which reads as "the human never corrected this agent". The reader accumulates
across lines until the buffer parses, counts the recovery in
`report.multiline_recovered`, and never throws on a line that is not JSON
(`report.malformed_skipped`).

**2. Aggregate ledgers are supersets, not extra data.**
`_<agent>_hooks_all.jsonl` contains every record from every other file in the
directory — verified exactly on one hermes session (all 64 `pre_tool_use`, all 64
`post_tool_use`, the `user_prompt_submit`, the `corrective_feedback` and the
`session_start` records all reappear inside it). Reading it doubles every count.
Skipped by default with a stated reason; `--include-aggregate` to read it anyway.
`last_*` tail snapshots and cross-session indexes are skipped the same way.

**3. Alias files hold byte-identical records.**
`_codex_UserPromptSubmit.jsonl` ≡ `_codex_user_inputs.jsonl`,
`_gemini_SessionStart.jsonl` ≡ `_gemini_session_starts.jsonl`,
`_claude_AssistantResponse.jsonl` ≡ `_claude_Stop.jsonl`. Content dedupe collapses
them and counts it in `report.duplicates_collapsed`.

**…but deduping on bytes alone deletes meaning.** On hermes session
`20260606_173606_b9883f` the *same* record is written into
`_hermes_user_prompt_submit.jsonl` **and** `_hermes_corrective_feedback.jsonl` —
the human's turn was both a prompt and a correction. Keying on bytes let the
alphabetically-first file claim it, and the session reported **zero prompts**.
The key is therefore `payload + resolved canonical event`, which still collapses
the pure aliases above and keeps both meanings here.

**4. A derived ledger's records carry the ORIGINAL native event name.**
`_hermes_corrective_feedback.jsonl` records say `hook_event_name: "pre_llm_call"`,
which maps to `prompt.submit`. Only the *filename* knows it is corrective
feedback. For that documented set of synthetic-ledger stems the file wins over
the record (`mapping_source: "file_stem"`); everywhere else the record wins.

**5. openclaw writes no `hook_event_name` at all.**
Its records are `type` + `action` + `sessionKey` + `timestamp` + `context`. The
native name is synthesised as `${type}_${action}` (`message_received`,
`gateway_startup`) and mapped through the fallback table.

**6. Claude records carry no timestamp of any kind.**
Not one field. So `at` falls back to the file's **mtime**, which is a true *upper
bound* and nothing more — `at_source: "inferred_file_mtime"`, `at_inferred: true`,
on every such event. `SessionProjection.time_note` says it in a sentence a human
reads without knowing the enum.

**7. And therefore cross-file order is not recoverable for claude.**
Files are read in directory-sort order, which puts `_claude_PostToolUse.jsonl`
*before* `_claude_PreToolUse.jsonl`. A one-pass fold reported every completed
tool call as still running, and "the last event in the array" was whichever file
sorted last. Two fixes, neither of which invents an order:

- **Tool pairing is two-pass** and index-based, so it does not depend on arrival
  order at all.
- **`report.ordering`** states which case the session is in —
  `producer-timestamps` (the array really is chronological, and is sorted),
  `mixed`, or `file-append-order` (order *within* a file is the harness's append
  order and is real; order *between* files means nothing). `deriveState` uses the
  newest event only when ordering is `producer-timestamps`, and otherwise derives
  the status from order-independent marks — naming which rule fired in
  `state.detail`.

**8. Files can be enormous.** One `hermes_hooks_all.jsonl` is 394 MB; a gemini
session holds a 35 MB file that is a handful of single lines. Reading is
streamed, and `maxBytesPerFile` (default 64 MiB) cuts a file off and names it in
`report.truncated_files` rather than reading a partial file silently.

**9. Unprefixed files have no agent.** `_responses_progressive.jsonl` carries no
`_<agent>_` prefix. Measured: 1,993 sessions hold it and **88 of them have no
`_claude_*` sibling at all**, so "the dominant prefixed agent, else claude" is a
heuristic — and every event it produces is flagged `agent_inferred: true`. Those
records are transcript-shaped, so they are kept with `canonical_event: null` and
`native_event: "progressive:<type>"` and counted in
`report.unmapped_native_events` rather than being forced onto an event name they
do not mean. They are still useful: on an otherwise unstamped claude session they
are the only real timestamps in the directory.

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

## Development

```bash
npm run build        # tsc -p tsconfig.build.json → dist/ (CJS + .d.ts)
npm run type-check
npm test             # compiles src+test to a temp dir, runs node --test
```

`test/real-session.test.ts` runs against a real session directory on the host and
skips — rather than fails — when `$MIADI_SESSIONDATA_ROOT` is absent. The reader
is read-only by construction; no test writes into sessiondata.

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

## What 0.2.0 still cannot do

0.2.0 makes a long run **legible**; it does not make it **steerable**, and it
does not know **who** it is watching. `watch` is a poller with no channel back
in — it can tell a human that a session just went `tool-in-flight` or that a
correction landed, but there is no path from this package to the observed agent,
and there will not be one here: steering belongs to the surface that owns the
agent, not to its observer. Its latency is bounded by `--interval`, so "live"
means "within a few seconds", and it notices only what a producer has already
flushed to disk — an agent that is thinking hard and writing nothing is
indistinguishable from an idle one. `pane` cannot identify an occupant, only
name candidates: the join key that would settle it (`TMUX_PANE`) is in 5 of 8
live agent environments and in **no event on disk**, so on this host the common
answer is `ambiguous-N-panes` and it stays that way until
`jgwill/binscripts#158` puts the field into the data. `fleet` reads a bounded
number of sessions per run and its `last_activity` is a file-mtime **upper
bound** wherever the producer wrote no timestamps, which is every claude
session; it also has no notion of a *fleet* beyond "directories under one root",
so an agent writing somewhere else is invisible to it rather than reported
missing. And the corrections work bounds a defect rather than removing it: on
hermes the corrective ledger still carries no discriminating evidence, so a
counted `ledger-filename-only` correction is a **ceiling on redirections, not a
count of them**, and the real repair — a producer that only writes that ledger
when a human actually redirected something — is upstream and unwritten. There
is still no `trace_id` anywhere, no envelope, and no cross-session causality: two
sessions that worked on the same thing are two rows, and joining them is still
the human's job.
