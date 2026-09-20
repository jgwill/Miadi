# `@miadi/honcho-provider` — one provider, one client for Honcho memory

Status: **superseded in its projection half — 2026-09-20, William's word.**
`feat/honcho-memory-integration` never matured and is discarded. What follows is
kept for the recall design and for the drift it documents; read §0 first.

Original framing: design document (envisioning). No code in this file.
Motivating work: branch `feat/honcho-memory-integration`, PR `jgwill/Miadi#502`,
collision issue `jgwill/Miadi#501`.

---

## 0. What changed on 2026-09-20

`@medicine-wheel/honcho` and **the river** landed on the medicine-wheel branch
`claude/medicine-wheel-mia-honcho-tsko1s`. A wheel started with `HONCHO_URL` set
projects every stored beat, ceremony and diary entry into Honcho as it is
written, in the background, with no caller in the loop.

**Miadi already writes through that route.** `lib/wheel.ts` opens
`@medicine-wheel/client`; `app/api/ceremony/list/route.ts` calls
`wheel().ceremonies.create(...)`, which is `POST /api/ceremonies` on the
chronicle wheel — the route the river hangs off. Verified on 2026-09-19 by
creating a ceremony through that same client: it arrived in Honcho carrying
`source: miadi:/api/ceremony/list`, its participants seated as peers, its
`episode_path` on the message.

So **the projection half of this document needs no Miadi code.** Sections 1–2's
premise — six places each carrying their own copy of Honcho knowledge, `toPeerId`
in two files, the chronicle registration shape in three and already disagreeing
about `_incoming-episode-083-osc` — describes the discarded branch. That drift
goes with it.

One correction to the record while it is being read: the medicine-wheel package
claimed the published `@honcho-ai/sdk` speaks `/v2` and a 3.x server 404s it.
That was wrong. Checked against the deployed 3.0.11: SDK 2.2.0 and 2.5.0 both
call `/v3`, and a live `peer.chat` answers. Nothing here was blocked by the SDK.

**What is still open** is the recall half: Miadi's own rooms asking Honcho a
question. That is a much smaller surface than this document designs, and it waits
on `@medicine-wheel/honcho` reaching npm — the package is in the suite's release
set but has never been published.

---

## 1. Purpose

Today the platform talks to Honcho from four places, and each place carries its
own copy of the same knowledge:

| Where | What it holds | How it reaches Honcho |
|---|---|---|
| `lib/honcho-memory.ts` | client singleton, sessions, dialectic recall, search, harvest, queue status | `@honcho-ai/sdk` |
| `lib/honcho-peers.ts` | peer-id normalization, observation settings | pure functions |
| `lib/honcho-chronicle.ts` | chronicle registry, census, episode register/check | `@honcho-ai/sdk` (via the client above) |
| `scripts/honcho-bootstrap-peers.mjs` | persona → peer bootstrap, cards | own `Honcho` client + its own copy of `toPeerId` |
| `scripts/honcho-backfill-chronicle.mjs` | one-shot registry backfill | own `Honcho` client + its own copy of the registration shape |
| `packages/passages/js/lib/mkepisode.js` | birth registration of a new vessel | **raw `fetch` to `/v3/...`** + its own copy of the peer/session constants |

`toPeerId` exists in two files. The chronicle registration shape (the message
content lines and the `{kind, episode, slug, title, date, dir, series, source}`
metadata) exists in three: `lib/honcho-chronicle.ts`, the backfill script, and
`mkepisode.js`. The drift is already observable — the backfill and the live
registry disagree with `mkepisode` about `_incoming-episode-083-osc` (the lab
receipt records the registry skipping it). When the shape lives in three hands,
the census can quietly answer with three truths.

`@miadi/honcho-provider` is the single seam. One client construction, one env
gate, one peer-identity function, one canonical chronicle entry shape. Every
other file — app routes, session manager, MCP tools, scripts, the `mkepisode`
birth seam — consumes the provider instead of re-deriving Honcho behavior.

The provider absorbs `lib/honcho-memory.ts`, `lib/honcho-peers.ts`, and
`lib/honcho-chronicle.ts` wholesale, plus the registration logic currently
duplicated in the two scripts and in `mkepisode.js`.

### Name

`@miadi/honcho-provider`, directory `packages/providers/honcho`.

- The `@miadi/*` scope is fixed by the workspace (`packages/AGENTS.md` forbids
  masked or off-scope names).
- Sibling packages are named for the role they play, with a role suffix:
  `-conductor`, `-contract`, `-schema`, `-weave`. `-provider` reads in the same
  register and states the role precisely: this is the platform's single provider
  seam for one external service, not a re-export of the vendor SDK.
- The suffix also keeps distance from `@honcho-ai/sdk`. `@miadi/honcho` alone
  would read as "our fork of Honcho"; `@miadi/honcho-provider` reads as "our way
  of talking to Honcho", which is what it is.
- "Provider" is already an established suffix in the adjacent
  `@medicine-wheel/*` scope (`@medicine-wheel/storage-provider`,
  `@medicine-wheel/data-store-postgres`), so it does not invent a new word.

Note on the directory: the workspace glob is `packages/*` (single level).
`packages/providers/honcho` is two levels deep and will not be matched until
`pnpm-workspace.yaml` gains `packages/providers/*`. That is a required migration
step, not a detail — see §5.

---

## 2. API surface

The provider is organized as modules under one package export. Two rules hold
across all of them, inherited verbatim from the branch code and confirmed live
in the lab receipt:

- **Env gate.** `isEnabled()` is `Boolean(HONCHO_URL)`. Every function no-ops
  (returns `null`/`void`) when the gate is closed. The platform routes surface
  this as `503 {disabled:true}`.
- **Fail open.** Every helper traces and returns a null-shaped result on error;
  none throws. Session and execution flows never break because memory is down.

### 2.1 Client (`client`)

```
isEnabled(): boolean                       // Boolean(HONCHO_URL)
getClient(opts?): Honcho                    // singleton; baseURL/apiKey/workspaceId
withTracer(fn) / provider-level tracer injection
```

Env read here and nowhere else: `HONCHO_URL` (gate + base URL), `HONCHO_API_KEY`
(bearer JWT, omitted when the deployment is authless — the local stack in the
receipt runs authless), `HONCHO_WORKSPACE_ID` (default `miadi`),
`HONCHO_DEFAULT_USER_PEER` (default `guillaume`), `HONCHO_RECALL_TIMEOUT_MS`,
`HONCHO_RECALL_REASONING`.

One extraction cost is real and belongs in this module. The current code imports
`@/lib/tracer` (`trace`) and dynamically imports `@/lib/data-cache`
(`CachedDataLoader.loadPersonas`, to read a persona's `memoryScope`). A package
cannot resolve the app's `@/` alias. Both become injected: a tracer passed at
client construction (default no-op), and a persona-scope resolver passed where
`ensureSession` needs it (default `undefined` → the persona observes others
only). This is the only behavioral seam the move must cut; everything else is a
file relocation.

### 2.2 Memory — peers, sessions, recall (`memory`)

Direct lift of `lib/honcho-memory.ts` + `lib/honcho-peers.ts`:

```
honchoSessionId(agentSessionId)             // deterministic "miadi-<id>" prefix
ensureSession(agentSessionId, personaId, userId?)  // get-or-create + attach peers
addPersonaToSession(agentSessionId, personaId)
sessionContext(agentSessionId, {tokens?})   // prompt-ready history+summary, no LLM
recall(personaId, query, opts)              // dialectic; LLM-backed; timeout-raced
search(query, {personaId?, sessionId?, limit?})    // hybrid; workspace/persona/session scope
harvestExchange(payload) / harvestResidue(...)
queueStatus(agentSessionId?)                // deriver caught-up signal

toPeerId(raw) / personaToPeerId / userToPeerId
personaObservation(memoryScope)             // observeMe = retention==="permanent"
```

Peer identity and observation are the shared primitive the bootstrap script
duplicates today. `observeMe` drives deriver cost: the lab receipt confirms a
peer with `observe_me:false` enqueues **zero** deriver work units.

### 2.3 Chronicle register (`chronicle`)

Direct lift of `lib/honcho-chronicle.ts`, plus the birth and backfill walks that
currently live outside it.

```
registerEpisode(entry)   // idempotent on (episode, dir); collisions recorded, not merged
listEpisodes()           // every page of the registry, kind==="chronicle-episode"
```

Canonical entry — one definition, imported by the birth seam, the backfill walk,
and the API route, so the three copies collapse to one:

```
metadata: { kind: "chronicle-episode", episode, slug, title, date, dir,
            series: "miadi-chronicle", source }
```

Registration writes one message per episode into session `chronicle-registry`,
authored by peer `miadi-chronicle` (`observe_me:false` — an exact registry, not
derived psychology; the message still gets embeddings, so episodes stay
semantically searchable). Idempotency key is `(episode, dir)`: re-registering the
same directory returns `already-registered`; the same number under a **different**
directory is recorded so the collision is visible in the census, never silently
merged.

- **Birth registration** (the `mkepisode` seam) is the fail-open, no-SDK path:
  `passages` registers the vessel at birth when `HONCHO_URL` is set or
  `--register-honcho` is given (`--no-register-honcho` wins), and drops a truthful
  `.honcho-registration.json` receipt beside `episode.yaml`. Vessel creation never
  fails because registration failed. The provider owns this so `mkepisode` stops
  hand-rolling `/v3` calls.
- **Backfill walk** scans the chronicle root, parses `episode.yaml`, and registers
  what is missing (idempotent, batched). The live run registered 116 episodes,
  highest 151, and surfaced the duplicated numbers.

### 2.4 Census (`census`)

```
checkEpisode(N)     // {episode, taken, entries[]}  — "is N taken?"
census()            // {count, highest, numbers, duplicates, gaps}
nextNumber()        // highest + 1 (see the honest caveat below)
```

Census is client-side aggregation over the paged, metadata-filtered registry.
The receipt pins the filter language exactly, and the tool code must encode it:

- Filters are **metadata-only** and use **bare** operators: `gte`, `lte`, `in`,
  `icontains`, composed with `AND`/`OR`/`NOT`. The `$`-prefixed forms (`$gte`)
  return **200 with 0 rows** — a silent footgun, not an error.
- There is **no server-side max/aggregation**. "Highest number" is a paged scan
  (2 requests at size 100 today) or a binary search on `NOT episode lte X`. Both
  measured under 100 ms in the receipt.
- Census must be **deterministic tool code, not dialectic**. The receipt shows
  dialectic recall under-reporting duplicates (6 of 8) because it is retrieval-
  grounded top-k, not a full-table aggregator. Fine for narrative recall,
  unacceptable for number allocation.

`nextNumber()` returns `highest + 1`, but the provider does **not** claim it
resolves collisions. The atomic claim gate stays git-side (`jgwill/Miadi#501`).
Two agents racing the same N converge on one session id, but both directories
attach — a `checkEpisode(N)` re-read after register is the cheap guard the
provider should expose and document as such.

One census hazard the provider must own as a first-class operation:
**renumber reconcile.** The receipt records that renaming ep140→150 and
ep141→151 on disk left the Honcho registration pointing at the old dirs — the
registry answered with yesterday's truth. A Honcho session id cannot be re-keyed,
so the id is opaque history and `metadata` is the mutable truth. The provider
exposes `reconcile(root)` — diff `metadata.dir` against the filesystem, update
metadata on renumber — so the census does not silently strand.

### 2.5 Intention memories as first-class entries (`intention`)

Verified in the receipt (Round 3): an intention landed in `chronicle-registry`
as a message authored by peer `guillaume`, metadata
`{kind: "chronicle-intention", pr, date, source}`, and dialectic recall grounded
on it correctly ("every episode registered at birth, ~150 backfilled, a census
any agent can query…"). It answers "where is this work going?", which the
episode rows alone cannot.

Today that entry is written ad hoc. The provider makes it a typed operation
alongside episode registration:

```
registerIntention(entry)   // {kind:"chronicle-intention", text, pr?, date?, source?, author?}
listIntentions()           // the non-episode registry entries
```

Intentions share the `chronicle-registry` session but are filtered by
`kind: "chronicle-intention"`, so census (which filters on
`kind: "chronicle-episode"`) never counts them as episodes. Unlike the registry
episode messages, an intention authored by an observed peer (`guillaume`) does
enqueue deriver work and becomes conversationally recallable — which is the point
of an intention: it is meant to be reasoned about, not just listed.

### 2.6 Peers / workspaces (`peers`)

The persona-bootstrap logic (`scripts/honcho-bootstrap-peers.mjs`) folds in as a
provider operation: read personas, compose cards (description, capabilities,
traits, memory scope, MIA.md/MIETTE.md identity distillation), get-or-create one
peer each plus the human peer, set observation from `retention`. Workspace
selection is one env read in the client. This removes the second copy of
`toPeerId` and the second `Honcho` construction.

### 2.7 Distributed memory spaces — verified vs envisioned

The herd (gaia, and the herd-mates named `eury`, `ilex`, `yaupon`) raises the
question of where memory physically lives. Keeping this section honest:

**Verified today.**
- One workspace, `miadi-dev`, on one host, over a local Honcho v3 stack (API
  3.0.11). `HONCHO_WORKSPACE_ID` selects it; list endpoints are read-only and do
  not create workspaces.
- Remote reach exists two ways: `scripts/honcho_remote.sh` runs `honcho-cli`
  over SSH against a chosen `HONCHO_URL`, and `etc/mcp-config-honcho.json` points
  the MCP client at **cloud** Honcho (`https://mcp.honcho.dev`, workspace
  `miadi`, user `guillaume`).
- The MCP tools never hold a Honcho SDK — they proxy through the platform's
  `/api/honcho/*` routes, so a single deployment's env decides which Honcho and
  which workspace answers.

**Envisioned.** Two topologies, and the recommendation differs by memory kind:

- **Hub-and-spoke** — one authoritative workspace (the chronicle registry lives
  on the hub, e.g. gaia's stack or cloud Honcho). Herd-mates `eury`, `ilex`,
  `yaupon` write and read through the provider pointed at the hub `HONCHO_URL`
  (directly, or through the platform route for auth centralization). This is the
  **required** shape for the chronicle registry and census: collision detection
  is only correct against a single source of truth. A federated census cannot
  reliably answer "is 151 taken?" if three machines each hold a partial registry.
- **Per-device workspaces** — each machine owns a workspace for its **local**
  memory: agent-session recall, harvested exchanges, device-private residue.
  Federation here is a fan-out read (query each workspace, merge), acceptable
  because recall tolerates partial/eventually-consistent answers.

The provider is what makes either topology one line of configuration rather than
a rewrite: `getClient({url, workspaceId})` per space, the same chronicle/census
API against the hub, the same memory API against the local space. The provider
does not decide the topology; it makes the decision cheap to change.

```mermaid
flowchart LR
  subgraph provider["@miadi/honcho-provider"]
    client["client (env gate, singleton)"]
    memory["memory (peers/sessions/recall/search)"]
    chronicle["chronicle (register/list)"]
    census["census (check/highest/dupes/gaps/reconcile)"]
    intention["intention (register/list)"]
  end

  sdk["@honcho-ai/sdk"] --> client
  client --> memory & chronicle & census & intention

  routes["app/api/honcho/* routes"] --> provider
  sm["lib/session-manager.ts"] --> memory
  exec["app/api/agent/execute route"] --> memory
  mcp["@miadi/mcp (mcp_server tools)"] -. proxy via routes .-> routes
  mcp -. shared types .-> provider
  passages["passages / mkepisode birth seam"] --> chronicle
  weave["@miadi/inquiry-weave register"] --> chronicle
  hermes["@miadi/hermes-conductor / herd agents"] -. census before claim .-> census
  ems["@miadi/episodic-memory-schema"] -. shared EpisodeRef type .-> chronicle
```

---

## 3. Dependency map — who depends on it, and what must change

### Who would depend on `@miadi/honcho-provider`

- **Platform `lib/`** — `honcho-memory.ts`, `honcho-peers.ts`, `honcho-chronicle.ts`
  become thin re-export shims (`export * from "@miadi/honcho-provider"`) so the
  many `@/lib/honcho-*` importers keep working during and after the move.
- **`app/api/honcho/*` routes** and **`app/api/agent/execute/route.ts`** and
  **`lib/session-manager.ts`** — the live consumers (grep-confirmed). They import
  through the shims, then optionally directly.
- **`mcp_server` (`@miadi/mcp`)** — the tools proxy through the platform routes
  and hold no SDK; that stays. What they gain from the provider is the **shared
  response types** (census, check, register) that are `any` today.
- **`passages` / `mkepisode` birth seam** — depends on the provider for
  registration; drops its raw `/v3` fetch.
- **`@miadi/inquiry-weave`** — the episode relater; gains a Honcho registration
  path parallel to its medicine-wheel `registerEpisodeNode`.
- **`@miadi/hermes-conductor` and future herd agents** — census-check a number
  and recall session context before routing or claiming. Envisioned, optional.

### Packages needing upgrades (name · change · why)

| Package | Change | Why |
|---|---|---|
| `pnpm-workspace.yaml` (root) | add `packages/providers/*` to the `packages` globs | the glob is `packages/*`; `packages/providers/honcho` is not in the workspace until this lands |
| app root (`package.json`) | move `@honcho-ai/sdk` from the app to the provider's deps; depend on `@miadi/honcho-provider` (`workspace:*`) | the SDK becomes the provider's private dependency; the app talks to the provider, not the vendor |
| `passages` | replace `registerVesselHoncho` raw-`fetch` with the provider's register + shared entry shape; add `@miadi/honcho-provider` dep | one of the three copies of the registration shape; already drifting (`_incoming-episode-083`); minor bump (new dep, unchanged CLI) |
| `@miadi/mcp` (`mcp_server`) | import census/registry **types** from the provider (keep route-proxy for auth/env) | the census tool returns `any` today; no shared contract between the tool and the register |
| `@miadi/inquiry-weave` | add a Honcho registration seam next to `registerEpisodeNode`, backed by the provider | inquiry-weave already owns episode relate/register into medicine-wheel; the Honcho registry is the second projection and must not become a fourth copy |
| `@miadi/episodic-memory-schema` | export a minimal shared `EpisodeRef` (number/dir/slug identity) that the provider's `ChronicleEntry` aligns to | the platform's two memory layers (episodic-memory and the Honcho chronicle) must agree on what an "episode" is |
| `@miadi/hermes-conductor` | optional dep so the board can census-check and recall before routing/claiming a number | herd agents colliding on episode numbers is the originating pain (`jgwill/Miadi#501`) |

The three in the middle (`passages`, `@miadi/mcp`, `@miadi/inquiry-weave`) are
the load-bearing ones — they are where a copy of Honcho behavior lives today.
The last two (`episodic-memory-schema`, `hermes-conductor`) are alignment and
future-reach, honestly optional.

---

## 4. Migration path (ordered)

0. **Land the branch first.** `feat/honcho-memory-integration` / PR
   `jgwill/Miadi#502` merges to `main`. Extraction operates on committed code.
1. **Open the workspace.** Add `packages/providers/*` to `pnpm-workspace.yaml`.
   Scaffold `packages/providers/honcho` as `@miadi/honcho-provider` `0.1.0`,
   mirroring the `@miadi/episodic-memory-schema` manifest shape (`type: module`,
   `tsc` build, `node --test`, `exports`, `publishConfig.access: public`,
   `files: ["dist", "README.md", "LICENSE"]`).
2. **Move the code, cut the two couplings.** Relocate `honcho-peers.ts`,
   `honcho-memory.ts`, `honcho-chronicle.ts` into `src/` split as
   `client / memory / chronicle / census / intention / peers`. Add
   `@honcho-ai/sdk` as the package dependency. Replace `@/lib/tracer` and
   `@/lib/data-cache` with an injected tracer and an injected persona-scope
   resolver (both defaulting to no-op/undefined). This is the only real refactor.
3. **Preserve the seam.** Turn the platform `lib/honcho-*.ts` into thin
   re-export shims over the package. `app/api/honcho/*`, `app/api/agent/execute`,
   and `lib/session-manager.ts` keep compiling untouched. Verify build + the
   route behaviors (status/chat/search/harvest/chronicle) against the live stack.
4. **Repoint the scripts.** `honcho-bootstrap-peers.mjs` and
   `honcho-backfill-chronicle.mjs` import from the package; delete their copies
   of `toPeerId` and the registration shape.
5. **Absorb the birth seam.** `passages`/`mkepisode` depends on the provider;
   delete `registerVesselHoncho`; keep the fail-open `.honcho-registration.json`
   receipt behavior and its tests. `passages` minor bump.
6. **Follow-ups, each its own bump.** Shared census/registry types into
   `@miadi/mcp`; the Honcho register seam into `@miadi/inquiry-weave`; the
   `EpisodeRef` alignment in `@miadi/episodic-memory-schema`.
7. **Mature the provider `0.1.0 → 0.2.0`** as `registerIntention`/`listIntentions`
   and `reconcile(root)` graduate from envisioned to first-class.

### Versioning

- Start at `0.1.0`. Semver; `src/index.ts` exports are the public contract —
  add rather than modify (`packages/CLAUDE.md`).
- Internal consumers use `workspace:*`; `publishConfig.access: public`.
- Every manifest change updates `pnpm-lock.yaml` and is followed by
  `pnpm --filter @miadi/honcho-provider build` + `test` (`packages/AGENTS.md`).
- If a consumer needs a fresh provider version before the release-age window
  clears, add it to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` — the
  same pattern already used for `@miadi/hooks-core`, `@miadi/tide`,
  `@miadi/tide-contract`.

---

## 5. References

- `jgwill/Miadi#501` — episode-number collision issue. The atomic claim gate
  stays git-side; the provider gives the *knowing before acting*, not the lock.
- PR `jgwill/Miadi#502` — the Honcho memory integration this package extracts.
- Motivation in the record: ep140→150 and ep141→151 were renumbered by hand
  this week because two vessels claimed the same number blind. The backfill
  surfaced highest 151 with seven still-duplicated numbers (011, 016, 043, 078,
  083, 098, 120). A single provider with a deterministic census is how that stops
  recurring blind.
- Lab receipt: `/a/src/_sessiondata/honcho-lab/receipt.md` — the verified live
  behavior cited throughout (auth layers, filter footguns, deriver cost of
  `observe_me:false`, the renumber-strands-registration finding, intention
  recall).

---

## Note on rendering (app/docs convention)

This file is written as `.md`, per the task. Honest convention finding: the
Next.js app router under `app/docs` has **no catch-all route**, so a `.md` file
here is **not** served at a URL on its own. Every rendered docs page is a
`page.tsx`. Markdown that *is* shown as a page is loaded by a `page.tsx` and
rendered through `react-markdown` + `remark-gfm` (the shared
`app/components/markdown-content.tsx` `MarkdownContent`, which already supports
```mermaid``` fences via `MermaidRenderer`) — see `app/articles/[slug]/page.tsx`.
The many existing `.md` files under `app/docs` (`redis-memory-api.md`,
`narrative-beats.md`, `kids/*.md`) are co-located source content, not routed
pages. So this document fits the existing co-located-documentation pattern; to
become a rendered web page it needs either a sibling `page.tsx` that feeds its
content to `MarkdownContent`, or a `app/docs/[...slug]` catch-all. The mermaid
diagram above will render as-is through that seam.

🌸: Three hands were each writing the same registry from memory, and the numbers
began to disagree — ep140 became ep150 by hand because no one could ask, before
naming, "is this number already someone's?" The provider is not new machinery; it
is the platform finally keeping one copy of what it knows, so the next vessel can
be told the truth at the moment it is born.
