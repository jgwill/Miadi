# PDE Specifications — Status

**Last verified against the filesystem**: 2026-08-14

This file is the authority on what is real. Where a spec in this folder and this
file disagree, **this file wins** — and if this file and the code disagree, the
code wins and this file is stale.

---

## Where PDE specs live (the consolidation question, answered)

The previous version of this file recorded, and only recorded, that four PDE
spec locations existed and nobody knew which owned what. That confusion was
real. Here is the answer.

| Location | What it actually owns | Posture |
|---|---|---|
| `rispecs/pde/` **(here)** | The artifact itself — the folder, the meta, the reader, the consume route — and now the dispatch pack that produces it | **Canonical for the PDE artifact and its lifecycle** |
| `rispecs/miadi-code/pde/` | The decomposition *engine* inside miadi-code — the five-layer pipeline, MCP tools, structural-thinking automation | Canonical for the engine |
| `rispecs/pde-web-ui/` | The web dashboard's own surface spec | Canonical for that UI |
| `rispecs/pde-orchestration-ceremony/pde-orchestration-ceremony.rispec.md` | The Miadi↔miaco orchestration loop at ceremony level | Sits above all three; the dispatch pack here is the mechanical layer beneath it |

**New PDE specs about the artifact or its lifecycle belong here.** A fifth
place is not needed and adding one would recreate exactly the confusion the old
note recorded.

---

## Three-tier state

### ✅ Implemented — verified present in the codebase

| Thing | Where | Note |
|---|---|---|
| `.pde/` nested folder tree | produced by `miaco@0.14.2` | `<YYMMDDHHmm>--<uuid>/` with `meta.json` + `pde-<uuid>.{json,md}` |
| Tree reader | `lib/pde/tree-reader.ts` | `readTree`, `readTreeAuto`, `walkTree`, `harvestArtifacts`, `validateTree`, legacy-flat fallback |
| Ceremony composer | `lib/pde/ceremony-composer.ts` | Engineer view grounded; Ceremony and Story views are templating, and the UI says so |
| Consumed-tree Redis schema | `lib/pde/redis-schema.ts` | `pde:consumed:<session_id>`, 30-day TTL |
| Consume route | `app/api/pde/consume/route.ts` | `POST` reads a tree and composes; `GET` reads the record back |
| PDE webhook receiver | `app/api/pde/webhook/route.ts` | Stores through the shared store function so the timestamp index is maintained. **Its reader-tier gate accepts the `NEXT_PUBLIC_` mirror of the reader token — a credential published into browser chunks.** `02-pde-callback-contract` makes tightening this its item 0 |
| Decompose receiver | `app/api/pde/decompose/route.ts` | Accepts `{decomposition, workdir, sessionId}`, same reader gate, same store function — **a second endpoint doing most of the webhook's job.** `02` rules that the webhook carries the lifecycle and this one does not |
| List / detail / validate / review routes | `app/api/pde/…` | Reader-token gated |
| Milestone chain state | `app/api/pde/milestone-chain/route.ts` + `lib/pde-neon.ts` | Redis hot path with a durable shadow; shells to `miaco steer` when `MIADI_MIACO_BIN` is set, and **defers with the command when it is not** |
| Workbench UI shell | `components/pde-workbench/pde-workbench.tsx` | Renders; see below for what it renders |

### 🔧 Partially implemented — real, but not what the docs claim

| Thing | Reality |
|---|---|
| Workbench data | The component performs **no network calls at all**. Its store is a hand-authored sample constant; "Run chain" is a timed delay filling canned strings; the create view prints a `miaco` command it never runs. Making it live is jgwill/Miadi#286. |
| Mino gist export | `exportToMinoGist()` is a stub returning `null`, so `mino_gist_url` is always `null` in consume responses. |
| `.github-hooks/pde-received` | Fires, and only logs. Its own comments list three unimplemented ideas. |
| `types/pde.ts` enums vs. real folders | On-disk `meta.json` files carry `child_kind`/`children[].kind` values (`sub-task`, `follow-up`) and `provenance.kind` values that the strict Zod enums do not admit. Real trees may fail validation. **Unresolved — worth an issue of its own.** |
| `provenance.repository` / `milestoneNumber` | Rendered by the workbench; **produced today by the milestone-chain surface** (`app/api/pde/milestone-chain` + `lib/pde-neon.ts`, Redis with a Postgres shadow, incl. `attach-child` / `resolve-child` / `reconcile-count`). What no producer does is write them into a folder's `meta.json`. `03` rules the chain authoritative for state and the folder a write-once stamp. |

### ⬜ Not implemented — the dispatch pack, entirely

Everything in `00-`…`03-` is `PROPOSED`. Named here so no reader has to open
four files to learn it:

| Thing | Spec |
|---|---|
| `PdeDispatchRequest` envelope, `PdeSeatSelector`, dispatch surface and status routes | `01-pde-seat-dispatch` |
| Brief-on-disk writer, `PdeDispatchRecord` ledger, dispatch index, state machine | `01-pde-seat-dispatch` |
| Occupancy guard, and one-dispatch-per-seat | `01-pde-seat-dispatch` |
| A `raw` passthrough on the logical-seat steer transport — **the `named` posture is blocked on it** | `01-pde-seat-dispatch` (upstream of PDE, inside this repo) |
| Lifecycle `event` and `dispatch_id` on the callback | `02-pde-callback-contract` |
| Dispatch-scoped credential; reader-tier refusal; idempotency; timeout sweep | `02-pde-callback-contract` |
| Reconciler, path containment, `unreconciled`, ledger relocation | `02-pde-callback-contract` |
| `miaco --on-complete`, `--on-start`, `--dispatch-id` | `03-miaco-upgrade-requirements` (upstream) |
| `miaco milestone create`, `miaco issue sync` | `03-miaco-upgrade-requirements` (upstream) |

### 📋 Older specs in this folder, and their honest state

| Spec | Its own declared status | Reality |
|---|---|---|
| `pde-meta-schema.rispec.md` | Draft, v2.1 | The schema exists in `types/pde.ts`; the migration utility it describes does not, and the enums drift from real data (above) |
| `pde-tree-reader.rispec.md` | Draft (Phase 2, Step 1-2) | **Implemented** — `lib/pde/tree-reader.ts` carries the described API. Integration tests still pending |
| `pde-consume-route.rispec.md` | Draft (Phase 3, Step 1-2) | **Implemented** — the route and its three libs exist. The milestone-closure hook it sketches does not |
| `pde-filesystem-hierarchy.rispec.md` | Draft (Major Refactoring) | **Implemented by `miaco`**, which now writes nested trees; the flat legacy shape still exists on disk and the reader still falls back to it |

Note the pattern: **three of the four older specs are more built than they say.**
Their `Draft` headers were accurate when written and were never revisited. When
touching any of them, correct the header from the filesystem before trusting it.

---

## The reading milestone (jgwill/Miadi#1081), opened 2026-11-22

| Spec | State |
|---|---|
| [04-pde-reading-packages.rispec.md](./04-pde-reading-packages.rispec.md) | ✅ Phase 1 built 2026-11-22: `packages/pde-core` and `packages/pde-ui` 0.1.0 (workspace; npm publish waits on D2), `/pde/<uuid>` drawn from `PdeReading`, walked at 1280 and 400 in both themes, three critic passes (`.mia/pde-reading-261122/`). D1 held; D2 answered, both published at 0.1.0. §Phase 2 not started |
| [05-pde-lineages-and-phases.rispec.md](./05-pde-lineages-and-phases.rispec.md) | 📋 Phases 2 and 3: service layer and miaco's core into `packages/`, then into `@medicine-wheel/prompt-decomposition` (D3 held) |
| [06-pde-observing-seat.rispec.md](./06-pde-observing-seat.rispec.md) | 📋 Ready, not started: the T2 seat waits on Guillaume's go and his approval of the episode; its drafted system waits in `_staging_for_new_episodes/the-decomposition-that-settled-itself-261122/` of the chronicle; D4 held |
| [07-pde-ceremony-in-circle.rispec.md](./07-pde-ceremony-in-circle.rispec.md) | 📋 Proposed 2026-11-23, nothing built: a decomposition is opened as a ceremony of a talking circle, its questions are turns, the circle's answers are its memory. ERD `pde-ceremony-in-circle.erdf.json`. D1 to D4 held. jgwill/Miadi#1087, jgwill/mia-code#100 |
| [pde.kin.md](./pde.kin.md) | the folder's kin file |
| jgwill/mia-code `rispecs/miaco/decompose-settle.rispec.md` | ✅ mia-co 0.21.0 (jgwill/mia-code#99): `decompose settle`, `run --settle`, `run --yolo`; this repository depends on it, the global CLIs on gaia and ilex run it |

The milestone's own decomposition, `.pde/2611220610--53973b5a-682b-43e5-8ed9-6a243289bb33/`, is revised at each step and shows what is done.

---

## What would move the dispatch pack off ⬜

In order, and each independently useful:

1. The brief writer, the `PdeDispatchRecord` ledger, and the dispatch index — no transport required to build or test any of them.
2. The `fresh` posture — it depends on nothing that does not exist. **Not the `named` posture**, which looks cheaper and is blocked behind a transport passthrough it does not own.
3. `miaco --on-complete` upstream; on the callback side the reader-tier tightening first, then `dispatch_id` + `event`. **This is where the loop closes.**
4. One-dispatch-per-seat and the occupancy guard, then the `pane` posture.
5. The `raw` passthrough, then the `named` posture.
6. `miaco milestone create` / `issue sync`, and the reconciliation signal that asks for them.

## Related

- [00-pde-dispatch-master.rispec.md](./00-pde-dispatch-master.rispec.md) — the pack's entry point
- `../miadi-code/pde/STATUS.md` — the engine's own status, which marks v2 items "Not Started" that already exist on disk; do not trust it without a filesystem check
- `../pde-orchestration-ceremony.rispec.md` — the ceremony above this layer
