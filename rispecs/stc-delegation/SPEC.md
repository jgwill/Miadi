# STC Delegation — assignment as a request for work, and who carries it out

RISE specification for what happens after a seat triages: how a goal becomes a
lane, how many agents that lane needs, and what the platform would have to grow
before any of it works from another machine.

Companion to [`../mino-session-ritual/SPEC.md`](../mino-session-ritual/SPEC.md) §S6
(the `execute` verdict) and [`../stc-steering/SPEC.md`](../stc-steering/SPEC.md)
(the machinery that delivers a mention).

Ref: `jgwill/Miadi#549` · epic `#470` and children `#471 #472 #473 #474 #510`

---

## R — Reverse engineering: what already happens

**Assignment already reaches the steering layer.** This was assumed missing and
is not. `lib/stc-bot-detector.ts:37-48` scans `payload.issue.assignees` and emits
`context: 'assignment'`, which `app/api/workflow/webhook/route.ts:438-459` turns
into a hook invocation using the bot name as the event type.

Proven live rather than inferred: issue #549 was assigned to `stckin` at
`2026-07-24T17:29:21Z`; `/a/src/logs.miadi.log` shows `hook.execute.start` for
`stckin` one second later. #549's title and body mention `@stcgoal`, `@stcissue`
and `@stcmastery` — **but never `@stckin`**. Only the assignee scan can explain
that dispatch. The accounts are real GitHub users and genuinely assignable.

Four defects were found in that path and are fixed as of 2026-07-27:

| defect | effect | fix |
|---|---|---|
| `extractIssue()` never emitted `assignee` | every hook's `jq '.issue.assignee'` returned `"none"` — 231 `stcgoal` and 16 `stckin` log lines say `none` where a login belonged | `lib/github-webhook-etl.ts` now emits `payload.assignee?.login` |
| detector read only the assignee **set** | assignment was sticky membership, re-firing on every later event; `unassigned` was invisible entirely | a discrete `assigned`/`unassigned` branch reading top-level `payload.assignee`, deduplicated against the set scan |
| `.github-hooks/stc:426` tested `EVENT_TYPE = "issues"` by equality | `.github-hooks/issues` rewrites it to `issues.assigned`, so 165 assignment events fell through to `CONTEXT="pr"` | prefix match on `issues*`, applied to the `issue` branch too |
| `DispatchRecord` carried no action or context | an assignment dispatch and a comment dispatch are indistinguishable in `.stc/dispatches.jsonl` | both fields recorded; `steer()` already received them |

One asymmetry remains **unfixed and deliberate**: `.github-hooks/issues:97`
routes every issue event to `stcissue` unconditionally, regardless of handle.
That is why `stcissue` holds 60 of 70 dispatches. Changing it is a routing
policy decision, not a bug fix, and belongs to a human.

---

## I — Intent

**Assigning an issue to a seat means: reach the goal described in it.**

A mention is a request for work; an assignment is the same request with a name
attached. Neither should terminate in a chart. The seat's own responsibility is
not to do the work but to **prepare the delegation faithfully** — assess what the
goal actually contains, open a space named for it, write the briefs, start the
agents, and keep a record of who was given what.

---

## S — Specifications

### S1 · Complexity is a count of facets, not a feeling

**Complexity = the number of independent work-facets the goal contains.** Facets
are independent when one can be worked without waiting on another's answer. Not
difficulty, not hours, not file count.

The lane agent takes a facet itself until the coordination load exceeds it:

```
complexity ≤ 6   →  subagents = complexity − 1     (lane agent works a facet)
complexity > 6   →  subagents = complexity          (lane agent only coordinates)
cap at 10
```

| complexity | subagents | shape |
|---|---|---|
| 1 | 0 | one agent, no fan-out |
| 3 | 2 | the case named in the original ask |
| 6 | 5 | fan-out plus a synthesis pass |
| 10 | 10 | the lane agent stops working and only coordinates |

Above 10 the goal is not complex, it is **unscoped**. The correct response is to
say so and ask for it to be split — never to spawn twelve agents at a thing
nobody has bounded.

The assessment is written into the triage key so it is auditable:

```json
{"verdict":…, "execute":"delegate", "complexity":3,
 "facets":["…","…","…"], "reasoning":…}
```

The `facets` array is the evidence for the number. A complexity of 3 with two
facets listed is a mis-assessment visible on its face — the same discipline the
day file uses, where a claim carries what proves it.

### S2 · What the seat does when it delegates

1. Assess complexity; enumerate the facets.
2. Open a space named for the issue: `stc-<bot>-<repo-slug>-<issue>`.
3. Write one brief per facet **to a file**, plus a coordinating brief when
   subagents ≥ 2.
4. Start the agents; hand each its brief **by pointer**, never by long send — a
   compound send arrives clipped in an agent pane, and a clipped brief runs the
   wrong work without saying so.
5. Record who was given what, where, against which triage key.

Implemented today by `scripts/stc-dispatch-work.sh` for the single-facet case.
Multi-facet fan-out is specified here and not yet built.

### S3 · The transport, stated honestly

**Today this works only on the machine running the multiplexer, and only by a
local shell script.** Everything below was verified against the running system
on 2026-07-27, not read from documentation.

| capability | status |
|---|---|
| HTTP surface reachable from another machine | **works** (ngrok publishes `:3335`) |
| read tmux inventory over HTTP | **works** |
| send keys to an **existing** tmux pane over HTTP | **works** — `POST /api/stc/steer` |
| read herdr inventory over HTTP | **broken at runtime** — `spawn herdr ENOENT` |
| send keys to an existing **herdr** pane over HTTP | **absent in practice** |
| create a workspace / tab / pane over HTTP | **absent** — no route exists |
| start an agent in a pane over HTTP | **absent** — no route exists |
| do any of it from another machine | **absent** — herdr binds a `0600` unix socket and no TCP port |

Three specific blockers, in the order they must be cleared:

1. **`herdr` is not on the Next server's `PATH`.** Every herdr route returns
   `spawn herdr ENOENT` regardless of what code is written above it. Fix by
   setting `TIDE_HERDR_BIN` — **not** by broadening `PATH`; see §S5.
2. **`lifecycle_authorized` is hard-coded `false`** in `packages/tide/src/herdr.ts`.
   This is a deliberate refusal, not an oversight: its own comment says no
   lifecycle verb ships until the closure-receipts contract does, and that
   contract does not exist in `packages/tide-contract/`. The refusal should be
   honoured, and the receipts contract written first.
3. **The steer gate has no server-side posture.** `~/.miadi/navigator/config.yml`
   says `mode: observer` and the server has no TTY, so `POST /api/tide/steer`
   cannot send even with a valid token. The asymmetry is backwards: the *gated*
   path is dead while the *ungated* `POST /api/stc/steer` is live and publicly
   tunnelled.

**herdr is not the limitation.** `herdr api schema --json` advertises 85 socket
methods including `workspace.create`, `tab.create`, `pane.split`, `agent.start`,
`agent.send`, `events.subscribe`. It can do all of this. Nothing in Miadi asks
it to over HTTP.

### S3b · Closing the cycle — a lane is not done when it stops

An agent going quiet is not evidence of completion. Before a delegation is
called finished, four things are checked **in the lane's worktree**, not
inferred from the transcript:

```
git -C <worktree> status --short          # nothing uncommitted that matters
git -C <worktree> log --oneline @{u}..    # nothing unpushed
gh pr view <n> --json state,mergeable     # the PR exists and can land
herdr agent list                          # what the agent's status actually says
```

Audited 2026-07-27 for both of the day's lanes: zero unpushed commits each,
both PRs `OPEN` and `MERGEABLE`, agents `idle` and `done`. The only uncommitted
files were the briefs themselves.

**Briefs live in one place.** `.stc/briefs/<label>.md` in this repo, never only
in the target worktree. A brief written into someone else's tree is provenance
that disappears with the worktree — and the worktree is temporary by design.
`stc-dispatch-work.sh` already writes there; hand-written briefs get copied
there too.

### S3c · Fork issues — fix upstream, then invite the cherry-pick

A fork sends work upstream as issues. The fork is often on another machine,
with another owner and its own deadline (`miadisabelle/mightyeagle` on eury is
the standing example). It must not be blocked waiting for an upstream release,
and upstream must not have the fix applied twice in two shapes.

The cycle, in order:

1. **Fix upstream**, in the session's own feature branch. Upstream is where the
   fix belongs, because it is where the next consumer will look for it.
2. **Push, and verify against the running system** — the rebuild gate applies;
   a fix reported from the source tree is not a fix.
3. **Comment on the fork's issue with the commit to take**, so the fork can move
   now rather than when upstream next releases. Draft it; a human sends it. The
   comment carries three things and nothing else:
   - the **exact sha** and the branch it is on,
   - the **cherry-pick line**, ready to paste,
   - what to **verify after** applying, in the fork's own environment — because
     a fix that holds upstream can meet a different reality downstream.

```
git fetch <upstream-remote> <branch>
git cherry-pick <sha>
```

4. **Do not close the fork's issue.** Upstream fixed its own copy; whether the
   fork's copy is fixed is the fork's to say. Closing on their behalf claims a
   verification that was never run on their machine.

The direction matters and is easy to get backwards: **the fix travels upstream
first and is offered downstream** — never applied directly to the fork by
upstream, which would give one change two histories and no owner.

### S4 · What must not be mistaken for a working capability

There is a chain from HTTP to a created workspace, and it must be named plainly
because it is the thing most likely to be reported as an API:

```
POST /api/stc/steer  →  tmux send-keys into the seat's pane
                     →  an LLM reads the injected prompt
                     →  it may choose to run scripts/stc-dispatch-work.sh
                     →  that script runs herdr workspace create / agent start
```

This is **prompt injection into a local model that may or may not run a shell
script.** It is non-deterministic; the HTTP response is a receipt about
keystrokes and contains no workspace, tab, or pane id; there is no correlation
id; and there is no failure signal if the model declines. It is a hope with a
success rate, not a route.

### S5 · A security finding that blocks the obvious fix

`POST /api/agent/execute` has **no authentication of any kind** — verified:
zero occurrences of any token or `authorization` check in the route — and it
reaches `spawn('claude', ['--print', …, task])` with a caller-controlled task
and caller-controlled `allowedTools`. The port is published through an ngrok
tunnel.

It is inert today **only** because `claude` is missing from the server's `PATH`
— the same accident that disables the herdr routes.

**Therefore: do not fix the herdr `PATH` problem by broadening the server's
`PATH`.** That single change would arm an unauthenticated remote command
execution endpoint at the same moment it revives the herdr reads. Use
`TIDE_HERDR_BIN` pointing at the binary, and gate `/api/agent/execute` before
anything about the server's `PATH` is touched.

Two smaller disclosures alongside it: `GET /api/tide/peek` and
`GET /api/tide/herdr` are unauthenticated and publicly tunnelled, exposing
working directories, pane labels, agent status and scrollback; and
`POST /api/stc/workspaces` (a 27-row registry of real repository paths) has no
gate either.

---

## E — Exportation

**Do not open a new epic.** `#470` already carries this work with five open
children, and `#474` already names the exact verbs — *"create workspace, create
tab, split pane, run command, focus, close, and agent steering as explicit
capabilities"* — routed through proposal, approval and audit gates. A parallel
epic would fragment it.

What should be added, in order:

1. A **security issue** for `/api/agent/execute`, filed ahead of everything else,
   because the natural fix for #472 arms it.
2. A **deployment note on `#472`**: the read-only herdr adapter is written and
   correct, and is non-functional purely because of `TIDE_HERDR_BIN`. That is a
   one-line unblock of work already done.
3. A **closure-receipts contract** in `packages/tide-contract` as the named
   precondition `packages/tide/src/herdr.ts` already states for lifecycle.
4. Lifecycle verbs, then routes, then the composite `POST /api/tide/lane` that
   does create → start → deliver as one receipted transaction returning
   `{workspace_id, tab_id, pane_id, correlation_id}`. That composite is the
   actual ask; `scripts/stc-dispatch-work.sh` is its bash prototype with no
   receipt.

The generalizable lesson: **the multiplexer was never the constraint.** herdr
exposes everything needed. What is missing is a contract, an authorization
posture, and the routes between them — and a habit of checking the running
system before reporting a capability, since three of the surfaces in this
document are described as working somewhere and answer `ENOENT` when called.
