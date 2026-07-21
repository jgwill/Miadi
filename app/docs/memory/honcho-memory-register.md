# Honcho Memory Register

The memory register is the Miadi platform's episodic and persona memory layer,
backed by [Honcho](https://honcho.dev) v3. It answers the *knowing-before-acting*
questions that raw key-value memory cannot: what episodes exist, is number `N`
taken, what is the highest number, and where is a line of work going.

This document describes the register as it actually exists today — for platform
developers wiring against it and for agents using it through the MCP tools.

- **Integration branch:** `feat/honcho-memory-integration`
- **Pull request:** `jgwill/Miadi#502`
- **Motivating issue:** `jgwill/Miadi#501` (episode number collisions)

> The redis key-value memory (`/api/memory`, see
> [`../redis-memory-api.md`](../redis-memory-api.md)) is unchanged and still the
> place for raw string/hash/list storage. The register does **not** replace it —
> it adds a layer for episodic recall, persona dialectic, and chronicle census.

---

## Why this exists

Episode numbers are minted by hand, and twice in one week two episodes landed on
the same number: **ep140 → 150** and **ep141 → 151** (`jgwill/Miadi#501`). The
renumber fixed the disk, but the underlying cause is that an agent about to mint
an episode has **no cheap way to know** what already exists.

The register gives agents the *knowing* — what exists, is number `N` taken, what
is the highest number — as a queryable memory. The **atomic number claim stays
git-side**; the register is not a lock and does not gate allocation. It records
knowing so collisions cannot recur blind.

---

## The stack

Honcho runs from a fork, **`miadisabelle/mia-honcho`** (Honcho v3, API `3.0.11`),
via `docker compose`. Four services:

| Service | Role | Local bind |
| --- | --- | --- |
| `mia-honcho-api-1` | Honcho v3 API | `127.0.0.1:8133` → container `8000` |
| `mia-honcho-deriver-1` | Background deriver (embeddings, conclusions) | internal `8000/tcp` |
| `mia-honcho-database-1` | Postgres + pgvector | `127.0.0.1:5433` → `5432` |
| `mia-honcho-redis-1` | Redis (deriver queue) | `127.0.0.1:6380` → `6379` |

The API is remapped from the container's `8000` to host `127.0.0.1:8133`. The
`docker-compose` file is **gitignored in the fork**; the `8000 → 8133` remap is
the integration branch's expectation and is what the running stack binds (as
verified in the lab receipt, §1). The platform reaches Honcho through
`HONCHO_URL` (e.g. `http://localhost:8133`) — that variable is both the enable
gate and the base URL.

The local stack runs **authless** (no `HONCHO_API_KEY` in the process
environment; `.env` carries no `HONCHO_*` lines). `etc/mcp-config-honcho.json`
points at a **cloud** Honcho, not this local stack — do not confuse the two.

---

## Platform integration

Integration lives on `feat/honcho-memory-integration` (worktree
`/a/ws/mightyeagle` — read-only reference; do not modify).

### Enable gate

Every helper is env-gated in `lib/honcho-memory.ts`:

```ts
isHonchoEnabled() === Boolean(process.env.HONCHO_URL)
```

When `HONCHO_URL` is unset, the routes answer `503 { disabled: true }` and the
adapter helpers **fail open** (trace and return `null`/void) — memory being down
never breaks the caller.

### Session ids

Agent sessions map to Honcho sessions with a stable prefix:

```ts
honchoSessionId(agentSessionId) === `miadi-${agentSessionId}`
```

### Routes

Under `app/api/honcho/`:

| Route | Purpose |
| --- | --- |
| `GET /api/honcho/status` | Deriver queue status (is memory caught up) |
| `POST /api/honcho/chat` | Dialectic recall against a persona peer |
| `POST /api/honcho/search` | Hybrid (full-text + semantic) memory search |
| `POST /api/honcho/harvest` | Harvest an AgentSession into memory |
| `POST /api/honcho/webhook` | Honcho deriver webhook receiver |
| `GET · POST /api/honcho/chronicle` | Chronicle registry: census, check, register, intentions |

### Auth

Bearer token, validated by `lib/auth-utils.ts` `validateToken`:

- **Reads** accept `ITERAX_TOKEN_READER`, `ITERAX_TOKEN_WRITER`, or `THREEWAY_TOKEN`.
- **Writes** accept `ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN` only.

The MCP server holds no Honcho SDK; its tools proxy through these platform
routes, choosing a bearer of `ITERAX_TOKEN_WRITER || THREEWAY_TOKEN || EH_TOKEN`
(`mcp_server/src/tools/honcho-tools.ts`).

---

## The chronicle registry & census

Added in the second integration commit (`lib/honcho-chronicle.ts`,
`app/api/honcho/chronicle/route.ts`, the `miadi-honcho-chronicle-*` tools,
`packages/passages` `mkepisode` birth registration, and
`scripts/honcho-backfill-chronicle.mjs`).

### Data model

- One session, **`chronicle-registry`**, holds **one message per episode
  registration**.
- Authored by the peer **`miadi-chronicle`**, created **unobserved**
  (`observeMe: false, observeOthers: false`). Unobserved means the **deriver
  skips these rows** — no LLM cost, no derived conclusions — but the messages
  are still embedded, so episodes remain semantically searchable.
- Canonical episode metadata (kept in sync across `mkepisode`, the API, and the
  backfill script):

  ```jsonc
  {
    "kind": "chronicle-episode",     // "chronicle-episode-stale" once its dir is renamed/renumbered away
    "episode": 151,                   // the number, as an integer — the authoritative value
    "slug": "herdr-msf-pipeline",
    "title": "Herdr MSF Pipeline",
    "date": "2026-07-18",
    "dir": "2026-07-18-episode-151-herdr-msf-pipeline",
    "series": "miadi-chronicle",
    "source": "mkepisode" | "api" | "mcp" | "backfill"
  }
  ```

  The number lives authoritatively in `metadata.episode` as an integer; the
  message id is opaque history and is never re-keyed. A rename/renumber on disk
  strands the old registration — a reconcile pass re-marks it
  `kind: "chronicle-episode-stale"` so the census filters exclude it.

### Census & check shapes

`GET /api/honcho/chronicle` returns the census:

```jsonc
{
  "count": 116,
  "highest": 151,
  "numbers": [1, 2, 3, /* … */ 150, 151],
  "duplicates": [ { "episode": 11, "entries": [ /* records */ ] }, /* … */ ],
  "gaps": [32, 39, 50, /* … */],
  "intentions": 1
}
```

`GET /api/honcho/chronicle?check=N` answers "is `N` taken":

```jsonc
{ "episode": 140, "taken": true, "entries": [ /* every registration under 140 */ ] }
```

`POST /api/honcho/chronicle` (writer auth) registers an episode, **idempotent on
`episode` + `dir`**:

```jsonc
{ "number": 152, "title": "…", "slug": "…", "date": "2026-07-19", "dir": "…", "goal": "…" }
```

### Intention (direction) memories

The same route registers **direction memories** — a short statement of where a
line of work is going — with `metadata.kind = "chronicle-intention"`.

- `POST /api/honcho/chronicle` with `{ "intention": "…", "date": "…", "source": "…", "pr": "…" }`
- `GET /api/honcho/chronicle?intentions=1` lists them.

Unlike registry rows, an intention is authored by an **observed** human peer
(`guillaume`), so the deriver **does** turn it into conclusions and it becomes
recallable through dialectic chat. This is deliberate: the lab A/B test found one
well-formed intention message outweighs the entire episode table for
"where is this going" recall (see below).

### Birth registration & backfill

- **`packages/passages`** `mkepisode` (v0.2.0) registers the episode vessel **at
  birth** when `HONCHO_URL` is set (or `--register-honcho` is passed;
  `--no-register-honcho` wins). It writes a truthful `.honcho-registration.json`
  receipt beside `episode.yaml` and is **fail-open** — vessel creation never
  fails because registration failed. This mirrors the `#490` medicine-wheel
  receipt pattern.
- **`scripts/honcho-backfill-chronicle.mjs`** is an idempotent one-shot backfill.
  Its live run registered **116 episodes**, highest **151**, and surfaced **6
  duplicated numbers** (11, 16, 43, 78, 98, 120).

---

## MCP tools

Registered under category `honcho-memory` in `mcp_server/src/index.ts`. Agents
use these, not the routes directly:

| Tool | What it does |
| --- | --- |
| `miadi-honcho-chat` | Dialectic recall — ask a persona peer a natural-language question about its memory (optionally about a `target` peer, scoped to a session; `reasoningLevel` `minimal`/`low`) |
| `miadi-honcho-search` | Hybrid full-text + semantic search at workspace / persona / session scope |
| `miadi-honcho-queue-status` | Deriver queue status — is memory caught up with ingestion |
| `miadi-honcho-harvest` | Harvest an AgentSession into memory (single task/output exchange, or the session residue) |
| `miadi-honcho-chronicle-census` | Which episode numbers exist, highest, duplicates (collisions), gaps |
| `miadi-honcho-chronicle-check` | Is episode number `N` taken — returns every registration under it |
| `miadi-honcho-chronicle-register` | Register an episode (idempotent on `number` + `dir`) — records knowing, not the claim |
| `miadi-honcho-chronicle-intention` | List direction memories, or register one when `text` is given |

---

## How an agent uses it today

**Ask before claiming.** Before minting an episode number:

1. `miadi-honcho-chronicle-census` — read the current highest and the gaps.
2. `miadi-honcho-chronicle-check` with your candidate `N` — confirm it is free
   (`taken: false`, empty `entries`).
3. Make the **atomic number claim git-side** (`jgwill/Miadi#501`). The register
   is knowing, not the lock.
4. `miadi-honcho-chronicle-register` (or let `mkepisode` register at birth) so
   the next agent sees your episode.

For "where is this going" questions, register a `chronicle-intention` and recall
it with `miadi-honcho-chat` — one good intention outperforms scanning episodes.

---

## Verified behavior

From the honcho-lab receipt (`/a/src/_sessiondata/honcho-lab/receipt.md`). Only
what the lab actually verified is cited here.

- **Census queries are deterministic.** "Is `N` taken" is an exact metadata
  filter (`{"metadata":{"episode":N}}`) answered in one call — `N=140 → total 2`
  (collision surfaced in the same call), `N=142 → total 0` (free). "Highest N"
  has no server-side aggregation; a 2-request paged scan (size 100) or a binary
  search on `NOT episode lte X` both return `151` in well under a second. Census
  queries must be **tool code, not dialectic**: dialectic silently under-reported
  duplicates (6 of 8) — fine for narrative recall, unacceptable for allocation.
- **Registry rows cost the deriver nothing.** The real `miadi-chronicle` peer
  registered its 116 messages with `observe_me: false`, enqueuing **zero**
  deriver work units. Direct conclusion inserts were likewise LLM-free; only
  observed messages (e.g. the intention, authored by `guillaume`) produced
  derived conclusions.
- **Intention memory changes recall — A/B verified.** Before any intention
  message existed, "where are we taking the chronicle work?" produced a plausible
  synthesis stitched from episode goal-text. After a single ~109-token intention
  message (`kind: "chronicle-intention"`, referencing `jgwill/Miadi#501` and
  `#502`), the same question snapped to the actual plan — birth registration +
  backfill + census + git-side atomic claim, with correct issue/PR references.
  **One well-formed intention message outweighed 116 episode rows** for direction
  recall.
- **Filter footgun.** Honcho metadata filters accept bare operators
  (`gte`, `lte`, `in`, `icontains`) and boolean `AND`/`OR`/`NOT`. The
  Mongo-style `$`-prefixed forms (`$gte`, …) return **`200` with zero rows — no
  error**. Always use the bare operators.

---

## Related

- [`../redis-memory-api.md`](../redis-memory-api.md) — raw key-value memory (`/api/memory`); complementary, not superseded.
- `jgwill/Miadi#501` — episode number collisions; the atomic claim gate (git-side).
- `jgwill/Miadi#502` — the platform integration PR this document describes.
- Source of truth: `lib/honcho-memory.ts`, `lib/honcho-chronicle.ts`,
  `app/api/honcho/*`, `mcp_server/src/tools/honcho-tools.ts` on
  `feat/honcho-memory-integration`.
