# Deep-Search Findings — Session 1b148775
> SOUTH research agent output — read-only source analysis for NORTH implementation agents.

---

## Interactive Page Patterns

### Best Template: `app/docs/narrative-performance/page.tsx`
This is the richest, most complete docs page. It is a `"use client"` page using `Card`/`CardContent`/`CardHeader`/`CardTitle` from shadcn/ui, `Button`, and `Link` from next/link.

#### Imports used:
```tsx
"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
```

#### Tailwind class patterns:
- **Outer wrapper:** `container mx-auto py-8 px-4`
- **Inner max-width:** `max-w-5xl mx-auto`
- **Hero header:** `bg-gradient-to-r from-purple-600 to-indigo-600 p-8 rounded-xl`
- **Hero title:** `text-3xl md:text-4xl font-bold text-white mb-4`
- **Hero subtitle:** `text-xl text-purple-100 max-w-3xl`
- **Section spacing:** `mb-12`
- **Card titles:** `text-2xl`
- **Color-coded info cards (grid):** `bg-blue-50 p-4 rounded-lg border border-blue-100`, `bg-pink-50 ...`, `bg-amber-50 ...`
- **Inline code blocks:** `bg-gray-50 p-3 rounded-md text-sm` with `<code>` inside
- **Pre/code blocks (usage page):** `bg-gray-100 dark:bg-gray-900 p-4 rounded-md`
- **Status phases:** `bg-green-100 rounded-lg border border-green-200` (completed), `bg-amber-100 border-amber-200` (in progress), `bg-blue-100 border-blue-200` (planned), `bg-purple-100 border-purple-200` (future)
- **Info callout box:** `bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-md`
- **List items:** `list-disc list-inside space-y-2 text-gray-700`

#### Layout doc (`app/docs/layout.tsx`):
```tsx
import type React from "react"
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <div className="bg-gray-50 dark:bg-gray-900 min-h-screen">{children}</div>
}
```
Docs pages sit inside this layout. The layout provides a neutral gray background — pages add their own container/padding.

#### Code example display pattern (from `app/docs/usage/page.tsx`):
```tsx
<div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
  <code className="text-sm dark:text-gray-300">GET /api/endpoint?param=value</code>
  <p className="mt-2 text-sm dark:text-gray-300">Description here.</p>
  <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "key": "value"
}`}</pre>
</div>
```

#### Navigation: `Link` from `next/link` + shadcn `Button`:
```tsx
<Link href="/some-path">
  <Button className="bg-green-600 text-white hover:bg-green-700">CTA Text</Button>
</Link>
```

#### Minimal skeleton matching existing style:
```tsx
"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function MilestoneChainDocPage() {
  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Hero */}
        <div className="mb-10">
          <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-8 rounded-xl">
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">Milestone Chain API</h1>
            <p className="text-xl text-indigo-100 max-w-3xl">
              Lifecycle tracking for milestone-scoped PDE orchestration.
            </p>
          </div>
        </div>

        {/* Section */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">...</p>
              <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
                <code className="text-sm dark:text-gray-300">POST /api/pde/milestone-chain</code>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* CTA */}
        <div className="mt-6">
          <Link href="/docs/apis/swagger-ui">
            <Button className="bg-indigo-600 text-white hover:bg-indigo-700">Try in Swagger UI</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
```

---

## milestone-chain API Surface (complete)

### Redis Key Format
```
pde:milestone:{owner}/{repo}:{N}
```
Example: `pde:milestone:jgwill/Miadi:42`

### GET Endpoint
```
GET /api/pde/milestone-chain?repo=owner/repo&milestone=42
```

**Query params (both required):**
- `repo` — `string` — `owner/repo` format
- `milestone` — `string` parseable to `number`

**Response (chain found):**
```json
{
  "exists": true,
  "chain": { /* MilestoneChain */ },
  "source": "redis" | "neon",
  "continuation": {
    "hasMiacoRoot": true | false,
    "command": "miaco continue --pde <uuid> --workdir <workdir>",
    "note": "Root PDE is a real miaco UUID — use this command to resume the codex session."
  }
}
```
Note: if `chain.rootPdeId` starts with `"milestone-root-"` it is synthetic; continuation command differs.

**Response (not found):**
```json
{ "exists": false, "chain": null, "source": null }
```

**Cold path:** Redis miss → falls back to Neon (durable mirror). `source` reflects where data came from.

---

### POST Actions (10 total)

All POST bodies require: `action`, `repository` (string `owner/repo`), `milestoneNumber` (number).

---

#### 1. `get-or-create`
```json
{
  "action": "get-or-create",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "rootPdeId": "uuid-string",
  "ghMilestoneCreatedAt": "2026-04-01T12:00:00Z"  // optional ISO timestamp
}
```
**Response:**
```json
{
  "success": true,
  "created": true | false,
  "chain": { /* MilestoneChain */ }
}
```
Uses atomic SETNX — idempotent. `created: true` means newly created this call. Shadows to Neon.

---

#### 2. `update-status`
```json
{
  "action": "update-status",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "status": "initialized" | "ready" | "active" | "closed" | "archived"
}
```
**Response:**
```json
{ "success": true, "chain": { /* updated MilestoneChain */ } }
```
Returns 404 if chain not found. Stamps `closedAt` if status is `"closed"` or `"archived"`. Shadows to Neon.

---

#### 3. `attach-child`
```json
{
  "action": "attach-child",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "parentPdeId": "parent-uuid",
  "childPdeId": "child-uuid",
  "issueNumber": 17  // optional positive integer
}
```
**Response:**
```json
{ "success": true, "newChild": true | false }
```
`newChild: false` = re-attach (already in set, no counter bump). Uses ZADD with timestamp score. Updates `childCount`, `lastChildAttachedAt`, `lastIssueNumber` on chain. Shadows to Neon.

---

#### 4. `list-children`
```json
{
  "action": "list-children",
  "repository": "owner/repo",
  "milestoneNumber": 42
}
```
**Response:**
```json
{
  "success": true,
  "children": ["child-uuid-1", "child-uuid-2"],
  "chain": { /* MilestoneChain */ }
}
```
Returns 404 if chain not found.

---

#### 5. `detach-child`
```json
{
  "action": "detach-child",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "childPdeId": "child-uuid"
}
```
**Response:**
```json
{ "success": true, "removed": true | false }
```
`removed: false` = child was not in the sorted set. Decrements `childCount` if actually removed. Shadows to Neon.

---

#### 6. `reset-root`
```json
{
  "action": "reset-root",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "rootPdeId": "new-real-uuid"
}
```
**Response:**
```json
{ "success": true, "chain": { /* updated MilestoneChain */ } }
```
Returns 404 if chain not found. Also migrates the children sorted set from old root key to new root key. **Neon shadow not yet implemented for this action (gap noted in code).**

---

#### 7. `reconcile-count`
```json
{
  "action": "reconcile-count",
  "repository": "owner/repo",
  "milestoneNumber": 42
}
```
**Response:**
```json
{
  "success": true,
  "corrected": true | false,
  "previousCount": 5,
  "chain": { /* MilestoneChain with actualCount */ }
}
```
Recomputes `childCount` from the actual sorted-set cardinality. Returns 404 if chain not found.

---

#### 8. `resolve-child`
```json
{
  "action": "resolve-child",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "oldChildPdeId": "synthetic-id",
  "newChildPdeId": "real-miaco-uuid"
}
```
**Response:**
```json
{
  "success": true,
  "resolved": true | false,
  "alreadyResolved": true | false
}
```
Swaps a synthetic child ID with the real miaco UUID. Preserves score (timestamp ordering). Transfers treeMeta. Idempotent. Shadows to Neon.

---

#### 9. `backfill-gh-created-at`
```json
{
  "action": "backfill-gh-created-at",
  "repository": "owner/repo",
  "milestoneNumber": 42
}
```
**Response (already set):**
```json
{
  "success": true,
  "alreadySet": true,
  "ghMilestoneCreatedAt": "2026-04-01T12:00:00Z",
  "chain": { /* MilestoneChain */ }
}
```
**Response (backfilled):**
```json
{
  "success": true,
  "backfilled": true,
  "ghMilestoneCreatedAt": "2026-04-01T12:00:00Z",
  "chain": { /* updated MilestoneChain */ }
}
```
**Response (GitHub API failure):**
```json
{ "success": false, "message": "GitHub API call failed: ...", "chain": { /* current chain */ } }
```
Hits GitHub API (`GITHUB_TOKEN` env required). Returns 404 if chain not found.

---

#### 10. `retry-child-decomposition`
```json
{
  "action": "retry-child-decomposition",
  "repository": "owner/repo",
  "milestoneNumber": 42,
  "childPdeId": "child-uuid",
  "workdir": "/absolute/path",   // optional — required for automated exec
  "prompt": "custom prompt"      // optional
}
```
**Response (deferred — manual action required):**
```json
{
  "success": false,
  "retryDeferred": true,
  "reason": "MIADI_MIACO_BIN is not set — ...",
  "steerCommand": "miaco steer --pde <uuid> --json -w <workdir> -p \"...\"",
  "resolveCommand": "POST /api/pde/milestone-chain { action: \"resolve-child\", ... }",
  "note": "Run steerCommand from workspace root, then call resolve-child with the recovered UUID."
}
```
**Response (automated exec succeeded):**
```json
{ "success": true, ... }
```
Requires `MIADI_MIACO_BIN` env var, real UUID `childPdeId`, and absolute `workdir`. Executes `miaco steer` via `execFileSync` (no shell injection). Falls back gracefully to deferred guidance if any requirement is missing. On failure, records `ChildRetryFailure` via `markChildRetryFailed`.

---

## MilestoneChain Type Shape

```typescript
// From lib/pde-types.ts

export type MilestoneChainStatus = 'initialized' | 'ready' | 'active' | 'closed' | 'archived'

export interface MilestoneChain {
  milestoneNumber: number
  repository: string          // "owner/repo"
  status: MilestoneChainStatus
  rootPdeId: string           // UUID of the root PDE decomposition
  chartName: string           // e.g., "milestone-42-jgwill-Miadi"
  childCount: number
  lastChildAttachedAt?: string  // ISO timestamp
  lastIssueNumber?: number
  closedAt?: string             // ISO timestamp — set when status → 'closed' | 'archived'
  ghMilestoneCreatedAt?: string // ISO timestamp from GitHub's milestone.created_at
  createdAt: string
  updatedAt: string
}
```

### Related types

```typescript
export interface PdeTreeMeta {
  parentPdeId?: string
  milestoneId?: number
  milestoneRepo?: string    // "owner/repo"
  chainId?: string          // UUID linking to milestone chain
}

export interface ChildRetryFailure {
  childPdeId: string
  parentPdeId?: string
  repository: string
  milestoneNumber: number
  reason: "exec-error" | "no-uuid"
  errorMessage?: string
  attemptedAt: string       // ISO timestamp
}
```

---

## Key Redis Functions

All in `lib/pde-redis.ts`. All accept `redis: Redis` as first param.

### Milestone chain functions

| Function | Signature | Description |
|---|---|---|
| `getOrCreateMilestoneChain` | `(redis, repo: string, milestoneNumber: number, rootPdeId: string) → Promise<{ chain: MilestoneChain; created: boolean }>` | Atomic SETNX get-or-create. Returns `created: true` if newly minted. |
| `getMilestoneChain` | `(redis, repo: string, milestoneNumber: number) → Promise<MilestoneChain \| null>` | Simple GET by key. Returns null on miss. |
| `updateMilestoneChainStatus` | `(redis, repo: string, milestoneNumber: number, status: MilestoneChainStatus) → Promise<MilestoneChain \| null>` | Updates status + updatedAt. Stamps `closedAt` for closed/archived. |
| `updateMilestoneChainRootPde` | `(redis, repo: string, milestoneNumber: number, newRootPdeId: string) → Promise<MilestoneChain \| null>` | Overwrites rootPdeId. Migrates children sorted set from old to new root key. |
| `reconcileMilestoneChainCount` | `(redis, repo: string, milestoneNumber: number) → Promise<{ chain: MilestoneChain; corrected: boolean; previousCount: number } \| null>` | Recomputes `childCount` from actual sorted-set cardinality. |
| `stampGhMilestoneCreatedAt` | `(redis, repo: string, milestoneNumber: number, ghCreatedAt: string) → Promise<MilestoneChain \| null>` | Stamps `ghMilestoneCreatedAt` field on existing chain. |

### PDE tree (parent-child) functions

| Function | Signature | Description |
|---|---|---|
| `attachChildPde` | `(redis, parentPdeId: string, childPdeId: string, issueNumber?: number, milestoneInfo?: { repo, milestoneNumber }) → Promise<{ newChild: boolean }>` | ZADD child into parent's sorted set. Increments chain `childCount` only on first attach. |
| `detachChildPde` | `(redis, parentPdeId: string, childPdeId: string, milestoneInfo?: { repo, milestoneNumber }) → Promise<boolean>` | ZREM child. Decrements chain `childCount` if actually removed. Returns `true` if removed. |
| `resolveChildPde` | `(redis, parentPdeId: string, oldChildPdeId: string, newChildPdeId: string, milestoneInfo?) → Promise<{ resolved: boolean; alreadyResolved: boolean }>` | Swaps synthetic child ID with real UUID. Preserves score. Transfers treeMeta. Idempotent. |
| `listChildPdes` | `(redis, parentPdeId: string, limit = 50) → Promise<string[]>` | ZRANGE desc on children sorted set. Returns array of child UUIDs. |
| `markChildRetryFailed` | `(redis, failure: ChildRetryFailure) → Promise<void>` | Stores a `ChildRetryFailure` record at key `pde:retry-failed:{childPdeId}`. TTL = PDE_TTL (30 days). |
| `getChildRetryFailure` | `(redis, childPdeId: string) → Promise<ChildRetryFailure \| null>` | Retrieves retry failure record, or null. |

### Redis key schema
```
pde:decompositions:{uuid}      — PdeStoredEvent JSON (TTL 30 days)
pde:validations:{uuid}         — StructuralValidation JSON (TTL 30 days)
pde:sessions:{session_id}      — List (LPUSH) of decomposition UUIDs
pde:index:timestamp            — Sorted set (score=unix_ms, member=uuid)
pde:events:queue               — Event queue for partner notification (LPUSH)
pde:reviews:{uuid}             — PdeReviewPackage JSON
pde:milestone:{owner}/{repo}:{N} — MilestoneChain JSON
pde:children:{parentPdeId}     — Sorted set (score=unix_ms, member=childPdeId)
pde:retry-failed:{childPdeId}  — ChildRetryFailure JSON (TTL 30 days)
```

---

## Hooks Summary

### `.github-hooks/milestone_issue_handler`
Triggered on GitHub `issues` events with milestone context (`opened`, `milestoned`, `demilestoned`). For **demilestoned** events it detaches the issue's synthetic child PDE from the old milestone chain via `POST /api/pde/milestone-chain { action: "detach-child" }`. For **opened/milestoned** events it: (1) calls `get-or-create` to ensure a milestone chain exists, (2) optionally triggers a `miaco decompose run` via the resolved miaco binary to create a root PDE decomposition, (3) calls `attach-child` to link the new issue's child PDE. It resolves the miaco binary via a shared `resolve_miaco_bin.sh` helper and also calls `resolve_engine_bin.sh` to export NVM-managed engine bins for PATH-restricted webhook contexts. Dedup is handled externally by the STC observation handler, not by this hook.

### `.github-hooks/milestone`
Triggered on bare GitHub `milestone` events (`created`, `closed`, `deleted`, `edited`). For **created**: registers an empty milestone chain via `get-or-create` and initializes the STC subchart. For **closed**: calls `update-status` with `status: "closed"` to transition the chain. For **deleted**: calls `update-status` with `status: "archived"`. For **edited**: no-op (chart names are keyed on milestone NUMBER not title, so renames are irrelevant). Implements file-based deduplication (10-second window per `repo/milestone/action` combo) to suppress duplicate webhook deliveries. Extracts `milestone.created_at` from the payload and passes it as `ghMilestoneCreatedAt` to `get-or-create`. Also sources `resolve_miaco_bin.sh`, `root_decompose_helpers.sh`, and `resolve_engine_bin.sh`.

### `.github-hooks/stc`
Common handler for all STC bots (`stcgoal`, `stcissue`, `stcmastery`, `stckin`). Processes unified STC bot logic and relational tracking. Its primary responsibility is **chart routing** — it determines which STC chart an incoming observation should land in. If the issue/event has a milestone, it computes `chartName = "milestone-{N}-{owner}-{repo}"` and routes the observation to that milestone subchart. For `demilestoned` events it reads the leaving milestone from top-level `.milestone` (not `.issue.milestone` which is null) and routes the closing observation to the departing milestone's chart. Handles workspace resolution to find the local checkout of the repo. **Note:** Chart routing is `stc`'s domain; PDE lifecycle (chain creation, child attachment) is `milestone_issue_handler`'s domain — they are decoupled.

---

## Shipped Items A-P (checklist with commit SHAs)

From `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/pde-534a894e-5ba5-4552-9c57-eb209f4d2120.md` lines 415–435:

| Item | Description | Commit SHA | Subagent |
|---|---|---|---|
| A | Miaco trigger placement | `7499a74` | south-hooks-api |
| B | Detach on demilestone (FIXED via K) | `f637023` | south-hooks-api |
| C | Observation dedup | `06247d3` | south-hooks-api |
| D | Lifecycle status transitions (FIXED via J — race noted) | `b702c32` | south-parity |
| E | Continuation pointer surfacing | `3257327` | orchestrator |
| F | Count/set reconciliation | `c06038b` | orchestrator |
| G | Issue-ID threaded through miaco decomposition | `0964dc3` | orchestrator |
| H | Attach-child validation (no ghost children) | `8ca852a` | orchestrator |
| I | Chain-createdAt integrity (lock to milestone webhook) | `4e0754a` | orchestrator |
| J | Lifecycle status↔stamp coherence (complete the D fix) | `47d3a41` | orchestrator |
| K | Detach-child wiring (complete the B fix) | `c1551fa` | orchestrator |
| L | Re-attach idempotency | `e058d58` | impl-items-L-N |
| M | ghMilestoneCreatedAt backfill for pre-existing chains | `a76bd2a` | impl-items-L-N |
| N | Capture miaco UUID → reset-root | `9bc7d5c` | impl-items-L-N |
| O | Subchart entity hygiene | `c890c3b` | impl-items-O-P |
| P | Milestone-close ceremony → summary export | `8c12291` | impl-items-O-P |

**Hotfixes also shipped:**
| Item | Description | Commit SHA | Subagent |
|---|---|---|---|
| HF1 | Miaco bin discovery (nvm-aware fallback) | `5d98b5f` | impl-hf1 |

**Regression notes (historical):**
- B had a regression (stc observation correct but childCount not decremented) — resolved by K.
- D had a regression (closedAt stamped but chain.status still `initialized`) — resolved by J.

---

## miaco Capabilities Summary

From `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/MIACO-CAPABILITIES.md` — version `mia-co ^0.7.3`.

### 1. `miaco steer --yolo` (new in 0.7.2)
Bypasses engine permission prompts for non-interactive artifact materialization. When an orchestration needs miaco to write files, create patches, or use tools without a human in the loop, add `--yolo`. Engine-specific dangerous flags appended:
- `claude` → `--dangerously-skip-permissions`
- `copilot` → `--allow-all`
- `gemini` → `--yolo`
- `codex` → `--dangerously-bypass-approvals-and-sandbox`

**Use case:** milestone subagents writing files to disk, creating STC payloads, generating markdown reports automatically.

**Example:**
```bash
miaco steer --pde <uuid> --yolo \
  -p "Create file /path/to/out.json with the STC goal payload. Reply DONE."
```

### 2. `miaco decompose run --uuid <uuid>` (new in 0.7.3)
Allows the caller to supply a PDE UUID before running decomposition. Previously the UUID was minted internally and had to be scraped from `--format json` output. Now orchestrators (milestone-chain hooks, Redis chain rows, GitHub cross-refs) can mint the UUID upstream and pass it in:
```bash
miaco decompose run \
  --uuid "cafe1234-5678-4abc-9def-0123456789ab" \
  -p "Decompose this milestone context…" \
  -e claude --format json
```
Guards: canonical 8-4-4-4-12 hex only; errors on UUID collision with existing `.pde/` folder.

**Why this matters for Miadi:** eliminates the write-then-read-back round trip — milestone subcharts, STC bot mentions, and chain rows can all reference the same UUID *before* miaco runs.

### 3. Baseline flags (not new but important)
- `--parent <uuid>` — nest child PDE under existing tree
- `--child-kind milestone|issue|sub-task|refinement|sibling`
- `--session-id <id>` — resume a known engine session
- `--meta '<json>'` — store arbitrary provenance in `meta.json`
- `miaco steer --pde <uuid> -p "..."` — non-interactive follow-up into existing session (combine with `--yolo` for writes)
- `miaco continue --pde <uuid> --steps clarify,formulate-qmd-queries,...` — chains standard four-questions pipeline then reopens interactive provider

### 4. Feature request mechanism
Drop a file named `MIACO-REQUEST--<slug>.md` in the PDE folder. The miaco developer watches this folder; turnaround has been same-day (0.7.1 → 0.7.2 → 0.7.3 all shipped inside an hour).

### Source and reference
- npm: https://www.npmjs.com/package/mia-co
- source: `/a/src/mia-code/miaco/`
- issue thread: `jgwill/src#454` (non-interactive PDE steering — parent feature of `--yolo`)
