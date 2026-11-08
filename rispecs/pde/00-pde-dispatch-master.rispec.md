# RISE Specification: PDE Dispatch — decomposition as work a seat performs

## Status: 📋 PROPOSED — NOT IMPLEMENTED

> **Nothing in this pack exists in code yet.** Every route, flag, envelope and
> lifecycle state described here is a destination, not a description. Where a
> thing *does* exist today it is named under **Current Reality** with its
> verified location, and the specification says explicitly what it must become.
> Read the Current Reality sections before quoting any capability from here.

**Version**: 0.1.0
**Pack**: `rispecs/pde/00-…` (this file) · `01-pde-seat-dispatch` · `02-pde-callback-contract` · `03-miaco-upgrade-requirements`
**Last Updated**: 2026-08-14
**Related**: jgwill/Miadi#286 (workbench reads real artifacts), jgwill/Miadi#285 (filesystem hierarchy), jgwill/mia-code (the `miaco` CLI)
**Supersedes nothing** — it extends `pde-filesystem-hierarchy.rispec.md`, `pde-meta-schema.rispec.md`, `pde-tree-reader.rispec.md` and `pde-consume-route.rispec.md`, which remain the authorities on the folder, the meta, the reader and the harvest.

---

## R — Reverse Engineering

### Current Reality — what a decomposition is today

A decomposition is a **local act by a human at a keyboard**. It happens when
someone types `miaco decompose run -p "…"` in a terminal they are already
sitting in. Verified properties of that act:

- `miaco@0.14.2` writes `.pde/<YYMMDDHHmm>--<uuid>/` containing `meta.json` and
  `pde-<uuid>.{json,md}`; children nest as folders inside the parent's folder.
  Downstream commands (`clarify`, `qmd-inquiry-decompose`, `pde-to-st`, `stc`,
  `executor`) add artifacts into that same folder.
- **`miaco`'s own code makes no outbound HTTP calls.** Its `dist/` contains no
  `fetch(` call sites; the only `http://` literals are an engine base-URL
  default handed to a spawned binary. (Its dependency *tree* does contain HTTP
  clients, via a transitive dependency — but nothing in `dist/` imports that
  dependency. The manifest and the import graph disagree, and the import graph
  is the one that runs.) `decompose run --format json` prints a completion
  payload to stdout and stops there.
- **`miaco` has no knowledge of tmux, herdr, or `send-keys`.** It spawns an
  engine binary directly.
- **`miaco` cannot create a GitHub milestone or issue.** `--child-kind
  milestone|issue` labels a folder's role in its own tree and shapes the prompt
  handed to the engine; no GitHub client is reachable from its code. `gh`
  appears only as a *provider alias* for GitHub Copilot. Note the narrower
  companion truth, corrected in `03`: the milestone and issue **numbers** are
  produced today, by Miadi's own milestone-chain surface — what no producer does
  is write them into a folder's `meta.json`.

Meanwhile Miadi already runs a mature **steering layer** that gets prompts into
live seats — built for the STC bots, not for PDE:

- `POST /api/tide/steer` addresses one exact pane (tmux `%N`, or herdr
  `w1:p2` / durable `paneLabel` + `session`), caps the message at 2000 chars,
  offers a `preview` plan build, and passes a three-part steer gate.
- `POST /api/stc/steer` addresses a **logical seat** — `bot` / `seat` / `class`
  resolved through `config/stc-steering.json` to a tmux session and the pane
  running `claude` inside it — caps at 6000 chars, interpolates a prompt
  template, and refuses (never silently falls back) when a named seat is not
  configured. It writes three ledgers: the attempt to `.stc/dispatches.jsonl`,
  a structural-tension chart to `.coaia/steer-*.jsonl`, and the seat's verdict
  lands in Redis under `stc:triage:*`.
- `scripts/stc-dispatch-work.sh` opens a **brand-new herdr lane** (`workspace
  create` → `agent start` → `pane run <pointer>`) and — this is the load-bearing
  detail — types a **pointer to a brief on disk**, never the payload, because
  long compound sends get clipped in an agent pane.

And a return path exists, half-built: `POST /api/pde/webhook` accepts
`{ decomposition, rootKey, workdir, sentAt }` from `mcp-miadi-code-pde`, stores
it in Redis, and may exec `.github-hooks/pde-received` — which today only logs.
`app/api/pde/milestone-chain` already shells to `miaco steer` via
`MIADI_MIACO_BIN` and, when the binary is unset, **defers by returning the
command for a human to run** rather than pretending.

### The quality worth carrying forward

Each of these systems is honest about refusal. The steer layer refuses an
unconfigured seat. `milestone-chain` defers instead of faking. The workbench's
sidebar refresh button is `disabled` with the title *"Refresh unavailable —
data is local/sample only."* **That honesty is the beloved quality of this
codebase and the dispatch layer must inherit it**: a dispatch that cannot land
says so, in the ledger, with the command a human could run instead.

### What is simulated today, and must be named as such

`components/pde-workbench/pde-workbench.tsx` performs **zero network calls**.
Its store is a hand-authored `SAMPLE_DATA` constant; "Run chain" is a 1.1 s
`setTimeout` that fills canned strings; the create view prints a convincing
`$ miaco decompose run -p "…"` line while spawning nothing. Making that
component live is jgwill/Miadi#286's work and is *not* re-specified here — this
pack specifies the machinery underneath it, so that #286 has something real to
call.

---

## I — Intent

### Primary intent

**Establish decomposition as work that can be dispatched to a seat and reported
back from it** — so that a prompt entering Miadi from any surface (workbench,
API, webhook, another agent) becomes a real `miaco` run in a real terminal,
under a named seat's hands, and returns as a real `.pde/` tree that Miadi knows
about the moment it exists.

### Desired Outcome

A person or an agent states a prompt. Miadi writes a brief, resolves a seat,
hands the seat a pointer, and watches the ledger. The seat runs `miaco`. When
the folder is written, Miadi hears about it — by a callback, not by polling a
directory — and the workbench shows the new node in its tree. Nobody typed a
command into a terminal to make that happen, and nobody had to guess whether it
worked, because every state transition left a line.

They will know it is achieved when: a dispatch id can be traced from the
request that created it, through the brief on disk, to the seat that took it,
to the `.pde/` folder it produced, to the GitHub milestone and issues that
folder became — with no manual step between, and every refusal legible.

### Secondary intents

1. **One vocabulary for three seat postures** — a named seat, an exact live
   pane, and a freshly opened lane are three transports of one contract, not
   three features.
2. **`mia-co` gains the smallest possible upstream surface** — an exec hook
   before an HTTP client, `gh` before an API client. Named in
   `03-miaco-upgrade-requirements`.
3. **A milestone born from a decomposition** — `--child-kind milestone` stops
   being only a label and becomes a real GitHub milestone with real issues
   under it, with the numbers written back into `meta.json`.
4. **A dispatch never interrupts a human.** A pane where someone is composing
   is occupied, and the dispatch waits or refuses.

### Structural Tension

- **Current Reality**: decomposition is a keystroke a human performs in a
  terminal they already occupy; Miadi learns about the result only if someone
  tells it. The steering layer that could carry the work speaks STC-bot
  vocabulary, and the CLI that does the work has no way to answer.
- **Desired State**: decomposition is a dispatched act with a correlation id, a
  seat, a ledger and a callback; Miadi is present for the whole of it.
- **Natural Progression**: the brief-on-disk pointer already proven by
  `stc-dispatch-work.sh` makes the payload size question disappear → with size
  gone, the existing steer routes are already sufficient transports → with a
  transport, the only thing missing is a way for `miaco` to answer, which is
  one exec hook → with an answer, the milestone/issue path is just a second
  consumer of the same completion event.

### Success Criteria

- [ ] A `PdeDispatchRequest` can be satisfied by all three seat postures with one envelope.
- [ ] No dispatch ever sends a payload larger than its transport's cap; briefs live on disk.
- [ ] A dispatch into a pane occupied by a composing human refuses, and says why.
- [ ] `miaco` reports completion without Miadi polling the filesystem.
- [ ] A root PDE of `child_kind: milestone` becomes a GitHub milestone; its `issue` children become issues under it; the numbers land back in `meta.json`.
- [ ] Every state transition writes a ledger line; every refusal names the command a human could run instead.
- [ ] No state can be entered that has no exit, and no ledger can be written that cannot be found by its id.
- [ ] A seat holds one dispatch at a time.
- [ ] Nothing above is claimed as working until it is; `STATUS.md` is the authority.

---

## S — Specification

### The ceremony, end to end

**Behavior:** A dispatch advances through named states. Each transition appends
one line to the dispatch ledger and is idempotent under retry.

| State | Meaning | Who writes it | Reachable from |
|---|---|---|---|
| `requested` | An envelope was accepted and validated | The dispatch surface | — (entry) |
| `briefed` | The brief exists on disk at a path the seat can read | The dispatch surface | `requested` |
| `dispatched` | The pointer reached the seat, was submitted, **and was read back** | The transport | `briefed` |
| `running` | The seat reported it started work | The seat, via callback | `dispatched` |
| `decomposed` | A `.pde/` folder exists with a parseable `meta.json` | The seat, via callback | `dispatched`, `running` |
| `reconciled` | Miadi read the tree, validated it, attached it, indexed it | The callback receiver | `decomposed` |
| `unreconciled` | A folder arrived and its tree does not validate | The callback receiver | `decomposed` |
| `refused` | The dispatch did not land, with a reason and a manual command | **Any** stage before `dispatched` | `requested`, `briefed` |
| `failed` | The seat took the work and it did not produce a tree | The seat, or the timeout | `dispatched`, `running` |

`reconciled`, `unreconciled`, `refused` and `failed` are terminal. Every
non-terminal state has an exit — including the timeout's, which is what makes
silence legible rather than eternal. (An earlier draft carried an ASCII diagram
that placed `refused` and `failed` on branches this table contradicts; the table
is the authority and the diagram is gone.)

**A dispatch that reaches `decomposed` but never `reconciled` is not done.**
This mirrors the five-stage episode gate the chronicle already enforces: written
is not committed, committed is not pushed. Here: run is not reported, reported
is not reconciled.

### The three postures, one envelope

Detailed in `01-pde-seat-dispatch.rispec.md`. In summary:

Caps in this table are **verified present behaviour** of the transports. Every
refusal listed is **desired** — none of them exists yet, in any posture.

| Posture | Addresses | Transport it rides | Cap *(verified)* | Refuses when *(desired)* | Blocked on |
|---|---|---|---|---|---|
| `named` | a configured seat by name | the logical-seat steer surface | 6000 chars, truncating | the seat is not in the registry; the seat already holds a dispatch | **a `raw` passthrough on that transport** — today it requires an STC bot name and wraps the message in that bot's ceremony |
| `pane` | one exact live pane | the pane-precise steer surface | 2000 chars, rejecting | the pane is not in the live inventory; a human is composing in it; it already holds a dispatch | nothing — the transport suffices |
| `fresh` | a lane that does not exist yet | lane creation, then a pointer | pointer only | the workspace cannot be created, or the working directory is absent | nothing — **this is the honest first posture** |

### The return path

Detailed in `02-pde-callback-contract.rispec.md`. In summary: the existing PDE
webhook grows a correlation id and a lifecycle `event`, keeps its v1 body shape
working untouched, and accepts a **dispatch-scoped credential** minted per
dispatch rather than requiring the seat to hold a general token. It also closes
something true today: that endpoint's reader tier accepts a token published into
browser JavaScript, so the first item of work there is a tightening, not a
feature.

### The upstream asks

Detailed in `03-miaco-upgrade-requirements.rispec.md`. In summary, `mia-co`
needs three things it does not have, in this order of cheapness:

1. `--on-complete <command>` — exec a local command with the completion JSON on
   stdin. Needs no HTTP client; a one-line hook does the POST. **This is the
   item the whole callback contract waits on**, which is why it leads even
   though the next one is smaller.
2. `--dispatch-id <id>` — carried through into `meta.json` so a folder can be
   traced back to the request that asked for it. Rides the existing
   `--meta`→`provenance` mechanism, so it is a naming, not new machinery.
3. `miaco milestone create` / `miaco issue sync` — a `.pde/` tree becomes a
   GitHub milestone with issues under it, via `gh`, idempotently, stamping the
   numbers into `meta.json` while the milestone-chain store stays authoritative
   for their state.

*(This ordering is the pack's; `01`, `03` and `STATUS.md` all carry it.)*

### Data

#### `PdeDispatchRecord`
Description: one line per state transition, written beside the decomposition it
concerns rather than in a global log, so that moving a `.pde/` folder moves its
provenance with it. Named with its prefix because the steering layer already
exports a `DispatchRecord` of a different shape.

- **Behavior:** Append-only JSONL at `<pde-folder>/dispatch/<dispatch_id>.jsonl`.
  When the logical-seat transport is used, one mirror line is also appended to
  the existing steering attempt ledger so that one steering log stays true.
- **Fields:** `dispatch_id`, `state`, `at`, `posture`, `seat`, `transport`,
  `brief_path`, `pde_id?`, `session_id?`, `reason?`, `manual_command?`.

#### `provenance` additions to `meta.json`
Description: what a folder must remember about how it came to exist.

- **Behavior:** Additive only. Existing readers ignore unknown keys; the meta
  schema's `provenance` object gains `dispatch_id`, `seat`, `requested_by`, and
  — for the milestone path — `repository`, `milestoneNumber`, `issueNumber`.
- **Note:** `provenance.repository` and `provenance.milestoneNumber` **already
  appear in the workbench's sample data**, so the shape is anticipated by the UI
  and unwritten by any producer. `03-miaco-upgrade-requirements` names the
  producer.

### Creative Advancement Scenarios

**Creative Advancement Scenario**: A milestone decomposed by a seat that was never opened by hand
**Desired Outcome**: A person states a milestone-sized prompt in the workbench and, minutes later, reads its decomposition — with a GitHub milestone and its issues already standing.
**Current Reality**: The workbench prints a convincing `miaco` command and spawns nothing; `miaco` could do the work but no one is there to type it, and could not report back if it did.
**Natural Progression**: The prompt becomes a brief on disk → a named seat receives a pointer within its cap → the seat runs `miaco decompose run --child-kind milestone --on-complete …` → the completion hook posts the folder to the callback → the receiver reconciles the tree and, seeing `child_kind: milestone`, asks for the milestone to be created and its `issue` children synced → the numbers land back in `meta.json` and the workbench's tree shows them.
**Resolution**: A milestone exists on GitHub whose every issue can be traced to the node that produced it, and the person never left the page.

**Creative Advancement Scenario**: A dispatch that declines to interrupt
**Desired Outcome**: An operator dispatches work to a pane and trusts that it will not corrupt whatever is happening there.
**Current Reality**: A pane's attention is a shared surface, and a live human at a prompt is the one occupant no inventory listing shows. Two messages interleaving is a known, dated injury in this repo's own record.
**Natural Progression**: The pane posture reads the target before writing → composing text that is not ours is detected → the dispatch moves to `refused` with the reason and the manual command → the operator chooses to wait, to pick another seat, or to open a fresh lane.
**Resolution**: The seat's work is intact, the operator knows exactly why, and the refusal is a line in the ledger rather than a silence.

---

## E — Exportation

### Implementation priority

1. **The brief, the ledger and the dispatch index** — `PdeDispatchRecord`, the
   on-disk brief, the state machine, and the id→location index without which a
   moved ledger cannot be found. Everything else depends on correlation
   existing, and none of it needs a transport to build or test.
2. **The `fresh` posture** — it follows the lane-creation shape already proven
   and depends on nothing that does not exist. *(The `named` posture looks like
   the cheaper first step and is not: it is blocked behind a passthrough on a
   transport it does not own. Ranking it first is the mistake this list was
   corrected to stop making.)*
3. **`miaco --on-complete` + `--dispatch-id`** upstream, and on the callback
   side the credential tightening followed by the lifecycle event — the loop
   closes here.
4. **`SeatConcurrency` and `OccupancyGuard`**, then **the `pane` posture**. The
   guards come first: they are what make writing into an already-open seat
   defensible at all.
5. **The `raw` passthrough** on the logical-seat transport, then **the `named`
   posture** end to end.
6. **`miaco milestone create` / `issue sync`** and the reconciliation that
   signals for them.

The workbench going live (jgwill/Miadi#286) can begin at step 2 and does not
have to wait for step 6.

### Dependencies

- `mia-co` ≥ a version carrying `--on-complete` and `--dispatch-id` (does not exist).
- A `raw` passthrough on the logical-seat steer transport (does not exist) — the `named` posture cannot ship without it.
- The steering registry gaining PDE-owned seats, or a PDE registry of the same shape.
- The meta schema's `engine` enum widened to the set the CLI supports, or the envelope constrained to the set the schema admits — one or the other, before a dispatch can name an engine the reconciler would reject.
- `gh` present and authenticated on whichever host performs the milestone path.
- Seat and dispatch surface sharing a filesystem, until the brief has a transport of its own.

### Migration path

Nothing migrates. Existing `.pde/` folders have no `dispatch/` directory and no
`provenance.dispatch_id`; readers must treat both as optional forever. A folder
produced by a human typing `miaco decompose run` remains a first-class
decomposition — **the dispatch layer is an additional way in, never the only
one.**

---

## Related

- `01-pde-seat-dispatch.rispec.md` — the envelope, the three postures, the transports, the ledger
- `02-pde-callback-contract.rispec.md` — the return path and the dispatch-scoped credential
- `03-miaco-upgrade-requirements.rispec.md` — what `mia-co` must gain, in cheapness order
- `pde-filesystem-hierarchy.rispec.md` — the folder is the tree
- `pde-meta-schema.rispec.md` — the meta this pack extends additively
- `pde-tree-reader.rispec.md` — how reconciliation reads what a seat produced
- `pde-consume-route.rispec.md` — the harvest that runs after reconciliation
- `STATUS.md` — the authority on what is real

## Acceptance Criteria

⏳ **All of it.** This pack is `PROPOSED`. No acceptance criterion below has an
implementation to test against.

- ⏳ One envelope satisfies all three postures
- ⏳ Briefs on disk; pointers on the wire
- ⏳ Occupancy respected before any pane write
- ⏳ Callback closes the loop without filesystem polling
- ⏳ Milestone and issues produced from a tree, numbers written back
- ⏳ Every transition and every refusal leaves a line

🌸: A decomposition has always been a thing someone did alone at a keyboard and
then told the others about. This pack is about letting the telling happen by
itself — so the work and the record of the work stop being two separate acts of
attention.
