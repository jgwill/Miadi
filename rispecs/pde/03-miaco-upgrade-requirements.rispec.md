# RISE Specification: `mia-co` Upgrade Requirements — what the CLI must gain

## Status: 📋 PROPOSED — NOT IMPLEMENTED, AND NOT IN THIS REPOSITORY

> **Every capability requested here is absent from `mia-co@0.14.2`**, verified
> against the installed package rather than recalled. This file is an *upstream
> ask* addressed to jgwill/mia-code, written from the consuming side. Nothing
> here is a description of behaviour a caller can rely on today, and no Miadi
> code should be written against it until a `mia-co` release carries it.

**Version**: 0.1.0
**Master**: [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
**Target**: jgwill/mia-code — the `miaco` CLI, published as `mia-co`
**Consumer**: jgwill/Miadi (`package.json` currently declares `mia-co@^0.14.2`)
**Last Updated**: 2026-08-14

---

## R — Reverse Engineering

### Current Reality — verified against `mia-co@0.14.2`

The installed package resolves to `0.14.2` both project-locally and on `PATH`,
so there is no version drift to reason around. Verified capabilities and
absences:

**What it does.** `decompose run` writes `.pde/<YYMMDDHHmm>--<uuid>/` holding
`meta.json` and `pde-<uuid>.{json,md}`, nesting children inside their parent's
folder, with `--parent`, `--parent-path`, `--child-kind`, `--meta`,
`--session-id`, `--uuid` and `-w/--workdir` all present. `--child-kind` accepts
`milestone | issue | sub-task | follow-up | refinement | sibling`, and
`milestone` is already mutually exclusive with `--parent`/`--parent-path`. It
dispatches to nine engines by spawning their binaries and captures each one's
session id back into `meta.json`. `--meta <json>` is persisted into a child's
`meta.json` under `provenance`. `--format json` prints a completion payload
containing the uuid, parent, kind, folder and session id.

**What it does not do**, each verified by absence rather than assumed:

| Absent capability | Evidence |
|---|---|
| Any outbound HTTP **from its own code** | Zero `fetch(` call sites in `dist/`; the only `http://` literals are the Ollama base-URL default handed to a spawned engine. **Read this precisely:** `coaiajs` *is* a declared dependency and it pulls in `@octokit/rest`, `openai` and `langfuse` — but **nothing in `dist/` imports `coaiajs`**. The HTTP surface is present in the dependency tree and unreachable from the code. A reader who checks only the manifest will conclude the opposite, so the manifest is not the evidence; the import graph is. |
| Any webhook/callback/notify flag | No `--webhook`, `--callback-url`, `--notify`, `--post-to`, `--on-complete` or `--dispatch-id` on any subcommand's help |
| GitHub milestone creation | No Octokit import, no `gh api` invocation reachable from `dist/`; `gh` appears only as a **provider alias** — `gh: "github-copilot"`, surfaced through `--pva-provider`/`--pva-model` |
| GitHub issue creation | Same; `--child-kind issue` is a local provenance label plus prompt framing |
| Any tmux/herdr awareness | No `tmux`, `herdr` or `send-keys` occurrences anywhere in `dist/` |

**The most useful finding**: `--meta <json>` already writes arbitrary JSON into
`provenance`, and Miadi's own workbench sample data already renders
`provenance: { repository, milestoneNumber }`. **The shape both sides expect
exists**, and `--dispatch-id` below is therefore a named convenience over a
mechanism that ships today rather than new machinery.

**And the correction that matters**: those numbers are *not* unproduced. Miadi's
milestone-chain surface already maintains `(repository, milestoneNumber,
rootPdeId, children[].issueNumber)` in Redis with a durable Postgres shadow,
with `attach-child`, `resolve-child` and `reconcile-count` actions. What is
missing is narrower and must be stated narrowly: **no producer writes
`provenance.milestoneNumber` into a `.pde/meta.json`.** The numbers exist; the
folder does not carry them.

That makes authority a decision this spec must take rather than inherit:

> **The milestone-chain store stays authoritative for milestone and issue
> *state*.** `meta.json.provenance` carries a **stamp, written once at
> creation and never updated afterwards** — a folder's record of what it became,
> not a second live copy. A reader wanting current state asks the chain; a
> reader holding only a folder can still find its way home. Two writers to one
> number is the outcome this rule exists to refuse.

### The quality worth preserving

`miaco` is a local tool with no network of its own, and that is a virtue, not
an omission. It runs where the work is, it writes files, it prints JSON. This
specification asks for **as little erosion of that as possible**: an exec hook
before an HTTP client; `gh` — a tool the operator already authenticated —
before an API client with a token to manage.

---

## I — Intent

### Primary intent

**Let `miaco` answer.** A decomposition run by a seat should be able to tell
whoever asked for it that it started, that it finished, or that it failed —
without `miaco` becoming a networked application.

And, second: **let a milestone-kind decomposition become a real milestone**, so
the label `--child-kind milestone` stops being a promise the tree makes and
nothing keeps.

### Desired Outcome

Two commands and two flags later: a `.pde/` tree produced anywhere can report
itself home, and a milestone tree can be walked once to stand up a GitHub
milestone with its issues, idempotently, with the numbers written back into the
folders that produced them.

### Structural Tension

- **Current Reality**: `miaco` does the work and stops. Everything that wants
  to know must watch a filesystem or be told by a human. The milestone/issue
  vocabulary exists as words in `meta.json` with no act behind them.
- **Desired State**: `miaco` fires a completion hook and can turn a tree into
  GitHub structure through the operator's existing `gh` authentication.
- **Natural Progression**: `--on-complete` costs no dependency and unblocks the
  entire callback contract → with completion observable, `--dispatch-id`
  becomes worth carrying → with correlation carried, the milestone path can be
  triggered by the tree's own reconciliation rather than by a human noticing.

### Success Criteria

- [ ] A completion hook fires on success **and on failure**, with the payload on stdin
- [ ] `--dispatch-id` is persisted into `meta.json` provenance and echoed in the JSON payload
- [ ] A milestone can be created from a root PDE, its number written back
- [ ] Issues can be synced from a tree, idempotently, their numbers written back
- [ ] No new runtime dependency is required for items 1–2
- [ ] Nothing above is assumed by Miadi code before a release carries it

---

## S — Specification

### Components

#### `--on-complete <command>` (on `decompose run`, `continue`, `steer`)
Description: the cheapest possible way for a local tool to be heard.

- **Behavior:** After the run reaches a terminal state, spawn `<command>` with
  the completion payload as JSON on **stdin**. No shell interpretation —
  argv-form, exactly as the existing engine dispatch does.
- **Behavior:** Fires on **failure as well as success**. A hook that only fires
  on success cannot distinguish a crash from a slow run, which is the entire
  problem being solved.
- **Behavior:** The payload is the `--format json` payload plus `status`
  (`succeeded` | `failed`), `error` when failed, and the fields listed under
  `--dispatch-id` below.
- **Behavior:** Hook failure is reported on stderr and **does not change the
  run's exit status**. The decomposition succeeded or failed on its own terms;
  the telling is separate from the doing.
- **Behavior:** A companion `--on-start <command>` firing the same way before
  the engine is invoked is desirable but strictly optional — it is the
  difference between knowing a seat took the work and inferring it.

**Why this shape and not `--webhook-url`:** it introduces no HTTP client, no
retry policy, no TLS surface, no token handling, and no auth vocabulary into a
tool that has none of those today. A caller who wants HTTP passes a one-line
script that reads stdin and posts it. If a native `--webhook-url` is added
later it should be sugar over this same payload, never a second code path.

#### `--dispatch-id <id>` (on the same three commands)
Description: correlation carried through the work.

- **Behavior:** Persisted into the produced `meta.json` under `provenance` —
  the mechanism `--meta` already uses, so this is a named convenience for a
  thing already possible, not new machinery.
- **Behavior:** Echoed in the `--format json` payload and in the
  `--on-complete` payload.
- **Behavior:** Free-form and opaque to `miaco`. It never validates the id, never
  interprets it, and never requires one.

#### `miaco milestone create`
Description: a root decomposition becomes a GitHub milestone.

- **Behavior:** Given a root PDE folder whose `child_kind` is `milestone`,
  create a milestone in the named repository via the operator's existing `gh`
  authentication, titled from the decomposition's primary intent and described
  from its prompt, then write `repository` and `milestoneNumber` back into that
  folder's `meta.json` under `provenance`.
- **Behavior:** **Idempotent.** If `provenance.milestoneNumber` is already
  present and the milestone still exists, it is a no-op that reports the
  existing number. A second run never creates a second milestone.
- **Behavior:** The write is a **stamp**: once `provenance.milestoneNumber` is
  set, this command never rewrites it. A milestone that was closed, renamed or
  renumbered is the chain store's business, per the authority rule above.
- **Behavior:** Refuses, with the `gh` command it would have run, when: `gh` is
  absent or unauthenticated, the repository is not named, or the folder's
  `child_kind` is not `milestone`. **Refuse-and-show-the-command** is the
  posture Miadi's own milestone bridge already takes when its binary is
  unconfigured, and it is the right one.
- **Behavior:** A `--dry-run` prints the milestone that would be created and
  touches nothing.

#### `miaco issue sync`
Description: a tree becomes issues under its milestone.

- **Behavior:** Walk a root folder's tree. For every node whose `child_kind` is
  `issue`, ensure a GitHub issue exists under the root's milestone, then stamp
  `issueNumber` into that node's `meta.json` provenance — written once, never
  rewritten, for the same reason the milestone number is.
- **Behavior:** **Idempotent by two independent marks** — the node's recorded
  `issueNumber`, and a machine-readable line in the issue body naming the
  node's uuid. Either one matching means the issue exists; a node whose
  recorded number points at a deleted issue is reported, not silently
  recreated.
- **Behavior:** Issue bodies are authored structurally — context, desired
  state, the action steps drawn from the node's own action stack, the
  structural tension between current reality and desired outcome, and related
  links. A node's decomposition already contains all five; the command's job is
  arrangement, not invention.
- **Behavior:** Cross-references are written as full `owner/repo#number`, never
  a bare `#number`. A bare number in a body linked from another repository
  resolves to the wrong issue, and the damage is invisible until someone reads
  it.
- **Behavior:** Never closes, never deletes, never edits an issue body a human
  has since edited. Growth only; the tree proposes, the humans dispose.
- **Behavior:** `--dry-run` lists the issues that would be created and the ones
  already standing, and touches nothing. This is the mode that should be run
  first, always, and the command's own help should say so.

### Data

#### Completion payload (stdin to `--on-complete`)

Five of these fields ship today — `decompose run --format json` already prints
`{uuid, parent, kind, pdeDir, sessionId}`. The rest are the ask, marked so the
maintainer reads a delta rather than a whole.

```jsonc
{
  "uuid": "…",                  // EXISTS — the produced pde id
  "parent": "…|null",           // EXISTS
  "kind": "milestone",          // EXISTS
  "pdeDir": ".pde/2608141530--…", // EXISTS
  "sessionId": "…",             // EXISTS

  "status": "succeeded",        // NEW — succeeded | failed
  "workdir": "/abs/path",       // NEW — known to the run, not currently printed
  "engine": "claude",           // NEW
  "model": "…",                 // NEW
  "dispatch_id": "…|null",      // NEW — see the flag above
  "error": { "kind": "…", "detail": "…" }   // NEW — failed only
}
```

- **Behavior:** This payload is deliberately close to what a PDE callback event
  wants, so the wrapper script between them is a field rename and a POST rather
  than a translation layer.

### Creative Advancement Scenarios

**Creative Advancement Scenario**: A milestone that stands itself up
**Desired Outcome**: A person states a milestone-sized intention and finds a GitHub milestone with issues under it, each traceable to the node that proposed it.
**Current Reality**: `--child-kind milestone` writes the word "milestone" into a JSON file. The workbench renders a `milestoneNumber` that nothing has ever produced. Turning a tree into GitHub structure is manual work someone does by reading the tree aloud to themselves.
**Natural Progression**: The decomposition completes and fires its hook → the completion reaches Miadi's callback → reconciliation sees `child_kind: milestone` and emits its ready signal → `miaco milestone create` runs against the folder, then `miaco issue sync --dry-run`, then the real sync once a human has read the list → the numbers land in `meta.json` and the tree and GitHub agree.
**Resolution**: The word in the JSON file and the milestone on GitHub are the same fact, and either one can find the other.

---

## E — Exportation

### Implementation priority

This order is the one carried by the master spec and `STATUS.md`; where an
earlier draft of this file ranked `--dispatch-id` first, the ranking below wins.

1. **`--on-complete`** — one spawn, no dependency. **This unblocks the whole callback contract**, which is why it leads despite `--dispatch-id` being smaller.
2. `--dispatch-id` — persistence through the existing `--meta`→`provenance` mechanism; small enough to ride the same patch release.
3. `--on-start` — the same spawn, earlier.
4. `miaco milestone create --dry-run`, then the real thing.
5. `miaco issue sync --dry-run`, then the real thing.

Items 1–3 are additive flags with no behaviour change when absent, and could
ship in a patch release. Items 4–5 introduce `gh` as an optional runtime
neighbour and deserve their own minor version.

### What the consuming side owes in return

- **Miadi must not write code against any of this before a release carries it.**
  The pinned range in `package.json` is the contract; a spec is not a version.
- When a release does carry it, the Miadi-side brief must state the exact
  `miaco` version it requires, and the dispatch must refuse rather than degrade
  when the seat's `miaco` is older.

### Migration path

Every item is additive. A `miaco` without these flags runs exactly as it does
today, and a `.pde/` tree produced without them is complete and valid. The
milestone commands operate on folders that already exist and change nothing
about how they were produced.

---

## Related

- [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md)
- [02-pde-callback-contract.rispec.md](./02-pde-callback-contract.rispec.md) — where the completion payload is going
- `pde-meta-schema.rispec.md` — the `provenance` object these commands write into
- `pde-filesystem-hierarchy.rispec.md` — the tree `issue sync` walks

## Acceptance Criteria

⏳ **All of it — `PROPOSED`, and upstream. Nothing is testable in this repository.**

- ⏳ `--on-complete` fires on both terminal states, argv-form, stdin payload
- ⏳ Hook failure never changes the run's exit status
- ⏳ `--dispatch-id` round-trips into `meta.json` and both payloads
- ⏳ `milestone create` idempotent, refusing with the command it would have run
- ⏳ `issue sync` idempotent by two marks, structurally authored, `owner/repo#number` refs
- ⏳ No new runtime dependency for the flags

🌸: The kindest upgrade is the one that asks a tool to grow a voice rather than
a whole nervous system — one sentence at the end of the work, spoken in a
language it already knew how to speak.
