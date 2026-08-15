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
                                                                              │
                                                          aspects.ts ◄────────┤
                                                        (4 RISE aspects,      │
                                                         ≤55 words each)      │
                                                         ceremony.ts ◄────────┘
                                                        (built, never written)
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

  --json  --root <dir>  --no-dedupe  --include-aggregate  --include-transcripts  --max-bytes <n>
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
