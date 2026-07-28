# `.stc/` — what the seat owes, on disk

Three folders, each holding a different kind of unfinished business. Nothing
here is a log; everything here is an **obligation** until it is resolved.

| folder | holds | resolved when |
|---|---|---|
| `drafts/` | text drafted for a **human** to send — a comment, an issue body, a decision they must make | the file is moved to `drafts/sent/` (rename it to say where it went, e.g. `…--filed-564.md`) |
| `drafts/sent/` | drafts that were actually sent, kept as provenance | never removed — this is the record of what the seat asked for and got |
| `briefs/` | work handed to a lane by `stc-dispatch-work.sh` | the lane writes a `stc:triage:…:done` receipt |

Alongside them, in Redis: `stc:triage:*` carries each seat's verdict and its
`execute` field — `self`, `delegate`, or `human`.

## The sweep

```
scripts/stc-outstanding.sh
```

Reads all three plus the live herdr lanes and reports four states:

- **waiting on a human** — `execute: human`, no receipt. The seat did its part.
- **in flight** — `execute: delegate` and the lane is alive.
- **orphaned** — `execute: delegate`, no receipt, and **the lane is gone**. This
  is the state that used to vanish silently: work was handed off and nobody
  finished it. It is the reason this script exists.
- **drafted, not sent** — a file in `drafts/` that nobody moved. Deliberately
  nags forever; an unsent draft is a promise still open.

Run at EAST, every morning, before deciding what the day is. It answers the
question the seat cannot answer from memory: *what did I leave?*

## Why a draft is not just a note

`@stcissue` drafts GitHub text and never sends it — that refusal is the only
loop-breaker at the prompt layer. But a refusal that leaves no trace is
indistinguishable from forgetting. Writing the draft to a file, and reporting it
until someone moves it, is what turns "I did not send this" into "this is still
waiting on you."
