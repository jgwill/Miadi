/**
 * PDE Neon helpers — durable shadow of Upstash Redis milestone orchestration.
 *
 * Pairs with `lib/pde-redis.ts`. Redis stays the hot/fast path; Neon stores
 * the same data in relational form so lineage survives the Redis TTL.
 *
 * Tables (created by scripts/001-create-milestone-tables.sql):
 *   workspaces, milestones, milestone_chains, pde_nodes, pde_edges,
 *   engine_sessions, stc_charts, pde_child_retry_failures (auto-bootstrapped)
 *
 * Public API mirrors the 4 core milestone-chain functions from pde-redis.ts:
 *   getOrCreateMilestoneChain, getMilestoneChain,
 *   updateMilestoneChainStatus, attachChildPde
 *
 * Plus lightweight upserts for workspaces, milestones, pde_nodes, and
 * stc_charts to support durable lineage and read fallbacks.
 */

import { neon } from "@neondatabase/serverless"
import { trace } from "@/lib/tracer"
import type { MilestoneChain, MilestoneChainStatus, ChildRetryFailure } from "./pde-types"

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

const sql = neon(process.env.DATABASE_URL!)

// ---------------------------------------------------------------------------
// Row <-> MilestoneChain mapping
// ---------------------------------------------------------------------------

interface MilestoneChainRow {
  id: number
  repository: string
  milestone_number: number
  root_pde_id: string
  chart_name: string
  status: MilestoneChainStatus
  child_count: number
  last_issue_number: number | null
  last_child_attached_at: string | null
  closed_at: string | null
  gh_milestone_created_at: string | null
  created_at: string
  updated_at: string
}

function rowToChain(r: MilestoneChainRow): MilestoneChain {
  return {
    repository: r.repository,
    milestoneNumber: r.milestone_number,
    rootPdeId: r.root_pde_id,
    chartName: r.chart_name,
    status: r.status,
    childCount: r.child_count,
    lastIssueNumber: r.last_issue_number ?? undefined,
    lastChildAttachedAt: r.last_child_attached_at ?? undefined,
    closedAt: r.closed_at ?? undefined,
    ghMilestoneCreatedAt: r.gh_milestone_created_at ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

// ---------------------------------------------------------------------------
// WORKSPACES
// ---------------------------------------------------------------------------

/**
 * Upsert a workspace row keyed on repository ("owner/repo"). Returns its id.
 */
export async function upsertWorkspace(owner: string, repo: string): Promise<number> {
  const repository = `${owner}/${repo}`
  const rows = (await sql`
    INSERT INTO workspaces (repository, owner, repo)
    VALUES (${repository}, ${owner}, ${repo})
    ON CONFLICT (repository) DO UPDATE SET updated_at = NOW()
    RETURNING id
  `) as Array<{ id: number }>
  return rows[0].id
}

export async function getWorkspace(owner: string, repo: string) {
  const repository = `${owner}/${repo}`
  const rows = await sql`
    SELECT * FROM workspaces WHERE repository = ${repository} LIMIT 1
  `
  return rows[0] ?? null
}

// ---------------------------------------------------------------------------
// MILESTONES
// ---------------------------------------------------------------------------

export async function upsertMilestone(
  workspaceId: number,
  milestoneNumber: number,
  milestoneTitle: string | null,
  state: string = "open",
): Promise<number> {
  const rows = (await sql`
    INSERT INTO milestones (workspace_id, milestone_number, milestone_title, state)
    VALUES (${workspaceId}, ${milestoneNumber}, ${milestoneTitle}, ${state})
    ON CONFLICT (workspace_id, milestone_number) DO UPDATE SET
      milestone_title = COALESCE(EXCLUDED.milestone_title, milestones.milestone_title),
      state = EXCLUDED.state,
      updated_at = NOW()
    RETURNING id
  `) as Array<{ id: number }>
  return rows[0].id
}

// ---------------------------------------------------------------------------
// MILESTONE CHAIN — durable get-or-create via ON CONFLICT DO NOTHING
// ---------------------------------------------------------------------------

/**
 * Durable get-or-create. Mirrors Redis SETNX idempotency using
 * `INSERT ... ON CONFLICT (repository, milestone_number) DO NOTHING RETURNING`.
 * If RETURNING is empty, the row already existed — we SELECT it.
 */
export async function getOrCreateMilestoneChain(
  repository: string,
  milestoneNumber: number,
  rootPdeId: string,
): Promise<{ chain: MilestoneChain; created: boolean }> {
  const chartName = `milestone-${milestoneNumber}-${repository.replace("/", "-")}`

  const inserted = (await sql`
    INSERT INTO milestone_chains (
      repository, milestone_number, root_pde_id, chart_name, status, child_count
    )
    VALUES (${repository}, ${milestoneNumber}, ${rootPdeId}, ${chartName}, 'initialized', 0)
    ON CONFLICT (repository, milestone_number) DO NOTHING
    RETURNING *
  `) as MilestoneChainRow[]

  if (inserted.length > 0) {
    trace("pde.neon.chain.created", { repository, milestoneNumber, rootPdeId, chartName })
    return { chain: rowToChain(inserted[0]), created: true }
  }

  const existing = (await sql`
    SELECT * FROM milestone_chains
    WHERE repository = ${repository} AND milestone_number = ${milestoneNumber}
    LIMIT 1
  `) as MilestoneChainRow[]

  if (existing.length === 0) {
    trace("pde.neon.chain.readError", { repository, milestoneNumber })
    throw new Error(`Milestone chain ${repository}#${milestoneNumber} not found after conflict`)
  }

  trace("pde.neon.chain.exists", { repository, milestoneNumber })
  return { chain: rowToChain(existing[0]), created: false }
}

/**
 * Read a milestone chain by (repository, milestoneNumber). Returns null if missing.
 */
export async function getMilestoneChain(
  repository: string,
  milestoneNumber: number,
): Promise<MilestoneChain | null> {
  const rows = (await sql`
    SELECT * FROM milestone_chains
    WHERE repository = ${repository} AND milestone_number = ${milestoneNumber}
    LIMIT 1
  `) as MilestoneChainRow[]

  if (rows.length === 0) return null
  return rowToChain(rows[0])
}

/**
 * List all milestone chains for a repository (optionally filtered by milestone).
 */
export async function listMilestoneChains(
  repository: string,
  milestoneNumber?: number,
): Promise<MilestoneChain[]> {
  const rows = milestoneNumber !== undefined
    ? (await sql`
        SELECT * FROM milestone_chains
        WHERE repository = ${repository} AND milestone_number = ${milestoneNumber}
        ORDER BY created_at DESC
      `) as MilestoneChainRow[]
    : (await sql`
        SELECT * FROM milestone_chains
        WHERE repository = ${repository}
        ORDER BY created_at DESC
      `) as MilestoneChainRow[]
  return rows.map(rowToChain)
}

/**
 * Update the lifecycle status of a milestone chain.
 * Sets closedAt timestamp when transitioning to closed or archived.
 */
export async function updateMilestoneChainStatus(
  repository: string,
  milestoneNumber: number,
  status: MilestoneChainStatus,
): Promise<MilestoneChain | null> {
  const shouldSetClosedAt = status === "closed" || status === "archived"

  const rows = shouldSetClosedAt
    ? ((await sql`
        UPDATE milestone_chains
        SET status = ${status}, 
            closed_at = COALESCE(closed_at, NOW()),
            updated_at = NOW()
        WHERE repository = ${repository} AND milestone_number = ${milestoneNumber}
        RETURNING *
      `) as MilestoneChainRow[])
    : ((await sql`
        UPDATE milestone_chains
        SET status = ${status}, updated_at = NOW()
        WHERE repository = ${repository} AND milestone_number = ${milestoneNumber}
        RETURNING *
      `) as MilestoneChainRow[])

  if (rows.length === 0) return null
  trace("pde.neon.chain.statusUpdate", { repository, milestoneNumber, status })
  return rowToChain(rows[0])
}

// ---------------------------------------------------------------------------
// PDE TREE — parent-child edge persistence
// ---------------------------------------------------------------------------

/**
 * Persist a parent->child edge and bump the milestone chain child counters.
 * Idempotent via UNIQUE(parent_pde_id, child_pde_id).
 */
export async function attachChildPde(
  parentPdeId: string,
  childPdeId: string,
  issueNumber?: number,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<void> {
  const chainRepo = milestoneInfo?.repo ?? null
  const chainMilestone = milestoneInfo?.milestoneNumber ?? null
  const issue = issueNumber ?? null

  await sql`
    INSERT INTO pde_edges (
      parent_pde_id, child_pde_id, issue_number,
      chain_repository, chain_milestone_number
    )
    VALUES (${parentPdeId}, ${childPdeId}, ${issue}, ${chainRepo}, ${chainMilestone})
    ON CONFLICT (parent_pde_id, child_pde_id) DO NOTHING
  `

  if (milestoneInfo) {
    await sql`
      UPDATE milestone_chains
      SET
        child_count = child_count + 1,
        last_child_attached_at = NOW(),
        last_issue_number = COALESCE(${issue}, last_issue_number),
        updated_at = NOW()
      WHERE repository = ${milestoneInfo.repo}
        AND milestone_number = ${milestoneInfo.milestoneNumber}
    `
  }

  trace("pde.neon.tree.childAttached", { parentPdeId, childPdeId, issueNumber })
}

// ---------------------------------------------------------------------------
// PDE TREE — resolve and detach (loop-4 parity)
// ---------------------------------------------------------------------------

/**
 * Resolve a child PDE in Neon: delete the old synthetic edge then insert the
 * real miaco UUID edge, preserving any milestone chain association.
 *
 * Ordering: DELETE old edge first, INSERT new edge second.
 * These two statements are not wrapped in a transaction (the `shadow()` wrapper
 * is fire-and-log). The deliberate failure mode is therefore a *missing* new
 * edge rather than a duplicate / ghost pair:
 *   - failure before DELETE  → old edge still present, new edge absent  (safe re-run)
 *   - failure after DELETE, before INSERT → no edge present              (re-run or re-attach)
 *   - failure after INSERT   → new edge present, old edge gone            (clean state)
 *
 * A ghost duplicate (both edges present) is explicitly prevented by this order.
 * INSERT uses ON CONFLICT DO NOTHING so a retry after the DELETE step is safe.
 *
 * Ref: jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245
 */
export async function resolveChildPde(
  parentPdeId: string,
  oldChildPdeId: string,
  newChildPdeId: string,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<{ resolved: boolean }> {
  // Fetch the old edge first to carry over its metadata to the new edge
  const oldEdgeRows = (await sql`
    SELECT issue_number, chain_repository, chain_milestone_number
    FROM pde_edges
    WHERE parent_pde_id = ${parentPdeId} AND child_pde_id = ${oldChildPdeId}
    LIMIT 1
  `) as Array<{
    issue_number: number | null
    chain_repository: string | null
    chain_milestone_number: number | null
  }>

  const chainRepo = milestoneInfo?.repo ?? oldEdgeRows[0]?.chain_repository ?? null
  const chainMilestone = milestoneInfo?.milestoneNumber ?? oldEdgeRows[0]?.chain_milestone_number ?? null
  const issueNum = oldEdgeRows[0]?.issue_number ?? null

  // DELETE old edge first — ensures ghost state is impossible on partial failure
  await sql`
    DELETE FROM pde_edges
    WHERE parent_pde_id = ${parentPdeId} AND child_pde_id = ${oldChildPdeId}
  `

  // INSERT new edge (idempotent via ON CONFLICT — safe to retry after a crash here)
  await sql`
    INSERT INTO pde_edges (
      parent_pde_id, child_pde_id, issue_number,
      chain_repository, chain_milestone_number
    )
    VALUES (${parentPdeId}, ${newChildPdeId}, ${issueNum}, ${chainRepo}, ${chainMilestone})
    ON CONFLICT (parent_pde_id, child_pde_id) DO NOTHING
  `

  const resolved = oldEdgeRows.length > 0
  trace("pde.neon.tree.childResolved", { parentPdeId, oldChildPdeId, newChildPdeId, resolved })
  return { resolved }
}

/**
 * Detach a child PDE in Neon: delete the edge and, if milestoneInfo is
 * provided and child_count > 0, decrement milestone_chains.child_count.
 *
 * Ref: jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245
 */
export async function detachChildPde(
  parentPdeId: string,
  childPdeId: string,
  milestoneInfo?: { repo: string; milestoneNumber: number },
): Promise<{ removed: boolean }> {
  const deleted = (await sql`
    DELETE FROM pde_edges
    WHERE parent_pde_id = ${parentPdeId} AND child_pde_id = ${childPdeId}
    RETURNING child_pde_id
  `) as Array<{ child_pde_id: string }>

  const removed = deleted.length > 0

  if (removed && milestoneInfo) {
    await sql`
      UPDATE milestone_chains
      SET
        child_count = GREATEST(child_count - 1, 0),
        updated_at = NOW()
      WHERE repository = ${milestoneInfo.repo}
        AND milestone_number = ${milestoneInfo.milestoneNumber}
        AND child_count > 0
    `
  }

  trace("pde.neon.tree.childDetached", { parentPdeId, childPdeId, removed })
  return { removed }
}

// ---------------------------------------------------------------------------
// PDE NODE — optional durable shadow of stored events
// ---------------------------------------------------------------------------

/**
 * Upsert a PDE node row. Non-breaking — safe to call alongside Redis writes.
 */
export async function upsertPdeNode(params: {
  pdeId: string
  parentPdeId?: string | null
  chainRepository?: string | null
  chainMilestoneNumber?: number | null
  issueNumber?: number | null
  prompt?: string | null
  eventPayload: unknown
  validation?: unknown
  treeMeta?: unknown
}): Promise<void> {
  await sql`
    INSERT INTO pde_nodes (
      pde_id, parent_pde_id, chain_repository, chain_milestone_number,
      issue_number, prompt, event_payload, validation, tree_meta
    )
    VALUES (
      ${params.pdeId},
      ${params.parentPdeId ?? null},
      ${params.chainRepository ?? null},
      ${params.chainMilestoneNumber ?? null},
      ${params.issueNumber ?? null},
      ${params.prompt ?? null},
      ${JSON.stringify(params.eventPayload)}::jsonb,
      ${params.validation ? JSON.stringify(params.validation) : null}::jsonb,
      ${JSON.stringify(params.treeMeta ?? {})}::jsonb
    )
    ON CONFLICT (pde_id) DO UPDATE SET
      parent_pde_id = EXCLUDED.parent_pde_id,
      chain_repository = EXCLUDED.chain_repository,
      chain_milestone_number = EXCLUDED.chain_milestone_number,
      issue_number = EXCLUDED.issue_number,
      prompt = EXCLUDED.prompt,
      event_payload = EXCLUDED.event_payload,
      validation = EXCLUDED.validation,
      tree_meta = EXCLUDED.tree_meta,
      updated_at = NOW()
  `
  trace("pde.neon.node.upserted", { pdeId: params.pdeId })
}

// ---------------------------------------------------------------------------
// STC CHARTS — subchart storage
// ---------------------------------------------------------------------------

export async function upsertStcChart(params: {
  repository: string
  chartName: string
  milestoneNumber?: number | null
  observations?: unknown[]
  actionSteps?: unknown[]
  narrativeBeats?: unknown[]
  chartData?: unknown
}): Promise<void> {
  await sql`
    INSERT INTO stc_charts (
      repository, chart_name, milestone_number,
      observations, action_steps, narrative_beats, chart_data
    )
    VALUES (
      ${params.repository},
      ${params.chartName},
      ${params.milestoneNumber ?? null},
      ${JSON.stringify(params.observations ?? [])}::jsonb,
      ${JSON.stringify(params.actionSteps ?? [])}::jsonb,
      ${JSON.stringify(params.narrativeBeats ?? [])}::jsonb,
      ${JSON.stringify(params.chartData ?? {})}::jsonb
    )
    ON CONFLICT (repository, chart_name) DO UPDATE SET
      milestone_number = COALESCE(EXCLUDED.milestone_number, stc_charts.milestone_number),
      observations = EXCLUDED.observations,
      action_steps = EXCLUDED.action_steps,
      narrative_beats = EXCLUDED.narrative_beats,
      chart_data = EXCLUDED.chart_data,
      updated_at = NOW()
  `
  trace("pde.neon.stcChart.upserted", { repository: params.repository, chartName: params.chartName })
}

export async function getStcChart(repository: string, chartName: string) {
  const rows = await sql`
    SELECT * FROM stc_charts
    WHERE repository = ${repository} AND chart_name = ${chartName}
    LIMIT 1
  `
  return rows[0] ?? null
}

// ---------------------------------------------------------------------------
// CHILD RETRY FAILURE — durable mirror of Redis retry failure records (loop-5)
// ---------------------------------------------------------------------------

/**
 * Record a retry-child-decomposition failure durably in Neon.
 * Bootstraps the `pde_child_retry_failures` table on first use so no separate
 * migration is required for this additive loop-5 feature.
 *
 * Ref: jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245
 */
export async function recordChildRetryFailure(failure: ChildRetryFailure): Promise<void> {
  // Self-bootstrapping: safe to call concurrently — IF NOT EXISTS is idempotent.
  await sql`
    CREATE TABLE IF NOT EXISTS pde_child_retry_failures (
      id               SERIAL       PRIMARY KEY,
      child_pde_id     TEXT         NOT NULL,
      parent_pde_id    TEXT,
      repository       TEXT         NOT NULL,
      milestone_number INT          NOT NULL,
      reason           TEXT         NOT NULL,
      error_message    TEXT,
      attempted_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    )
  `

  await sql`
    INSERT INTO pde_child_retry_failures (
      child_pde_id, parent_pde_id, repository, milestone_number,
      reason, error_message, attempted_at
    )
    VALUES (
      ${failure.childPdeId},
      ${failure.parentPdeId ?? null},
      ${failure.repository},
      ${failure.milestoneNumber},
      ${failure.reason},
      ${failure.errorMessage ?? null},
      ${failure.attemptedAt}
    )
  `

  trace("pde.neon.retryFailed.recorded", {
    childPdeId: failure.childPdeId,
    reason: failure.reason,
    repository: failure.repository,
    milestoneNumber: failure.milestoneNumber,
  })
}
