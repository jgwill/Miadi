# RISE Specification: PDE Seat Dispatch — one envelope, three postures

## Status: 📋 PROPOSED — NOT IMPLEMENTED

> **No route, envelope, guard or ledger described here exists in code.** The
> transports it rides on *do* exist and are named with their verified behaviour
> under **Current Reality**; everything expressed as `PdeDispatch*` is a
> destination.

**Version**: 0.1.0
**Master**: [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
**Last Updated**: 2026-08-14
**Related**: jgwill/Miadi#286, jgwill/Miadi#258 (never touch what you were not asked to touch)

---

## R — Reverse Engineering

### Current Reality — the transports that already work

Two HTTP surfaces already put text into live seats, and one script already
opens new ones. All three were built for the STC bots. Their verified
properties are the constraints this specification must live inside:

**Pane-precise steering.** Addresses one pane: a tmux index or `%N`, or a herdr
`w1:p2` — optionally by durable `paneLabel` + `session`, re-resolved at send
time. Message ≤ **2000 chars**, newlines and control characters rejected. It
can build a *plan without executing it* (`preview`), returning the exact
argv it would run. **Over the cap it rejects outright** — a 400, not a
truncation. Execution is two commands: a literal send, then a submit —
`send-keys -l` then `send-keys C-m` for tmux; `pane send-text` then
`pane send-keys Enter` for herdr.

At the package level it passes a three-part gate: target visible in the live
inventory *now*, a controller posture with a TTL, and an interactive TTY. **Over
HTTP, only the first part is live.** The sanctioned carve-out asserts the
posture and the interactivity unconditionally, and the route applies it to every
request that passed the writer check — machine tokens included, not only a human
at a keyboard. So the honest statement of what an HTTP steer is gated by is:
**a writer credential, plus target liveness.** When this pack says its own
dispatch surface must be "no weaker", that is the bar it means.

**Logical-seat steering.** Addresses a *name* — and the three name-fields are
not three alternatives. `bot` is **required**, drawn from a closed five-name set
belonging to the STC bots; `seat` and `class` are optional routers *on top of*
it. Names resolve through a JSON registry to a tmux session **plus the pane
inside it running a named command**, so a steer never lands wherever focus
happens to be. Message ≤ **6000 chars**, newlines flattened; **over the cap it
truncates and attaches a warning** that nothing downstream currently reads. The
registry is re-read from disk on every call — no cache, no restart. It writes an
attempt ledger, drafts a structural-tension chart, and expects the seat to write
its verdict back to a triage key.

Two further properties, both verified and both consequential for this pack:

- **The caller's text is not what arrives.** The transport composes
  `preamble + the bot's own template + postamble` around it, and that postamble
  instructs the seat to write a triage key and to delegate through the STC work
  script. A PDE pointer sent as-is would reach the seat wrapped in someone
  else's ceremony.
- **"Never a silent fallback" is true of `seat` and false of `class`.** An
  unknown `seat` refuses by name. An unroutable `class` resolves to *nothing*,
  sets no error, and lands on the **default** target. The quality is real but
  its boundary is narrower than it looks.

**Lane creation.** A shell script opens a workspace, starts an agent in it, and
then — the detail that matters most — `pane run`s **a pointer to a brief file**,
because *"long compound sends get clipped in an agent pane."* The payload never
touches the wire.

### Structural quality worth preserving

Two, and they are not negotiable:

1. **Resolve the target at send time, not at request time.** Both transports
   re-resolve; neither trusts an id captured earlier.
2. **The pointer, not the payload.** A terminal is a lossy transport for
   anything long, and both existing transports prove it in opposite directions
   — one rejects, one truncates with a warning nobody reads.

*(Refuse-rather-than-fall-back is the third, and it is stated once in the master
spec rather than three times across the pack. Its verified boundary is above.)*

---

## I — Intent

### Primary intent

**Give PDE one way to say "have this decomposed by that seat"** that works
identically whether the seat is a name in a registry, a pane someone is looking
at, or a lane that does not exist yet — and that cannot, by construction, send
more than a terminal can receive or interrupt a human mid-sentence.

### Desired Outcome

An envelope goes in. A `dispatch_id` comes back immediately, before any seat is
touched. From that moment the caller polls nothing: the ledger beside the
decomposition tells the whole story, including the story where it did not work.

### Structural Tension

- **Current Reality**: PDE has no way to ask for work to be done by a seat. The
  steering layer that could carry it speaks a vocabulary about GitHub mentions
  and bots, capped for prompts, keyed to triage verdicts.
- **Desired State**: PDE speaks its own envelope, and the steering layer is one
  of its transports rather than its owner.
- **Natural Progression**: writing the brief to disk removes the size question →
  with size gone, all three postures carry the same pointer → with one pointer
  shape, posture becomes a routing decision rather than three features.

### Success Criteria

- [ ] One envelope; posture chosen by a discriminator, not by a different endpoint
- [ ] The wire payload is a pointer, always, in all three postures
- [ ] `preview` returns exactly what would be sent, and sends nothing
- [ ] Occupancy is checked before any write into an existing pane
- [ ] A second dispatch to a seat already holding one refuses
- [ ] Refusals name a reason and a command a human could run instead
- [ ] The ledger lives beside the decomposition, not in a global file, and can be found by id alone
- [ ] An unroutable `class` refuses rather than landing on a default

---

## S — Specification

### Data

#### `PdeDispatchRequest`
Description: everything needed to turn a prompt into a `.pde/` folder produced
by somebody else's hands.

- **Behavior:** Validated whole before anything is written. Invalid envelopes
  never reach `briefed`. Either `prompt` or `prompt_ref` is present, not both.

```jsonc
{
  "prompt": "…",                 // the text to decompose; mutually exclusive with prompt_ref
  "prompt_ref": "path",          // an existing file to decompose from
  "engine": "claude",            // any engine the CLI supports; omitted means the seat's default
  "model": "…",                  // optional
  "child_kind": "milestone",     // milestone | issue | sub-task | follow-up | refinement | sibling
  "parent_pde_id": null,         // uuid, or null for a root
  "parent_path": null,           // the parent's folder, when nesting
  "workdir": "/abs/path",        // where the .pde/ tree lives; required
  "seat": { … },                 // see PdeSeatSelector
  "callback": { … },             // see 02-pde-callback-contract
  "timeout_seconds": 1800,       // the deadline written into the brief; default stated below
  "preview": false,              // build the plan, touch nothing
  "requested_by": "…"            // human or agent identity, recorded in provenance
}
```

- **Refusal rules:** `workdir` must exist and be a directory. `child_kind:
  milestone` is mutually exclusive with `parent_pde_id`/`parent_path` — a
  milestone is a root — and, symmetrically, **every other kind requires a
  parent**, which the CLI already enforces at the seat. Stating only half of
  that rule lets `{child_kind: "issue", parent: null}` validate here and fail
  there. `parent_path`, when given, must contain a readable `meta.json`.
- **Refusal rules:** `engine` must be one the *reconciler's own schema* admits,
  which is narrower than the set the CLI supports. A dispatch that asks for an
  engine the meta schema rejects produces a tree that cannot be validated on
  arrival. Either constrain the field to the schema's set, or widen the schema
  first — and widening it is a dependency of this pack, not a detail.
- **Default:** `timeout_seconds` defaults to 1800. A decomposition that has said
  nothing for thirty minutes is more likely dead than thinking, and the deadline
  costs nothing when a seat reports `progress`.

#### `PdeSeatSelector`
Description: which hands do the work. A discriminated union — three postures,
one field name.

```jsonc
// posture: named — a seat that exists in a registry
{ "posture": "named", "seat": "mia" }

// posture: pane — one exact live pane
{ "posture": "pane", "multiplexer": "tmux|herdr",
  "pane": "%118" /* or "w1:p2" */, "pane_label": "…", "session": "…" }

// posture: fresh — a lane that does not exist yet
{ "posture": "fresh", "label": "pde-<short-uuid>", "cwd": "/abs/path",
  "agent": "claude", "model": "…" }
```

#### `PdeDispatchPlan`
Description: what `preview: true` returns, and what a real dispatch records
before executing. It contains no secrets.

- **Fields:** `dispatch_id`, `posture`, `resolved_target`, `transport`,
  `brief_path`, `pointer_text`, `argv[]` (the literal commands that would run),
  `cap`, `pointer_chars`, `will_submit`.

#### `PdeDispatchRecord`
Description: defined in the master spec. Written at every transition, appended
to `<pde-folder>/dispatch/<dispatch_id>.jsonl`.

- **Naming:** `PdeDispatchRecord`, not `DispatchRecord` — the steering layer
  already exports a `DispatchRecord` with a different, camelCase shape, and the
  two would collide in any module that imports both.
- **Behavior:** Before the `.pde/` folder exists there is nowhere beside it to
  write, so the first lines live at
  `<workdir>/.pde/_dispatch/<dispatch_id>.jsonl` and are **moved into the
  folder at `reconciled`**, appended rather than overwritten. A dispatch that
  never produces a folder keeps its whole story in `_dispatch/`, which is
  precisely where an operator should look for the ones that did not work.
- **Behavior:** Because the ledger *moves*, an id alone cannot find it. A
  **dispatch index** — `dispatch_id → { workdir, current_path, state, seat,
  deadline }` — is written at `requested`, updated at every transition, and
  lives in the same store the rest of PDE already uses. This index, not the
  filesystem, is what the status surface reads, and it is what makes the
  one-dispatch-per-seat rule below checkable.
- **Behavior:** When the logical-seat transport is used, the mirror line
  appended to the existing steering ledger uses **that ledger's own shape** —
  its camelCase fields, with the PDE dispatch id in its correlation field — so
  the existing log stays parseable by everything that already reads it. A
  mirror that only the writer can parse is not a mirror.

### Components

#### `BriefWriter`
Description: turns an envelope into a file a seat can read and a sentence a
terminal can carry.

- **Behavior:** Writes `<workdir>/.pde/_dispatch/<dispatch_id>.brief.md`
  containing, all eight and none optional:
  1. the imperative task in one line — the lane's own task, not the next step on some chart;
  2. the full prompt, at full fidelity;
  3. the exact `miaco` invocation to run, including `--dispatch-id`;
  4. the working directory;
  5. the scope boundary — what the seat must *not* write, commit, push or send;
  6. the completion marks — the artifacts that will prove it done;
  7. **the reporting credential**, so the seat receives it by reading a file
     rather than by having it typed into a terminal;
  8. **the deadline**, stated as a wall-clock time, so a seat that is going to
     be late can say `progress` instead of being collected as dead.

  Items 7 and 8 exist because the callback contract requires them; a brief
  written without them produces a seat that cannot report. Then it returns a
  **pointer** of the form:

  ```
  Read <path> and follow it. Reply DONE:<dispatch_id> when the folder exists.
  ```

- **Behavior:** The pointer is bounded by construction — one path and one id —
  so it fits every transport's cap regardless of prompt size. **The prompt is
  never interpolated into the pointer**, not even when short.
- **Behavior:** Briefs are generated, never recalled. The scope boundary and
  the completion marks are emitted by the writer, not left to the caller's
  memory.

#### `SeatResolver`
Description: turns a `PdeSeatSelector` into something that can be written to,
now.

- **Behavior:** `named` → look the name up in the registry; refuse by name when
  absent. `pane` → confirm the target appears in the live inventory *at send
  time*; refuse when it does not. `fresh` → confirm `cwd` exists, then create
  the workspace and start the agent, and treat the newly created pane as a
  `pane` target from then on.
- **Behavior:** Resolution happens twice — once for the plan, once immediately
  before the write. A target that vanished between the two is a refusal, not a
  retry.
- **Behavior:** An **unroutable `class`** refuses. The underlying transport
  resolves an unknown class to nothing and lands on its default target; this
  layer does not inherit that, because a decomposition arriving at a seat nobody
  chose is worse than one that did not arrive.
- **Behavior — who closes a `fresh` lane:** **nobody, automatically.** A lane
  opened for a dispatch holds that dispatch's whole story in its scrollback, and
  a live seat is a relation rather than a resource to reclaim. The dispatch
  reaching a terminal state does **not** close its lane. Closing happens on a
  human's word, per lane, and the ledger's final line names the lane so it can
  be found later. A dispatch layer that tidied up after itself would destroy the
  only copy of what went wrong.
- **Behavior — where the seat stands:** in this version the seat and the
  dispatch surface **share a filesystem**, because the brief is written to a
  path the seat reads directly. A seat on another host is out of scope until the
  brief has a transport of its own, and a dispatch whose `workdir` is not local
  must refuse rather than write a brief nobody can open.

#### `NamedPostureTransport` — the one thing that must exist before the `named` posture can
Description: the logical-seat transport cannot carry a PDE pointer as it stands,
and this pack must say so plainly rather than ranking that posture first and
leaving an implementer to discover it.

- **Current Reality:** the transport requires a `bot` from a closed five-name
  set, then wraps the caller's text in that bot's template and a postamble
  telling the seat to write a triage key and delegate through the STC work
  script. A PDE pointer sent through it today arrives quoted inside someone
  else's instructions.
- **Behavior:** One of two openings must be made first, and this specification
  requires the second:
  1. *A PDE entry in the steering registry* — a sixth template whose prompt body
     is the bare pointer. Cheapest, but it makes PDE a bot in a registry about
     GitHub mentions, and every future PDE change edits a file the STC bots own.
  2. **A `raw` passthrough on the transport** — a flag that skips prompt
     composition entirely and sends the caller's text verbatim, keeping the
     registry's seat resolution, its liveness check, its cap and its ledger.
     **This is the chosen path**: it borrows the transport's addressing without
     borrowing its ceremony, and any future caller with its own vocabulary wants
     the same thing.
- **Behavior:** Until the passthrough exists, **the `named` posture is blocked**
  and must be described as blocked wherever it is ranked. The `fresh` posture
  has no such dependency and is the honest first step if the passthrough is slow
  to arrive.

#### `SeatConcurrency`
Description: one dispatch at a time per seat. Not deferred — chosen here,
because this pack chose the transport that makes it necessary.

- **Behavior:** A `named` or `pane` dispatch to a target already holding a
  dispatch in state `dispatched` or `running` is **refused**, naming the holder's
  `dispatch_id`, and offering `fresh` as the alternative. The state comes from
  the dispatch index, not from reading the pane.
- **Behavior:** This cannot be left to the transport. Its only existing
  collision guard fires **solely for webhook-sourced steers**; an API-sourced
  PDE dispatch passes straight through it, so two dispatches would interleave in
  one composer with nothing in the way. The rule lives here because the hole is
  here.
- **What is genuinely the seat operator's discretion:** the *timeout length* —
  how long a seat may hold a dispatch before it is collected. Not whether the
  rule exists.

#### `OccupancyGuard`
Description: the check that keeps a dispatch from writing over a person.

- **Behavior:** Runs against any existing pane before any write, in the `pane`
  posture always, and in the `named` posture when the registry resolves to a
  pane rather than a fresh one. Three outcomes: **clear** (proceed), **composing**
  (a human has text at the prompt — refuse, do not write, do not submit),
  **busy** (a tool call is in flight — hold and re-check, then refuse on
  timeout).
- **Behavior:** The guard branches on its **exit status**, never on whether it
  printed something. A check that cannot distinguish *nothing is there* from
  *I am looking in the wrong place* returns the reading that lets the caller
  keep moving, which is the failure it exists to prevent.
- **Styling:** A refusal for occupancy reads differently from every other
  refusal — it names the occupant's state and offers `fresh` as the alternative
  posture, because the correct response to an occupied seat is another seat,
  not a retry.

#### `DispatchTransport`
Description: the two-step write, shared by all postures.

- **Behavior:** Send the pointer literally, then submit. Never one combined
  command — a literal send without a submit leaves a staged message, and a
  submit on a half-written line corrupts someone's sentence. These are opposite
  acts that look identical from the keyboard.
- **Behavior:** After submitting, **read the target back** and confirm the
  pointer is present and no longer staged. A dispatch is `dispatched` only when
  it has been read back; sending is not transmission, a mark is.
- **Behavior:** When the transport is the logical-seat surface, one mirror line
  is appended to the existing steering attempt ledger so that a single steering
  log remains the truth about what was typed into seats today.

### Screens

#### Dispatch surface (`POST /api/pde/dispatch`)
Description: where an envelope enters. Named as a conceptual endpoint; the
authority on its auth tier is whatever gate the write-capable steer surfaces
already use, and it must be no weaker.

- **Behavior:** Validates, mints `dispatch_id`, writes the brief, resolves the
  seat, runs the guard, sends, reads back, and returns as soon as the state is
  `dispatched` or `refused` — it does not wait for the decomposition. The
  request returns a `PdeDispatchPlan` plus the terminal state reached.
- **Behavior:** `preview: true` performs validation, brief-path computation and
  seat resolution, and returns the plan with `argv[]` filled — writing no brief,
  touching no seat.
- **Behavior:** Idempotent on a caller-supplied `dispatch_id`: re-posting an id
  that already reached `dispatched` returns the existing record rather than
  dispatching twice.

#### Dispatch status (`GET /api/pde/dispatch/<dispatch_id>`)
Description: the ledger, read back.

- **Behavior:** Locates the ledger through the **dispatch index** — an id alone
  cannot find a file that moves at `reconciled` — then returns the full ordered
  `PdeDispatchRecord[]` and the current state. This is the *only* sanctioned way
  to ask "did it work": callers do not stat the filesystem and do not read
  panes.
- **Behavior:** Evaluates the deadline on the way past, which is half of how a
  timeout is ever noticed at all.

### Creative Advancement Scenarios

**Creative Advancement Scenario**: A prompt too long to type
**Desired Outcome**: A three-page milestone prompt is decomposed by a seat.
**Current Reality**: Every transport caps at thousands of characters and flattens newlines. One rejects an over-long message outright; the other truncates it and attaches a warning that nothing downstream reads — so the loss is either a wall or a quiet one, and neither is a way to send a three-page prompt.
**Natural Progression**: The prompt is written to a brief on disk with its full formatting intact → the seat receives one sentence naming the path → the seat reads the file at full fidelity → size stops being a property of the dispatch at all.
**Resolution**: The cap is never approached, because the payload was never on the wire; and the same path works for a one-line prompt, so there is one code path rather than two.

**Creative Advancement Scenario**: A seat that vanished between plan and send
**Desired Outcome**: A dispatch either lands where it was aimed or does not land.
**Current Reality**: An id captured at request time can name a pane that has since been closed; writing to it either errors obscurely or, worse, reaches a reused id.
**Natural Progression**: Resolution runs again immediately before the write → the absent target is detected → the dispatch moves to `refused` naming the target that is gone → the operator re-dispatches to a live seat or opens a fresh one.
**Resolution**: No dispatch is ever delivered to a seat that was not confirmed present in the same moment it was written to.

---

## E — Exportation

### Implementation priority

1. `BriefWriter`, the ledger and the dispatch index — no transport needed to
   build or test any of them.
2. **The `fresh` posture**, which depends on nothing that does not exist. It
   leads because the `named` posture — the obvious first step, and where an
   earlier draft of this file ranked it — is blocked behind the transport
   passthrough described under `NamedPostureTransport`.
3. `SeatConcurrency` and `OccupancyGuard`, before anything writes into a seat
   that was already open.
4. The `raw` passthrough upstream on the logical-seat transport, then the
   `named` posture end to end.
5. The `pane` posture with `preview` parity.

### What this specification deliberately does not decide

- **Whether PDE seats live in the existing steering registry or a PDE-owned
  one of the same shape.** Either satisfies the contract; the choice belongs to
  whoever owns that registry's growth. It is a genuine either/or, unlike the two
  deferrals an earlier draft carried here — seat concurrency and the transport's
  ceremony wrapping — which turned out to be decisions this pack had already
  made by choosing its transport, and are now made in the open above.
- **Retry policy.** A refusal is a terminal state here. Automatic re-dispatch,
  if it is ever wanted, is a caller's concern and must mint a new
  `dispatch_id`.

---

## Related

- [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
- [02-pde-callback-contract.rispec.md](./02-pde-callback-contract.rispec.md) — how `dispatched` becomes `decomposed`
- [03-miaco-upgrade-requirements.rispec.md](./03-miaco-upgrade-requirements.rispec.md) — what the seat actually runs
- `pde-filesystem-hierarchy.rispec.md` — where the brief and ledger sit relative to the tree

## Acceptance Criteria

⏳ **All of it — `PROPOSED`, nothing built.**

- ⏳ Envelope validation, including **both halves** of the milestone/parent rule
- ⏳ Pointer bounded by construction, verified against both caps
- ⏳ Brief carrying all eight items, credential and deadline included
- ⏳ Dispatch index findable by id alone, across the ledger's relocation
- ⏳ Double resolution, plan and send
- ⏳ Second dispatch to a busy seat refused, naming the holder
- ⏳ Occupancy guard branching on exit status, with a fixture for the composing case
- ⏳ Read-back before declaring `dispatched`
- ⏳ Ledger relocation from `_dispatch/` into the folder at `reconciled`
- ⏳ A `fresh` lane still standing after its dispatch reaches a terminal state

🌸: The whole design turns on one small refusal — never putting the work itself
into the sentence. Hand someone a doorway instead of trying to push the room
through it, and suddenly the room can be any size at all.
