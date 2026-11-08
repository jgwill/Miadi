# RISE Specification: PDE Callback Contract — how a seat tells Miadi it is finished

## Status: 📋 PROPOSED — NOT IMPLEMENTED

> **The lifecycle event, the correlation id, the dispatch-scoped credential and
> the reconciliation step described here do not exist.** A PDE webhook *does*
> exist and its verified present behaviour is stated under **Current Reality**;
> everything beyond that is a destination. The v1 body shape must keep working
> untouched — that is a requirement of this spec, not an accident.

**Version**: 0.1.0
**Master**: [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
**Last Updated**: 2026-08-14
**Related**: jgwill/Miadi#286

---

## R — Reverse Engineering

### Current Reality — the half-built return path

A PDE webhook exists and works. Verified behaviour:

- It accepts `POST` with a body of `{ decomposition, rootKey, workdir, sentAt }`
  and requires a **reader-tier Bearer token**, failing closed with no
  environment branch.
- **That tier is weaker than it looks, and this is the pack's most consequential
  present-day finding.** The reader check accepts the `NEXT_PUBLIC_`-prefixed
  mirror of the reader token — the value Next.js inlines into public JavaScript
  chunks — on a surface that is published through a tunnel. Anyone who loads a
  Miadi page holds a credential that can post to this endpoint today.
- **A second endpoint already accepts almost the same body.** A decompose route
  takes `{ decomposition, workdir, sessionId }`, gates on the same reader check,
  and writes through the same store function. The protocol fork this spec warns
  about has already happened; §Screens below says what becomes of it.
- It validates that `decomposition.id` and `decomposition.result.primary` are
  present, then stores the record in Redis — writing the record, the timestamp
  sorted-set index and the session index through one shared store function.
  (A prior defect where the route hand-rolled the write and skipped the
  timestamp index — making webhook arrivals invisible to the list surface — is
  recorded in the code as a comment. **Any new write path must go through the
  same store function for the same reason.**)
- When an environment flag is set it fire-and-forgets a repository hook,
  handing it the stored payload on stdin. That hook today **only logs** — its
  own comments list three unimplemented ideas and it exits 0.
- Its expected caller is the MCP-side PDE module, which owns the path constant
  and sends a Bearer token from an environment variable. *(Outside-the-repo
  claim — that module is not in this tree and this was not verified here.)*

What it cannot do: tell you *which request* produced this decomposition, tell
you anything before the decomposition finished, or tell you that one failed.
There is no correlation, no lifecycle, and no failure vocabulary — a dispatch
that dies is indistinguishable from one that was never sent.

### Structural quality worth preserving

- **Fail closed.** The token check has no environment branch.
- **One store function.** The indexes are part of the write, not an optional
  extra a caller might forget.
- **Ignore what you did not ask for.** A caller-supplied storage key that
  disagrees with the effective one is traced and ignored rather than honoured.

---

## I — Intent

### Primary intent

**Let a seat report the whole arc of its work — started, finished, failed —
against the request that asked for it**, so Miadi never learns about a
decomposition by scanning a directory and never wonders whether a silent
dispatch is slow or dead.

### Desired Outcome

The moment a `.pde/` folder is written on any host, Miadi knows: which dispatch
produced it, which seat, which session, and whether the tree parses. The
workbench shows the node. Nothing polled anything.

### Structural Tension

- **Current Reality**: the return path carries a decomposition but no identity
  for the act that produced it, and speaks only one word — *here it is* — with
  no vocabulary for *starting*, *failed*, or *this is attempt two*.
- **Desired State**: one endpoint, one correlation id, a small closed set of
  lifecycle events, and a credential a seat can hold safely.
- **Natural Progression**: adding an optional `dispatch_id` breaks nothing →
  with correlation present, an `event` field becomes meaningful → with events,
  a failure has somewhere to be reported → with failures reportable, a timeout
  becomes a real state rather than a silence.

### Success Criteria

- [ ] A v1 body with no new fields is accepted exactly as before
- [ ] `dispatch_id` correlates every event to its ledger
- [ ] `started`, `decomposed`, `failed` and `progress` are the whole vocabulary
- [ ] A seat can report using a credential scoped to one dispatch, and the browser-published reader tier is refused
- [ ] Duplicate `(dispatch_id, event)` is a no-op, not a second write
- [ ] `decomposed` triggers reconciliation, and reconciliation is what closes the dispatch
- [ ] A folder path outside its dispatch's `workdir` is refused unread
- [ ] No state can be entered that has no exit

---

## S — Specification

### Data

#### `PdeCallbackEvent`
Description: what a seat sends. A superset of the v1 body; every added field is
optional so that an unmodified v1 caller is still correct.

```jsonc
{
  // — v1, unchanged —
  "decomposition": { … },      // required for the `decomposed` event only
  "rootKey": "…",              // still traced-and-ignored when it disagrees
  "workdir": "/abs/path",
  "sentAt": "ISO-8601",

  // — added, all optional —
  "dispatch_id": "…",          // correlates to the dispatch ledger
  "event": "started",          // started | progress | decomposed | failed
  "pde_id": "uuid",            // the folder's id, known before the record is complete
  "folder_path": ".pde/…",     // relative to workdir
  "session_id": "…",           // the engine session the seat captured
  "engine": "claude",
  "attempt": 1,
  "message": "…",              // human-readable, for progress and failed
  "error": { "kind": "…", "detail": "…" }   // failed only
}
```

- **Behavior:** `event` absent means `decomposed` — that is exactly what a v1
  caller means, so v1 keeps working with no special case.

**Each event maps to exactly one dispatch-state outcome. There are four events
and six states; the mapping is not one-to-one and must be stated rather than
inferred:**

| Event | Dispatch state after | Deadline |
|---|---|---|
| `started` | `running` | starts the clock |
| `progress` | **no transition** — appends to the ledger only | **refreshes the deadline** (this is its only reason to exist) |
| `decomposed` | `decomposed`, then `reconciled` or `unreconciled` once the `Reconciler` has run | stops |
| `failed` | `failed` | stops |

`requested`, `briefed` and `dispatched` are written by the dispatch surface and
have no corresponding event — a seat cannot report a state it was not present
for.
- **Behavior:** `decomposed` without a parseable `decomposition` is rejected;
  `started`, `progress` and `failed` require no decomposition at all.
- **Behavior:** Unknown `event` values are rejected rather than ignored. The
  vocabulary is closed on purpose; an open one drifts into a second protocol.

#### `DispatchCredential`
Description: what a seat holds in order to report, and nothing more.

- **Behavior:** Minted at `briefed`, one per dispatch, written into the brief so
  the seat receives it by reading a file rather than by having it typed into a
  terminal. **A credential is never part of the pointer text** — pointers pass
  through terminal scrollback, and scrollback is readable by anyone who can see
  the pane.
- **Behavior:** Authorises exactly: posting events whose `dispatch_id` matches
  its own. It cannot read decompositions, cannot list, cannot dispatch.
- **Behavior:** Expires. A dispatch that has not reported within its window is
  moved to `failed` by timeout, and the credential stops being accepted at the
  same moment — so a very late seat gets a clear rejection rather than writing
  into a story that already ended.
- **Behavior:** A general **writer**-tier credential is also accepted, so
  operators and the existing caller are not locked out. **The reader tier is
  not** — it includes the browser-published mirror named under Current Reality,
  and accepting it would let any page visitor close another dispatch or hand
  the `Reconciler` a path. Migrating the existing v1 caller off the reader tier
  is part of this specification, not a later concern.

### Components

#### `CallbackReceiver`
Description: the endpoint. One path for every event.

- **Behavior:** Authenticates, validates, then **records the event on the
  dispatch ledger first** and acts second. If the action fails, the event is
  still on the record — the ledger is the memory, not the side effect.
- **Behavior:** Idempotent on `(dispatch_id, event)`. A repeat returns the
  original outcome with a flag saying so. Seats retry; retries must be free.
- **Behavior:** All storage writes go through the shared store function that
  maintains the record, the timestamp index and the session index together.
  Bypassing it is the specific defect this area has already suffered once.
- **Behavior:** An event carrying no `dispatch_id` is stored exactly as v1 —
  correlation is a courtesy the sender extends, not a condition of acceptance.

#### `Reconciler`
Description: what runs on `decomposed`, and the only thing that can move a
dispatch to `reconciled`.

- **Behavior:** **Resolves the folder path inside a containment boundary before
  reading anything.** The real path of the folder the event names, and the real
  path of the `workdir` recorded on the dispatch at `requested`, are both
  resolved, and the first must sit under the second. Anything else is refused
  without being read. A caller-named path read without containment is the
  defect this repository has already paid for once, in a different reader.
- **Behavior:** Reads the tree from the contained folder, using the established
  tree reader — validating that every node shares one session and one root, and
  surfacing orphaned children as warnings rather than errors.
- **Behavior:** **A tree that fails validation moves the dispatch to
  `unreconciled`**, carrying the validation errors and the folder path. It does
  not park at `decomposed` — the timeout fires only on the absence of a terminal
  report and would never collect it, so a state with no exit is a state that
  leaks. `unreconciled` is terminal and re-runnable: an operator who fixes the
  tree can ask for reconciliation again against the same `dispatch_id`.
- **Behavior:** Confirms the produced folder's parent linkage matches what the
  dispatch asked for. A child that arrived under a different parent than
  requested is a **discrepancy**, recorded as such and left in place — the
  reconciler reports, it does not rewrite someone's tree.
- **Behavior:** Moves the dispatch ledger from the pre-folder staging location
  into `<pde-folder>/dispatch/`, appending rather than overwriting.
- **Behavior:** When the reconciled root carries `child_kind: milestone`, it
  emits a `milestone-ready` signal. What consumes that signal is specified in
  `03-miaco-upgrade-requirements`. **Reconciliation itself never calls GitHub.**
- **Behavior:** Reconciliation is where the harvest may begin — the existing
  consume route already reads a tree and composes its perspectives, and it is
  the natural next hop. Whether it runs automatically or on request is left to
  whoever owns that route.

#### `DispatchTimeout`
Description: the thing that makes silence mean something.

- **Behavior:** Each dispatch carries a deadline set from its brief. Passing it
  without a `decomposed` or `failed` event moves the dispatch to `failed` with
  `error.kind: "timeout"`, and records the last event actually received so an
  operator can see how far it got.
- **Behavior:** **Something has to notice.** Request handlers do not hold timers
  between requests, so the deadline is evaluated by a **lazy check on every read
  of the dispatch status, plus one periodic sweep** over open dispatches. Named
  because "silence means something" is otherwise a sentence with no process
  behind it. The sweep may be the daily pipeline; it may not be nothing.
- **Behavior:** A timeout is a statement about the **ledger**, never about the
  seat. It does not kill anything, does not touch the pane, and does not clean
  up files. If the seat later finishes, its folder is a valid decomposition
  that simply arrived unattached — and saying so is more honest than pretending
  the dispatch succeeded.

### Screens

#### Callback endpoint
Description: the existing PDE webhook path, extended. Not a new route — a new
version of one, because two endpoints doing the same job is how a protocol
forks.

- **Behavior:** Responds `202` for an accepted event, `200` for an idempotent
  repeat, `400` for a malformed or unknown-event body, `401` for a credential
  that does not authorise this `dispatch_id`, `410` for an expired dispatch.
- **Behavior:** **The webhook path carries the lifecycle; the sibling decompose
  route does not.** That route keeps its present job — accepting a completed
  decomposition from a caller that knows nothing of dispatch — and gains no
  `event`, no `dispatch_id` and no correlation. One endpoint speaks the
  lifecycle, or the fork this section names becomes permanent.
- **Behavior:** The response body always carries the dispatch's current state,
  so a seat that reports learns immediately whether it is still expected.

### Creative Advancement Scenarios

**Creative Advancement Scenario**: A decomposition that failed loudly
**Desired Outcome**: An operator learns within a minute that a dispatch will not produce a tree, and why.
**Current Reality**: A seat that hits an engine error writes nothing and says nothing; the return path has no word for failure, so the dispatch is indistinguishable from one still working. The operator finds out by asking, or never.
**Natural Progression**: The seat's completion hook fires on failure as well as success → it posts `failed` with the engine's error → the receiver records it on the ledger and closes the dispatch → the surface that asked for the work shows a refusal with a reason.
**Resolution**: Failure becomes information at the same speed success does, and the operator's next action is chosen rather than guessed.

**Creative Advancement Scenario**: A seat that reports twice
**Desired Outcome**: A flaky network costs nothing.
**Current Reality**: Retrying a store write risks a second record, a second index entry, and a tree counted twice.
**Natural Progression**: The receiver keys on `(dispatch_id, event)` → the second arrival matches an existing key → the original outcome is returned with a repeat flag → the seat's retry loop ends satisfied.
**Resolution**: Seats can retry freely, which means they will, which means transient failures stop becoming permanent ones.

---

## E — Exportation

### Implementation priority

0. **Refuse the reader tier on this endpoint and migrate the v1 caller to a
   writer credential.** Ahead of everything, because it is true today and costs
   one condition. Every item below widens what this endpoint can do.
1. `dispatch_id` accepted and stored — the single smallest change, and every
   other item depends on it.
2. `event` with the closed vocabulary, defaulting to `decomposed`, with the
   event→state mapping.
3. Idempotency keyed on `(dispatch_id, event)`.
4. The `Reconciler` — containment first, then the read, then the ledger
   relocation, then `unreconciled`.
5. The `DispatchCredential` — until it exists, seats report with a writer
   credential and the brief must say so plainly rather than implying otherwise.
6. `DispatchTimeout`, both the lazy check and the sweep.

### Dependencies

- The dispatch ledger from `01-pde-seat-dispatch` must exist first; there is
  nothing to correlate to otherwise.
- A seat can only report if `mia-co` gained a way to fire on completion —
  `03-miaco-upgrade-requirements`. Until then a human or a wrapper script sends
  the event, which is a valid first implementation and should be stated in the
  brief rather than hidden.

---

## Related

- [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
- [01-pde-seat-dispatch.rispec.md](./01-pde-seat-dispatch.rispec.md) — the ledger these events are recorded on
- [03-miaco-upgrade-requirements.rispec.md](./03-miaco-upgrade-requirements.rispec.md) — who fires these events
- `pde-tree-reader.rispec.md` — how the reconciler reads what arrived
- `pde-consume-route.rispec.md` — the harvest reconciliation can hand off to

## Acceptance Criteria

⏳ **All of it — `PROPOSED`, nothing built.**

- ⏳ v1 body accepted byte-for-byte as before, with `event` defaulted
- ⏳ Closed event vocabulary, unknown values rejected
- ⏳ Every event maps to the stated dispatch state, `progress` included
- ⏳ Idempotency proven by a repeated post
- ⏳ Ledger written before the side effect, in every path
- ⏳ Reader tier refused; the v1 caller migrated to writer or scoped
- ⏳ Containment proven by a folder path outside its dispatch's `workdir`
- ⏳ `unreconciled` reachable, terminal, and re-runnable
- ⏳ Scoped credential never present in pointer text
- ⏳ Timeout evaluated by both the lazy read and the sweep, touching no seat

🌸: The difference between a system that waits and a system that watches is one
sentence sent home at the end of the work. This spec is mostly about making
that sentence safe to say — and making silence, at last, mean something.
