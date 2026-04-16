-- Migration: Create milestone orchestration tables for durable lineage tracking
-- Shadows the Upstash Redis TTL layer with durable relational storage.
-- Schema aligned to lib/pde-types.ts (MilestoneChain, PdeStoredEvent, PdeTreeMeta)

-- ---------------------------------------------------------------------------
-- WORKSPACES (owner/repo pairs)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workspaces (
  id SERIAL PRIMARY KEY,
  repository TEXT NOT NULL UNIQUE,          -- "owner/repo"
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  local_path TEXT,
  description TEXT DEFAULT '',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- MILESTONES (from GitHub)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS milestones (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  milestone_number INTEGER NOT NULL,
  milestone_title TEXT,
  github_milestone_id BIGINT,
  state TEXT DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, milestone_number)
);

-- ---------------------------------------------------------------------------
-- MILESTONE_CHAINS — one per (repo, milestone_number); mirrors MilestoneChain
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS milestone_chains (
  id SERIAL PRIMARY KEY,
  repository TEXT NOT NULL,                 -- "owner/repo"
  milestone_number INTEGER NOT NULL,
  root_pde_id TEXT NOT NULL,                -- UUID of root PDE decomposition
  chart_name TEXT NOT NULL,                 -- e.g. "milestone-42-jgwill-Miadi"
  status TEXT NOT NULL DEFAULT 'initialized',  -- initialized|ready|active|closed
  child_count INTEGER NOT NULL DEFAULT 0,
  last_issue_number INTEGER,
  last_child_attached_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(repository, milestone_number)
);

-- ---------------------------------------------------------------------------
-- PDE_NODES — every PDE decomposition (durable replacement of pde:decompositions:{id})
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pde_nodes (
  id SERIAL PRIMARY KEY,
  pde_id TEXT NOT NULL UNIQUE,              -- UUID from StoredDecomposition.id
  parent_pde_id TEXT,                       -- from PdeTreeMeta.parentPdeId
  chain_repository TEXT,                    -- link to milestone_chains
  chain_milestone_number INTEGER,
  issue_number INTEGER,
  prompt TEXT,
  event_payload JSONB NOT NULL,             -- full PdeStoredEvent
  validation JSONB,                         -- StructuralValidation (optional)
  tree_meta JSONB DEFAULT '{}',             -- PdeTreeMeta
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- PDE_EDGES — explicit parent->child edge log (redundant with parent_pde_id
-- but useful for audit trail / ordering by attach timestamp)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pde_edges (
  id SERIAL PRIMARY KEY,
  parent_pde_id TEXT NOT NULL,
  child_pde_id TEXT NOT NULL,
  issue_number INTEGER,
  chain_repository TEXT,
  chain_milestone_number INTEGER,
  attached_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(parent_pde_id, child_pde_id)
);

-- ---------------------------------------------------------------------------
-- ENGINE_SESSIONS — STC charting sessions tied to milestones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS engine_sessions (
  id SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  repository TEXT,
  milestone_number INTEGER,
  chart_name TEXT NOT NULL,
  session_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- STC_CHARTS — durable snapshot of chart content (git remains source of truth,
-- this is a queryable shadow)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stc_charts (
  id SERIAL PRIMARY KEY,
  repository TEXT NOT NULL,
  chart_name TEXT NOT NULL,
  milestone_number INTEGER,
  observations JSONB DEFAULT '[]',
  action_steps JSONB DEFAULT '[]',
  narrative_beats JSONB DEFAULT '[]',
  chart_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(repository, chart_name)
);

-- ---------------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_milestone_chains_repo ON milestone_chains(repository);
CREATE INDEX IF NOT EXISTS idx_milestone_chains_status ON milestone_chains(status);
CREATE INDEX IF NOT EXISTS idx_pde_nodes_parent ON pde_nodes(parent_pde_id);
CREATE INDEX IF NOT EXISTS idx_pde_nodes_chain ON pde_nodes(chain_repository, chain_milestone_number);
CREATE INDEX IF NOT EXISTS idx_pde_nodes_issue ON pde_nodes(issue_number);
CREATE INDEX IF NOT EXISTS idx_pde_edges_parent ON pde_edges(parent_pde_id);
CREATE INDEX IF NOT EXISTS idx_pde_edges_child ON pde_edges(child_pde_id);
CREATE INDEX IF NOT EXISTS idx_pde_edges_chain ON pde_edges(chain_repository, chain_milestone_number);
CREATE INDEX IF NOT EXISTS idx_engine_sessions_milestone ON engine_sessions(repository, milestone_number);
CREATE INDEX IF NOT EXISTS idx_stc_charts_milestone ON stc_charts(repository, milestone_number);
