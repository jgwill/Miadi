# Herd Runtime 04 — Receipted Delegation & Routing

**Framework**: RISE v1.2
**Status**: Adopted (first round-trip receipted 2026-07-18; delegation chain verified end-to-end)
**Scope**: How herd-mates call each other and route work — receipts, retry, correlation, herdr landing strips
**Tracking**: `jgwill/Miadi#497`
**Episode provenance**: `jgwill/Miadi#493` (ep141) — commits `25e83dfc`, `658b8f7e`
**Parent**: `../SPEC.md` · tool tiers in `03` · device runtime in `05` · cross-refs `jgwill/Miadi#345`, `miadisabelle/gmtermux#26`

---

## Desired Outcome

Every cross-device delegation lands as correlated receipts in the herd's
shared ledger: request, result, or miss — one `correlationId` binding the
pair. A sleeping phone is a receipt, never a silence. Work routed to the
multiplexer arrives in a named, labeled session another agent (or human) can
watch.

## Current Reality

Proven live: eury → tailscale ssh → Yaupon oneshot → answer home →
request/result pair in `/src/_sessiondata/ep141/_conductor_agent.jsonl`
sharing `correlationId ilex-1784374576-511113`, with one SSH hiccup absorbed
by backoff.

---

## The Session Root (realized truth)

The herd's shared ledger root is **`/src/_sessiondata/<session_id>/`**
(`CONDUCTOR_SESSION_ROOT`). This is where `@miadi/hooks-core`
`ensureSessionDirs`, `@miadi/hermes-conductor`'s hooksSink, and the deployed
plugin all write. The `.miadi/sessions/<id>/` root asserted by contracts
01/02/04 remains an aspiration for the file-based launch path; specs that
mean the deployed herd say the sessiondata root. (Umbrella reconciliation in
`../SPEC.md`.)

## `scripts/ilex_oneshot.sh` — the receipted caller

```
ilex_oneshot.sh "<prompt>" [session_id]     # session_id defaults ep141
```

| Env | Default | Meaning |
|---|---|---|
| `ILEX_HOST` | `100.119.147.78` | tailnet address of the device (override per tailnet) |
| `ILEX_PORT` | `8022` | Termux sshd |
| `ILEX_RETRIES` | `3` | attempts; backoff 5 s doubling (5, 10, 20) |

Behavior:
1. Append `builder_started_task` (agent channel) with
   `agent_id: yaupon`, `correlationId = ilex-<epoch>-<pid>`, and
   `detail.prompt_preview` (first 160 chars).
2. Transport: `ssh -p $ILEX_PORT -o BatchMode=yes -o ConnectTimeout=10
   $ILEX_HOST "hermes -z <shell-quoted prompt>"` — key auth only, no TTY.
3. On success: append `builder_completed_task` with `detail.result_tail`
   (last 400 chars); print the full answer on stdout.
4. After all retries: append `builder_failed_task` with `detail.last_error`
   (last 300 chars) and the message *"the phone may be asleep; a missed call
   is a receipt, not a silence"*; exit non-zero.

All three receipt kinds are contract-valid TerminalEventContract lines
(unions and defaults in spec `03`), `captured_by: mightyeagle_hermes`.

## `miadi_ilex_task` — the daemon's own hand (full tier only)

Wraps the script so MightyEagle delegates from any authenticated
conversation: resolves the script via `os.path.realpath(__file__)` (survives
the `~/.hermes/plugins` deploy symlink), 300 s timeout (a timeout is itself
receipted), returns `{exit_code, answer (tail 1500), session_id}` and
`error` on non-zero. Never exposed to the webhook tier — delegation is a
trust-gated act (ep141 amendment A2).

## `miadi_herdr_route` — the multiplexer landing strip

Routes work into the running herdr instance — the destination half of the
ep139 relational-routing weave (recordings → routing skill → herd → a live
session):

1. Resolve workspace: `MIADI_HERDR_WORKSPACE` env, else the focused
   workspace from `herdr workspace list` (JSON:
   `result.workspaces[].workspace_id`, `focused`).
2. `herdr tab create --workspace <ws> --label <tab_label> --no-focus` →
   parse `result.tab.tab_id` + `result.root_pane.pane_id`.
3. `herdr pane run <pane_id> "claude '<single-quote-escaped prompt>'"`.
4. Return `{routed, workspace_id, tab_id, pane_id, label}`; every failure is
   a structured `{"error": ...}` (herdr absent, workspace unresolvable,
   create/run failure).

**Evolution note**: `@miadi/tide` ships a typed herdr client
(`packages/tide/src/herdr.ts` — label→id resolution, loud `pane_not_found`,
agent-status waits, live-verified against herdr 0.7.4). The plugin's raw
subprocess calls are the v1; routing SHOULD converge on the typed client so
pane-id resets fail loud (seam recorded in spec `06`). Herdr routing is also
the groundwork for acceptance-aware live steering (`jgwill/Miadi#345`).

## Correlation Discipline

- One delegation = one `correlationId`, shared by its request and its
  terminal receipt (result or miss).
- `runId` defaults `mightyeagle-<session_id>` — a session's delegations
  share a run identity; `traceId` remains per-event unless the caller
  threads one through.
- Readers: `miadi_events_tail` (spec `03`), `hermes-conductor events` (CLI),
  or any hooks-core consumer.

## What This Enables

The herd's memory of itself is written as it acts: who asked, who answered,
who slept — all queryable by any member on the read-only tier. Delegation
and routing become verbs the daemon owns, receipted by structure rather than
by discipline. The tension between distributed action and shared truth
resolves in the ledger.

## Provenance

ep141 commits `25e83dfc` (ilex_oneshot), `658b8f7e` (miadi_ilex_task).
Live record: correlation pair `ilex-1784374576-511113` (attempt 2/3 after
one SSH 255 absorbed); full delegation chain
Telegram-tier → `miadi_ilex_task` → ssh → Yaupon → Anthropic → receipted
answer, verified 2026-07-18 (literal reply gated only by the provider usage
window that day).
