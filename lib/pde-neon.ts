import { neon } from '@neondatabase/serverless'

const sql = neon(process.env.DATABASE_URL!)

// ─────────────────────────────────────────────────────────────────────────────
// Workspace operations
// ─────────────────────────────────────────────────────────────────────────────

export async function upsertWorkspace(owner: string, repo: string) {
  const id = `${owner}/${repo}`
  await sql`
    INSERT INTO workspaces (id, owner, repo, updated_at)
    VALUES (${id}, ${owner}, ${repo}, NOW())
    ON CONFLICT (owner, repo) DO UPDATE SET updated_at = NOW()
  `
  return id
}

export async function getWorkspace(owner: string, repo: string) {
  const rows = await sql`
    SELECT * FROM workspaces WHERE owner = ${owner} AND repo = ${repo}
  `
  return rows[0] || null
}

// ─────────────────────────────────────────────────────────────────────────────
// Milestone operations
// ─────────────────────────────────────────────────────────────────────────────

export async function upsertMilestone(
  workspaceId: string,
  number: number,
  title: string,
  state = 'open'
) {
  const id = `${workspaceId}#${number}`
  await sql`
    INSERT INTO milestones (id, workspace_id, number, title, state, updated_at)
    VALUES (${id}, ${workspaceId}, ${number}, ${title}, ${state}, NOW())
    ON CONFLICT (workspace_id, number) DO UPDATE 
    SET title = EXCLUDED.title, state = EXCLUDED.state, updated_at = NOW()
  `
  return id
}

export async function getMilestone(workspaceId: string, number: number) {
  const rows = await sql`
    SELECT * FROM milestones 
    WHERE workspace_id = ${workspaceId} AND number = ${number}
  `
  return rows[0] || null
}

// ─────────────────────────────────────────────────────────────────────────────
// MilestoneChain persistence (durable shadow of Redis)
// ─────────────────────────────────────────────────────────────────────────────

export interface MilestoneChainRow {
  id: string
  milestone_id: string
  workspace_id: string
  owner: string
  repo: string
  milestone_number: number
  milestone_title: string
  chart_name: string
  issue_number?: number
  pde_id?: string
  status: string
  current_node?: string
  nodes_completed: number
  total_nodes: number
  created_at: Date
  updated_at: Date
}

export async function saveMilestoneChain(chain: {
  id: string
  owner: string
  repo: string
  milestoneNumber: number
  milestoneTitle: string
  chartName: string
  issueNumber?: number
  pdeId?: string
  status?: string
  currentNode?: string
  nodesCompleted?: number
  totalNodes?: number
}) {
  const workspaceId = await upsertWorkspace(chain.owner, chain.repo)
  const milestoneId = await upsertMilestone(
    workspaceId,
    chain.milestoneNumber,
    chain.milestoneTitle
  )

  await sql`
    INSERT INTO milestone_chains (
      id, milestone_id, workspace_id, owner, repo,
      milestone_number, milestone_title, chart_name,
      issue_number, pde_id, status, current_node,
      nodes_completed, total_nodes, updated_at
    )
    VALUES (
      ${chain.id}, ${milestoneId}, ${workspaceId}, ${chain.owner}, ${chain.repo},
      ${chain.milestoneNumber}, ${chain.milestoneTitle}, ${chain.chartName},
      ${chain.issueNumber ?? null}, ${chain.pdeId ?? null},
      ${chain.status ?? 'pending'}, ${chain.currentNode ?? null},
      ${chain.nodesCompleted ?? 0}, ${chain.totalNodes ?? 0}, NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status,
      current_node = EXCLUDED.current_node,
      nodes_completed = EXCLUDED.nodes_completed,
      total_nodes = EXCLUDED.total_nodes,
      pde_id = EXCLUDED.pde_id,
      updated_at = NOW()
  `
}

export async function getMilestoneChain(id: string): Promise<MilestoneChainRow | null> {
  const rows = await sql`SELECT * FROM milestone_chains WHERE id = ${id}`
  return rows[0] || null
}

export async function listMilestoneChains(
  owner: string,
  repo: string,
  milestoneNumber?: number
): Promise<MilestoneChainRow[]> {
  if (milestoneNumber !== undefined) {
    return await sql`
      SELECT * FROM milestone_chains
      WHERE owner = ${owner} AND repo = ${repo} AND milestone_number = ${milestoneNumber}
      ORDER BY created_at DESC
    `
  }
  return await sql`
    SELECT * FROM milestone_chains
    WHERE owner = ${owner} AND repo = ${repo}
    ORDER BY created_at DESC
  `
}

// ─────────────────────────────────────────────────────────────────────────────
// STC Chart persistence
// ─────────────────────────────────────────────────────────────────────────────

export async function saveSTCChart(
  workspaceId: string,
  chartName: string,
  chartData: any,
  milestoneId?: string
) {
  const id = `${workspaceId}:${chartName}`
  await sql`
    INSERT INTO stc_charts (id, workspace_id, chart_name, milestone_id, chart_data, updated_at)
    VALUES (${id}, ${workspaceId}, ${chartName}, ${milestoneId ?? null}, ${JSON.stringify(chartData)}, NOW())
    ON CONFLICT (workspace_id, chart_name) DO UPDATE
    SET chart_data = EXCLUDED.chart_data, milestone_id = EXCLUDED.milestone_id, updated_at = NOW()
  `
}

export async function getSTCChart(workspaceId: string, chartName: string) {
  const rows = await sql`
    SELECT * FROM stc_charts
    WHERE workspace_id = ${workspaceId} AND chart_name = ${chartName}
  `
  return rows[0] || null
}
