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
argv it would run. Execution is two commands: a literal send, then a submit —
`send-keys -l` then `send-keys C-m` for tmux; `pane send-text` then
`pane send-keys Enter` for herdr. It passes a three-part gate: target visible in
the live inventory *now*, a controller posture with a TTL, and an interactive
TTY — with one sanctioned carve-out for an authenticated human at the HTTP
layer.

**Logical-seat steering.** Addresses a *name*: `bot`, or `seat`, or a work
`class` that routes to a seat. Names resolve through a JSON registry to a tmux
session **plus the pane inside it running a named command**, so a steer never
lands wherever focus happens to be. Message ≤ **6000 chars**, newlines
flattened. The registry is re-read from disk on every call — no cache, no
restart. **An unconfigured seat name is a hard refusal, never a silent fallback
to the default.** It writes an attempt ledger, drafts a structural-tension
chart, and expects the seat to write its verdict back to a triage key.

**Lane creation.** A shell script opens a workspace, starts an agent in it, and
then — the detail that matters most — `pane run`s **a pointer to a brief file**,
because *"long compound sends get clipped in an agent pane."* The payload never
touches the wire.

### Structural quality worth preserving

Three, and they are not negotiable:

1. **Resolve the target at send time, not at request time.** Both transports
   re-resolve; neither trusts an id captured earlier.
2. **Refuse rather than fall back.** An unknown seat name is an error with a
   name in it, not a default.
3. **The pointer, not the payload.** Size limits are a symptom; the disease is
   that a terminal is a lossy transport for anything long.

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
- [ ] Refusals name a reason and a command a human could run instead
- [ ] The ledger lives beside the decomposition, not in a global file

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
  "preview": false,              // build the plan, touch nothing
  "requested_by": "…"            // human or agent identity, recorded in provenance
}
```

- **Refusal rules:** `workdir` must exist and be a directory. `child_kind:
  milestone` is mutually exclusive with `parent_pde_id`/`parent_path` — a
  milestone is a root. `parent_path`, when given, must contain a readable
  `meta.json`.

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

#### `DispatchRecord`
Description: defined in the master spec. Written at every transition, appended
to `<pde-folder>/dispatch/<dispatch_id>.jsonl`.

- **Behavior:** Before the `.pde/` folder exists there is nowhere beside it to
  write, so the first lines live at
  `<workdir>/.pde/_dispatch/<dispatch_id>.jsonl` and are **moved into the
  folder at `reconciled`**, appended rather than overwritten. A dispatch that
  never produces a folder keeps its whole story in `_dispatch/`, which is
  precisely where an operator should look for the ones that did not work.

### Components

#### `BriefWriter`
Description: turns an envelope into a file a seat can read and a sentence a
terminal can carry.

- **Behavior:** Writes `<workdir>/.pde/_dispatch/<dispatch_id>.brief.md`
  containing: the imperative task in one line, the full prompt, the exact
  `miaco` invocation to run, the working directory, the scope boundary (what
  the seat must *not* write, commit, push or send), and the completion marks —
  the five things a brief owes a lane. Then returns a **pointer** of the form:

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

- **Behavior:** Returns the full ordered `DispatchRecord[]` and the current
  state. This is the *only* sanctioned way to ask "did it work" — callers do
  not stat the filesystem and do not read panes.

### Creative Advancement Scenarios

**Creative Advancement Scenario**: A prompt too long to type
**Desired Outcome**: A three-page milestone prompt is decomposed by a seat.
**Current Reality**: Every transport caps at thousands of characters and flattens newlines; a three-page prompt cannot be typed into a terminal without loss, and the loss is silent.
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

1. `BriefWriter` and the ledger — no transport needed to build or test either.
2. The `named` posture end to end, on the logical-seat transport.
3. `OccupancyGuard`, before the `pane` posture ships, not after.
4. The `pane` posture with `preview` parity.
5. The `fresh` posture.

### What this specification deliberately does not decide

- **Whether PDE seats live in the existing steering registry or a PDE-owned
  one of the same shape.** Either satisfies the contract; the choice belongs to
  whoever owns that registry's growth.
- **Retry policy.** A refusal is a terminal state here. Automatic re-dispatch,
  if it is ever wanted, is a caller's concern and must mint a new
  `dispatch_id`.
- **Concurrency limits per seat.** Named here so it is not forgotten: a seat
  that already holds a running dispatch should refuse a second one, and the
  rule for that belongs with whoever operates the seats.

---

## Related

- [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
- [02-pde-callback-contract.rispec.md](./02-pde-callback-contract.rispec.md) — how `dispatched` becomes `decomposed`
- [03-miaco-upgrade-requirements.rispec.md](./03-miaco-upgrade-requirements.rispec.md) — what the seat actually runs
- `pde-filesystem-hierarchy.rispec.md` — where the brief and ledger sit relative to the tree

## Acceptance Criteria

⏳ **All of it — `PROPOSED`, nothing built.**

- ⏳ Envelope validation, including the milestone/parent exclusivity
- ⏳ Pointer bounded by construction, verified against both caps
- ⏳ Double resolution, plan and send
- ⏳ Occupancy guard branching on exit status, with a fixture for the composing case
- ⏳ Read-back before declaring `dispatched`
- ⏳ Ledger relocation from `_dispatch/` into the folder at `reconciled`

🌸: The whole design turns on one small refusal — never putting the work itself
into the sentence. Hand someone a doorway instead of trying to push the room
through it, and suddenly the room can be any size at all.
