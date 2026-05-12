# Milestone-Aware PDE Orchestration

**Canonical reference for the Milestone-Chain feature (PDE session 534a894e, items A–P)**
Related: [jgwill/Miadi#239](https://github.com/jgwill/Miadi/issues/239) · [jgwill/Miadi#241](https://github.com/jgwill/Miadi/issues/241) · [jgwill/Miadi#242](https://github.com/jgwill/Miadi/issues/242)

---

## Overview

The **Milestone-Aware PDE Orchestration** system transforms GitHub milestone lifecycle events into structured AI orchestration chains. Each GitHub milestone becomes the root of a PDE (Prompt Decomposition Engine) tree: when a milestone is created, a root PDE chain is initialized; as issues are added to that milestone, they become child PDEs under the same root, forming a fully traceable decomposition hierarchy.

The system is **event-driven** — GitHub webhooks fire into `.github-hooks/` scripts which update both a Redis hot-path chain record and a durable Neon (Postgres) shadow. The chain record carries lifecycle status, child counts, and the `miaco` UUID required to steer autonomous decomposition sessions. Every mutation is idempotent; double-fires and race conditions are guarded by SETNX semantics and set-based child tracking.

`miaco` (the AI orchestration CLI) is integrated at two points: new issue milestoning fires `miaco decompose run --uuid <uuid>` with a caller-supplied UUID for deterministic PDE trees; error recovery and milestone-close ceremonies fire `miaco steer --pde <uuid> --yolo -p "..."` to drive non-interactive follow-up prompts into existing sessions. The `stc` hook routes STC observations to the correct milestone subchart — never the global chart — ensuring telemetry stays scoped to the originating milestone context.

---

## Architecture

```
GitHub Event
     │
     ▼
POST /api/workflow/webhook
     │
     ├─── event: milestone.*  ──────────────────────────────────┐
     │                                                           │
     ├─── event: issues.milestoned / issues.demilestoned         │
     │         │                                                 │
     │         ▼                                                 ▼
     │  .github-hooks/                                 .github-hooks/
     │  milestone_issue_handler                        milestone
     │         │                                          │
     │    [attach-child]                          [get-or-create chain]
     │    [detach-child]                          [update-status]
     │    [miaco decompose run]                   [milestone-close ceremony]
     │         │                                          │
     └──────── │ ──────────────────────────────────────── ┘
               │
               ▼
    POST /api/pde/milestone-chain
               │
         ┌─────┴─────┐
         │           │
         ▼           ▼
      Redis       Neon (Postgres)
  pde:milestone:   durable shadow
  {owner}/{repo}:N  mirrors every
  (hot path)        mutation
         │
         ▼
  .github-hooks/stc
  (routes observations to
   milestone-{N}-{owner}-{repo}
   subchart, not global)
```

### miaco Integration Points

```
issues.milestoned
   └─► miaco decompose run --uuid <child-uuid>   ← deterministic PDE tree
          └─► capture UUID → POST reset-root      ← real UUID into chain

milestone.closed
   └─► miaco steer --pde <root-uuid> --yolo      ← close ceremony / summary export
          -p "Milestone closed. Export summary..."

error recovery (AA)
   └─► miaco steer --pde <child-uuid> --yolo      ← retry on bad JSON emission
          -p "Retry decomposition for issue #N..."
```

---

## Event Matrix

| GitHub Event | `action` | Hook Invoked | Chain Action | Effect |
|---|---|---|---|---|
| `milestone` | `created` | `milestone` | `get-or-create` | Initializes chain record; status → `initialized` |
| `milestone` | `edited` | `milestone` | `update-status` (metadata) | Updates milestone title/description in chain |
| `milestone` | `closed` | `milestone` | `update-status` → `completed` | Sets `closedAt`; fires miaco steer for close ceremony |
| `milestone` | `deleted` | `milestone` | `update-status` → `archived` | Marks chain archived |
| `issues` | `milestoned` | `milestone_issue_handler` | `attach-child` | Creates child PDE UUID; fires `miaco decompose run` |
| `issues` | `demilestoned` | `milestone_issue_handler` | `detach-child` | Removes child from set; decrements `childCount` |
| `issues` | `opened` + `milestoned` (same event) | `milestone_issue_handler` | dedup guard (item C) | Processes once; skips duplicate `opened` observation |
| STC mention in issue | `issue_comment` | `stc` | routes to subchart | Writes to `milestone-{N}-{owner}-{repo}` chart, not global |

---

## API Reference

### Base URL

```
POST /api/pde/milestone-chain
GET  /api/pde/milestone-chain?repo=owner/repo&milestone=N
```

Authentication: same as platform (`MCP_AUTH_TOKEN` / `EH_TOKEN` header where required by middleware).

---

### POST Actions

#### `get-or-create`

Idempotent chain initialization. SETNX-guarded — safe to call on every `milestone.created` event.

**Request**

```typescript
{
  action: "get-or-create",
  repo: string,           // "owner/repo"
  milestone: number,      // GitHub milestone number
  milestoneTitle?: string,
  ghMilestoneCreatedAt?: string  // ISO timestamp from webhook
}
```

**Response**

```typescript
{
  ok: true,
  created: boolean,       // true if newly initialized, false if existed
  chain: ChainRecord
}
```

**Example**

```bash
curl -X POST /api/pde/milestone-chain \
  -H "Content-Type: application/json" \
  -d '{
    "action": "get-or-create",
    "repo": "jgwill/Miadi",
    "milestone": 5,
    "milestoneTitle": "v0.4 Milestone Chain",
    "ghMilestoneCreatedAt": "2025-01-15T10:00:00Z"
  }'
```

---

#### `update-status`

Advances the chain lifecycle. Valid transitions: `initialized → ready → active → completed → archived`.

**Request**

```typescript
{
  action: "update-status",
  repo: string,
  milestone: number,
  status: "initialized" | "ready" | "active" | "completed" | "archived",
  closedAt?: string   // required when status === "completed"
}
```

**Example**

```bash
curl -X POST /api/pde/milestone-chain \
  -H "Content-Type: application/json" \
  -d '{
    "action": "update-status",
    "repo": "jgwill/Miadi",
    "milestone": 5,
    "status": "completed",
    "closedAt": "2025-02-01T18:30:00Z"
  }'
```

---

#### `attach-child`

Links an issue PDE UUID as a child of the milestone root. Validates against double-fire (item H).

**Request**

```typescript
{
  action: "attach-child",
  repo: string,
  milestone: number,
  childUUID: string,   // UUID assigned to this issue's PDE
  issueNumber: number
}
```

**Response**

```typescript
{
  ok: true,
  attached: boolean,   // false if already present (idempotent)
  childCount: number
}
```

---

#### `detach-child`

Removes an issue from the chain on `demilestoned`. Decrements `childCount`.

**Request**

```typescript
{
  action: "detach-child",
  repo: string,
  milestone: number,
  childUUID: string,
  issueNumber: number
}
```

---

#### `list-children`

Returns all child PDE UUIDs and their associated issue numbers.

**Request**

```typescript
{
  action: "list-children",
  repo: string,
  milestone: number
}
```

**Response**

```typescript
{
  ok: true,
  children: Array<{ uuid: string, issueNumber: number, attachedAt: string }>
}
```

---

#### `reset-root`

Replaces the synthetic root UUID (assigned at `get-or-create`) with the real `miaco` UUID captured after decomposition completes (item N).

**Request**

```typescript
{
  action: "reset-root",
  repo: string,
  milestone: number,
  realUUID: string    // UUID returned by miaco decompose run
}
```

---

#### `reconcile-count`

Recomputes `childCount` from actual ZCARD of the children set. Corrects any drift caused by missed events (item F).

**Request**

```typescript
{
  action: "reconcile-count",
  repo: string,
  milestone: number
}
```

**Response**

```typescript
{
  ok: true,
  previous: number,
  reconciled: number
}
```

---

#### `resolve-child`

Replaces a synthetic child PDE UUID with the real one returned by `miaco decompose run`.

**Request**

```typescript
{
  action: "resolve-child",
  repo: string,
  milestone: number,
  syntheticUUID: string,
  realUUID: string,
  issueNumber: number
}
```

---

#### `backfill-gh-created-at`

Stamps `ghMilestoneCreatedAt` on pre-existing chains that were created before the field was introduced (item M).

**Request**

```typescript
{
  action: "backfill-gh-created-at",
  repo: string,
  milestone: number,
  ghMilestoneCreatedAt: string   // ISO timestamp
}
```

---

#### `retry-child-decomposition`

Re-fires `miaco steer` when a child PDE's JSON emission failed (item AA). Requires miaco ≥ 0.7.1.

**Request**

```typescript
{
  action: "retry-child-decomposition",
  repo: string,
  milestone: number,
  childUUID: string,
  issueNumber: number,
  prompt?: string    // optional override; defaults to standard retry prompt
}
```

---

### GET

```bash
GET /api/pde/milestone-chain?repo=owner/repo&milestone=N
```

Returns the full chain record including `continuationPointer` — the `miaco continue` command surfaced for bootstrapping (item E).

**Response shape**

```typescript
{
  ok: true,
  chain: {
    rootUUID: string,
    repo: string,
    milestone: number,
    milestoneTitle: string,
    status: "initialized" | "ready" | "active" | "completed" | "archived",
    childCount: number,
    createdAt: string,
    ghMilestoneCreatedAt: string,
    closedAt?: string,
    continuationPointer: string,   // "miaco continue --uuid <rootUUID>"
    children: Array<{ uuid: string, issueNumber: number }>
  }
}
```

---

## GitHub Hooks Reference

### `.github-hooks/milestone`

**Purpose**: Handles all `milestone.*` lifecycle events.

| Event action | Behaviour |
|---|---|
| `created` | Calls `POST get-or-create`; initializes chain with `ghMilestoneCreatedAt` locked to webhook timestamp (item I) |
| `edited` | Updates milestone metadata in chain record |
| `closed` | Calls `POST update-status` → `completed`; stamps `closedAt`; fires `miaco steer` for close ceremony + summary export (item P) |
| `deleted` | Calls `POST update-status` → `archived` |

**Environment variables read**:

| Variable | Purpose |
|---|---|
| `WEBHOOK_EVENT_TYPE` | Must be `milestone` |
| `GITHUB_REPOSITORY` | Provides `owner/repo` |
| `MIADI_MIACO_BIN` | Override miaco binary path (see bin discovery) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Redis access |

**Writes to**:
- Redis: `pde:milestone:{owner}/{repo}:{N}`
- Neon: `milestone_chains` table (shadow)

---

### `.github-hooks/milestone_issue_handler`

**Purpose**: Handles `issues.milestoned` and `issues.demilestoned` events; the core child-PDE attachment engine.

**On `milestoned`**:
1. Generates or reuses a `childUUID` for the issue
2. Calls `POST attach-child` (idempotent — item H)
3. Fires `miaco decompose run --uuid <childUUID>` with issue context
4. Captures returned UUID and calls `POST reset-root` or `resolve-child` (item N)
5. Posts continuation pointer to the bootstrap issue comment (item E)
6. Deduplicates against `opened+milestoned` same-event double fire (item C)

**On `demilestoned`**:
1. Looks up `childUUID` for the issue from chain record
2. Calls `POST detach-child` (item K, item B)
3. Decrements `childCount`; verifies count matches ZCARD (item F)

**Re-attach idempotency (item L)**: If an issue is demilestoned then re-milestoned, `attach-child` treats it as a fresh attach — produces exactly one child entry.

**Environment variables read**:

| Variable | Purpose |
|---|---|
| `WEBHOOK_EVENT_TYPE` | Must be `issues` |
| `GITHUB_REPOSITORY` | `owner/repo` |
| `ISSUE_NUMBER` | GitHub issue number |
| `MILESTONE_NUMBER` | Milestone the issue belongs to |
| `MIADI_MIACO_BIN` | Optional miaco path override |
| `MIADI_API_BASE` | Base URL for internal API calls (default: `http://localhost:3335`) |

---

### `.github-hooks/stc`

**Purpose**: Routes STC (Story Trace Capture) mentions in issues/comments to the correct milestone subchart.

**Key behaviour (item O)**:
- Reads `milestoneNumber` from the issue context
- Writes to subchart named `milestone-{N}-{owner}-{repo}` — never to the global chart
- Deduplicates observations so the same event doesn't produce double STC entries
- Keeps subchart entities clean across the full lifecycle (open → closed → archived)

**Subchart naming convention**:

```
milestone-{milestoneNumber}-{owner}-{repo}
# example: milestone-5-jgwill-Miadi
```

---

## miaco Integration

### Commands Used

#### `miaco decompose run --uuid`

Fires a new PDE decomposition session with a caller-supplied UUID (requires miaco ≥ 0.7.3).

```bash
miaco decompose run --uuid <uuid> \
  -p "Decompose issue #${ISSUE_NUMBER}: ${ISSUE_TITLE}\n\n${ISSUE_BODY}"
```

The `--uuid` flag is critical for deterministic PDE trees — the same issue always maps to the same UUID, making operations idempotent.

#### `miaco steer --pde --yolo`

Drives a non-interactive prompt into an existing PDE session (requires miaco ≥ 0.7.2).

```bash
miaco steer --pde <uuid> --yolo \
  -p "Milestone closed. Generate summary and export to chronicle."
```

The `--yolo` flag suppresses interactive confirmation prompts. Used for:
- Milestone-close ceremony (item P)
- Error recovery / JSON retry (item AA)
- Follow-up steering after decomposition completes

### Bin Discovery Order

The hooks resolve the `miaco` binary using this fallback chain (item HF1):

```bash
# 1. Explicit override
if [ -n "$MIADI_MIACO_BIN" ]; then
  MIACO="$MIADI_MIACO_BIN"

# 2. System PATH
elif command -v miaco &>/dev/null; then
  MIACO="$(which miaco)"

# 3. nvm-managed Node paths (nvm-aware fallback)
elif [ -f "$NVM_DIR/nvm.sh" ]; then
  # sources nvm and retries which miaco

# 4. Legacy hardcoded path
else
  MIACO="/src/mia-code/miaco/bin/miaco"
fi
```

Set `MIADI_MIACO_BIN` in the environment to pin a specific binary across all hooks.

---

## Storage Layer

### Redis (Hot Path)

**Key format**:

```
pde:milestone:{owner}/{repo}:{milestoneNumber}
```

**Example**:

```
pde:milestone:jgwill/Miadi:5
```

**Value**: JSON-serialized `ChainRecord`

```typescript
interface ChainRecord {
  rootUUID: string;
  repo: string;
  milestone: number;
  milestoneTitle: string;
  status: "initialized" | "ready" | "active" | "completed" | "archived";
  childCount: number;               // kept in sync with ZCARD of children set
  createdAt: string;                // locked to first get-or-create call (item I)
  ghMilestoneCreatedAt: string;     // locked to GitHub webhook timestamp (item I/M)
  closedAt?: string;                // set together with status=completed (item J)
  continuationPointer: string;      // "miaco continue --uuid <rootUUID>"
}
```

**Children set key**:

```
pde:milestone:{owner}/{repo}:{N}:children
```

Stored as a Redis sorted set (ZADD); score = Unix timestamp of attachment.
`childCount` in the root record always equals `ZCARD` of this set (enforced by `reconcile-count`).

**TTL**: Redis records are treated as a hot cache. Chains with `archived` status may expire; Neon holds the durable copy.

---

### Neon (Postgres — Durable Shadow)

Every mutation to the Redis chain record is mirrored to Neon. This ensures chain lineage survives Redis TTL expiry and provides a queryable historical record.

**Table**: `milestone_chains`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key = `rootUUID` |
| `repo` | `text` | `owner/repo` |
| `milestone` | `integer` | GitHub milestone number |
| `milestone_title` | `text` | |
| `status` | `text` | Lifecycle status |
| `child_count` | `integer` | |
| `created_at` | `timestamptz` | |
| `gh_milestone_created_at` | `timestamptz` | Locked to webhook timestamp |
| `closed_at` | `timestamptz` | |
| `raw` | `jsonb` | Full ChainRecord snapshot |
| `updated_at` | `timestamptz` | Last mutation timestamp |

**Children table**: `milestone_chain_children`

| Column | Type |
|---|---|
| `chain_id` | `uuid` (FK → milestone_chains.id) |
| `child_uuid` | `uuid` |
| `issue_number` | `integer` |
| `attached_at` | `timestamptz` |
| `detached_at` | `timestamptz` (null if still attached) |

---

## Shipped Items A–P

All 16 items were delivered in PDE session `534a894e` across issues [#239](https://github.com/jgwill/Miadi/issues/239) and [#241](https://github.com/jgwill/Miadi/issues/241).

| Item | Description | Commit SHA |
|---|---|---|
| **A** | Miaco trigger placement — fires `miaco decompose run` only when chain has no real root UUID yet | `7499a74` |
| **B** | Detach on demilestone — `issues.demilestoned` correctly decrements `childCount` (fixed via K) | `f637023`, `c1551fa` |
| **C** | Observation dedup — `stc` handler deduplicates `opened+milestoned` double observations | `06247d3` |
| **D** | Lifecycle status transitions — `milestone.closed` advances chain `status` → `completed` (fixed via J) | `b702c32`, `47d3a41` |
| **E** | Continuation pointer — `miaco continue` command surfaced on GET response and bootstrap issue comment | `3257327` |
| **F** | Count/set reconciliation — `childCount` always equals `ZCARD` of children set | `c06038b` |
| **G** | Issue-ID threaded through miaco decomposition context | `0964dc3` |
| **H** | Attach-child validation — no ghost children on double-fire; idempotent ZADD guard | `8ca852a` |
| **I** | Chain `createdAt` integrity — timestamp locked to milestone webhook, not first API call | `4e0754a` |
| **J** | Lifecycle status + stamp coherence — `closedAt` and `status` advance atomically together | `47d3a41` |
| **K** | Detach-child wiring — complete end-to-end `demilestoned` → `detach-child` flow | `c1551fa` |
| **L** | Re-attach idempotency — milestoned after demilestoned creates exactly one child entry | `e058d58` |
| **M** | `ghMilestoneCreatedAt` backfill — stamps field on pre-existing chains via `backfill-gh-created-at` action | `a76bd2a` |
| **N** | Capture miaco UUID → `reset-root` — real UUID returned by `miaco decompose run` flows into chain record | `9bc7d5c` |
| **O** | Subchart entity hygiene — chart entities remain clean across full milestone lifecycle | `c890c3b` |
| **P** | Milestone-close ceremony → summary export — `miaco steer` fires on `milestone.closed` for narrative close | `8c12291` |
| **HF1** | Miaco bin discovery — nvm-aware fallback chain for resolving miaco binary in hook environments | `5d98b5f` |

---

## Platform Needs Q–Y (Roadmap)

Next-session catalog. Items are ordered by dependency depth and estimated impact.

| Item | Title | Description | Priority | Unblocked By |
|---|---|---|---|---|
| **AA** | Invalid-JSON recovery | `miaco steer` retry on bad JSON emission from decomposition; `retry-child-decomposition` action already wired; requires miaco ≥ 0.7.1 | 🔴 High | miaco 0.7.1 (already available) |
| **U** | Recursion guard (Keeper of the Web) | Dedup per event fingerprint with 60s TTL; prevents cascade re-processing on webhook retries | 🔴 High | — |
| **T** | PDE Web UI APIs | `GET /api/pde/list`, `GET /api/pde/{uuid}`, full `/pde` dashboard for chain visualization | 🟠 Medium-High | — |
| **F-ext** | Count reconciliation on schedule | Cron job calling `reconcile-count` across all active chains; catches any drift from missed events | 🟠 Medium | — |
| **Q** | Milestone subchart schema versioning | Header line + CI drift check on subchart format; prevents schema desync across hook updates | 🟠 Medium | — |
| **R** | STC mention routing for milestone context | Bot mentions gain `milestoneNumber` context; STC entries enriched with milestone linkage | 🟠 Medium | — |
| **S** | Three-universe perspectives on milestone-close | Engineer / Ceremony / Story Engine views of the close ceremony narrative export (item P extension) | 🟡 Medium | P (shipped) |
| **V** | QMD semantic queryability on chain events | Episodic memory records for chain lifecycle events; enables `qmd` queries over milestone history | 🟡 Medium | — |
| **X** | Postgres as primary store | Flip Redis to hot-cache only; Neon becomes source of truth; Redis populated from Postgres on miss | 🟡 Medium | Neon shadow (shipped) |
| **W** | Hook migration matrix | Audit all handlers for OpenClaw portability; document env-var surface area per hook | 🟢 Low-Medium | — |
| **Y** | Langfuse tracing | Structured trace events per chain lifecycle event; spans for miaco calls, Redis writes, Neon writes | 🟢 Low-Medium | — |

---

## Related Issues

| Issue | Title | Role |
|---|---|---|
| [jgwill/Miadi#239](https://github.com/jgwill/Miadi/issues/239) | Milestone-Aware PDE Orchestration feature delivery | Feature branch delivery; all A–P commits land here |
| [jgwill/Miadi#241](https://github.com/jgwill/Miadi/issues/241) | Milestone chain gap report + Test-Pass B oracle | Authoritative gap analysis; defines acceptance criteria for A–P |
| [jgwill/Miadi#242](https://github.com/jgwill/Miadi/issues/242) | Session documentation and learning retrospective | Post-delivery retrospective; narrative and operational learnings |

---

*Generated for PDE session `534a894e` · NORTH direction implementation agent · Session `1b148775`*
