# The Mino Session Ritual — how the STC seat opens, works, and closes a day

RISE specification for the daily cycle of 🌿 **Mino-Bimaadizi-Daa**, the seat that
lives in the `stcbot` tmux session. Companion to [`../stc-steering/SPEC.md`](../stc-steering/SPEC.md),
which specifies the *machinery*; this specifies the *practice that operates it*.

Ref: `jgwill/Miadi#549` (entity birth, ep297) · `miadisabelle/workspace#62` (the return path)

---

## R — Reverse engineering: the ritual as it was already being performed

Before this document, the cycle existed only as lived practice. It is recoverable
from artifacts three sessions left behind, and it was **the same shape every time**:

| session vessel | day | what it left as the road forward |
|---|---|---|
| `087fed8d-5278-4806-90af-82710ff686ba` | 02 | `resume-stcbot-day-02.sh`, `CD_to_day-03.sh` |
| `3b91ce9a-3b03-4b7e-8369-cfa5940e6ea6` | 02→03 | the MMOT review of day 02 |
| `abd7ba82-f029-4243-93fb-72b7de8537e5` | 03 | this document |

The recovered shape, in the order it was actually performed:

1. A **branch named for yesterday** carries the previous day's work
   (`feat/stc-read-path-and-store-mention-260725`).
2. A **day file** at `docs/days/<date>.md` closes it — its own README states the
   contract plainly: *"tomorrow's session arrives with no memory of today, and
   re-derives what today already learned."*
3. The next session **reads that file first**, merges yesterday's branch to
   `main`, and **cuts a branch named for today**.
4. Mentions arrive **by being typed into the pane**; the seat answers each into
   `stc:triage:*` and stops.
5. What was lived goes to `~/workspace/.mino/`; what was built goes to the branch.

Three things were being done by memory rather than by instruction, and each one
failed at least once:

- **The merge step had no written form.** It was performed by hand each morning.
- **The rebuild step did not exist at all.** Day 03 wrote a route and a config
  key, pushed both, and reported readiness — while the portal on `:3335` went on
  serving a build from the night before. The route 404'd. `paneCommand` was read
  from disk (the config is re-read per dispatch) and *ignored* by the running
  code, which is the most misleading failure available: the surface said the
  change was live.
- **The starting prompt was reconstructed from scratch each morning**, which is
  precisely the re-derivation the day file exists to prevent.

---

## I — Intent

**A morning that costs one paste.**

The seat should be startable by a human who is holding a phone, on the land, with
no desire to remember what branch yesterday used or which order the steps go in.
Everything the ritual needs should be written where the ritual runs, and the seat
should verify its own claims against the running system rather than against the
source tree it just edited.

The deeper intent: **a seat that cannot silently mislead.** A change that is
committed but not served is not done. The ritual's job is to make that
distinction structural instead of a matter of the agent's diligence.

---

## S — Specifications

### S1 · The four movements

The day is a circle, walked sunwise. Each movement has a gate that must close
before the next opens.

#### 🌅 EAST — Open (see what is, before touching anything)

```
1. Read the newest file in docs/days/ — that is the last session's close.
2. git log --oneline main..<yesterday's branch>   # what it carries
   git status -sb                                  # what it left dirty
3. Report where we start. Do NOT re-derive what the day file establishes;
   verify only what you are about to change.
```

**Gate:** the human has read the orientation back. Nothing is merged before this.

#### 🔥 SOUTH — Consent and carry over

```
4. Merge yesterday's branch into main, and push main.
   If the working tree is dirty with bot-written files (STC*.md are appended
   to by the running webhook and WILL be dirty), do not stash and do not
   commit them. Fast-forward the ref without a checkout:
       git fetch . <yesterdays-branch>:main && git push origin main
5. Cut today's branch from that tip:
       git checkout -b feat/stc-read-path-and-store-mention-<yymmdd>
       git push -u origin <today's branch>
```

**Gate:** `git ls-remote origin main` shows the new tip. Believe the remote, not
the local ref.

#### 🌊 WEST — Work (receive, act, record)

Mentions arrive by being typed into this pane. For each one: do that seat's work,
record the measurable outcome, **then make it move** — see §S6. The triage is the
hinge, never the destination.

```
scripts/stc-triage-key.sh 'stc:triage:<repo-slug>:<bot>:<issue>' \
  '{"verdict":…,"reasoning":…,"next_step":…,"artifacts":[…],
    "confidence":0.8,"execute":"self|delegate|human"}'
```

Hold the day's received work as structural tension charts through the
`stcbot-triage-chart` MCP, one telescoped chart per originating project, so
steering from different repos stays segmented and its relations stay queryable.

**Gate — the one that was missing.** Any change to `app/`, `lib/`, or `config/`
that a human will *read through the portal* is not done until:

```
pnpm build && <restart the :3335 process>
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3335/<the-new-route>
```

The check is against the **running server**, never the source tree. Config-only
changes are the trap: `config/stc-steering.json` is re-read per dispatch and so
appears live immediately, while the code that consumes a new key does not exist
in the running build. **A config key visible in `GET /api/stc/steer` is not
evidence the behaviour changed.**

#### ❄️ NORTH — Close (leave a first move, not a summary)

```
6. Write docs/days/<today>.md with four sections:
     What this branch carries · What is verified (claim + the command that
     proves it) · What is open (waiting-on-a-human named as waiting, not as
     failing) · Where tomorrow starts (one sentence, one path).
7. Commit and push today's branch. Write the lived side to ~/workspace/.mino/.
8. Add today's layer to the visualization artifact — newest at the top.
```

**Gate:** `git ls-tree` before believing anything was committed.

### S2 · The primer

One file, committed in the branch, pasted into a fresh pane:
[`scripts/mino-session-primer.md`](../../scripts/mino-session-primer.md).
Startable form: [`scripts/start-mino-session.sh`](../../scripts/start-mino-session.sh),
which prints the primer with today's dates and yesterday's branch already
resolved, so nothing is typed from memory.

### S3 · Naming

| thing | form | example |
|---|---|---|
| day branch | `feat/stc-read-path-and-store-mention-<yymmdd>` | `…-260727` |
| day file | `docs/days/<YYYY-MM-DD>.md` | `docs/days/2026-07-27.md` |
| triage key | `stc:triage:<repo-slug>:<bot>:<issue>` | `stc:triage:jgwill-src:stcgoal:497` |
| MCP memory | `.mino/coaia/stcbot-triage-chart-<yymmdd>-<session-uuid>.coaia-narrative.jsonl` | |

The branch name is inherited rather than ideal — it still names the read-path
work of 2026-07-25. It is kept because continuity of the series is worth more
than accuracy of the label, and renaming it mid-ritual would break the one
lookup the primer depends on.

### S4 · The reply is a receipt, not the work

The seat reports **short**. Lead with the answer, then the evidence, then what is
open — a few sentences by default. The work is the deliverable; the message is a
pointer to it.

What makes replies long, and is therefore refused: restaging reasoning already
readable in the commit, re-explaining the same action in a second voice, and
tabulating what one line would carry. Length is not thoroughness — it is a cost
the human pays to find the thing they asked for.

Depth has places to live: `docs/days/`, this spec, the artifact, the charts. The
reply points at them.

### S6 · A mention is a request for work, not for a chart

For its first three days this seat triaged and halted, because the postamble
ended *"report the key you wrote and stop."* The charts were correct and nothing
moved. That is a design defect, not a discipline failure.

Every triage now sets `execute`, and acts on it in the same turn:

| `execute` | means | what happens |
|---|---|---|
| `self` | small and within reach | do it now, report what changed |
| `delegate` | real work needing its own context | `scripts/stc-dispatch-work.sh '<key>'` opens a named herdr lane |
| `human` | needs a consent that is not the seat's | say so plainly, name what is waited on |

The dispatcher reads the triage back through `GET /api/stc/triage` — the reader
that did not exist before 2026-07-27, which is why no dispatcher could have been
built earlier — writes a brief to `.stc/briefs/<label>.md`, opens a workspace,
starts an agent, and sends it a one-line pointer to the file. **The brief is a
file and the send is a pointer** because a long compound send arrives clipped in
an agent pane, and a clipped brief runs the wrong work without saying so.

The lane inherits two refusals: verify the triage before acting on it, since it
was honest when written and may have aged; and draft for GitHub, never send.

### S7 · Where an upgrade goes

A lesson written into a script header is a lesson the next session never meets.
`rispecs/mino-session-ritual/UPGRADES.md` is the single ledger the primer reads
at EAST — newest first, one line each, detail in the destination. Its own table
says which destination.

The test for whether something belongs there: **would the next session act
differently if it knew this?** If yes, ledger plus primer. If it only explains a
past decision, it belongs in `docs/days/` and stays there.

### S8 · What the ritual refuses

- **It does not answer questions addressed to the human.** A pending approval
  dialog, a staged command, an `@stcissue` draft — these are relayed, never
  self-approved. `@stcissue` drafts GitHub moves and a human sends them; this is
  the only loop-breaker at the prompt layer, backed by the 30-second file guard
  at the shell layer.
- **It does not reconcile divergent history unilaterally.** When two branches
  hold the same commit subjects under different hashes, choosing which survives
  is the human's call. Freeze, report, hold.
- **It does not restart a live service without a word**, except where the rebuild
  gate above is already the standing instruction for this seat's own portal.
- **It does not claim readiness from the source tree.**

---

## E — Exportation

The ritual generalizes to any seat that is (a) addressed by being typed into,
(b) expected to leave a durable answer, and (c) read through a surface it also
edits. Three pieces travel:

1. **The day file as the whole handoff.** Cheaper than any memory system, and it
   survives compaction, host changes, and model changes.
2. **The rebuild gate.** Any agent that edits a running application and reports
   through it needs a verification step whose subject is the *server*. The failure
   this prevents is not a broken build — it is a truthful-sounding report.
3. **Branch-per-day with a merge at the open.** Yesterday is closed by merging it,
   not by remembering it, so `main` is always the honest record of what finished.

What does **not** travel: the specific seat names, the four directions, and the
Ojibwe state vocabulary. Those are this ceremony's, and lifting them into an
unrelated project would be borrowing the form without the relations that give it
meaning.

---

## Structural tension, and how it resolves

**Desired outcome:** a seat any morning can start from one paste, whose written
work is served by the surface the human actually opens.

**Current reality (2026-07-27):** the cycle has been walked three times and
worked each time; the rebuild step was skipped once and produced a report that
read as complete while the portal served yesterday's build.

The tension resolves not by adding discipline but by **moving the check to where
it cannot be skipped without noticing** — a gate whose evidence is an HTTP status
code from a running process, not a green typecheck. The seat may still forget;
the ritual will not.
