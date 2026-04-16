-- Migration: Create milestone orchestration tables for durable lineage tracking
-- Replaces TTL-expiring KV with relational storage for PDE/milestone chains

-- Workspaces (owner/repo pairs)
CREATE TABLE IF NOT EXISTS workspaces (
  id SERIAL PRIMARY KEY,
  owner TEXT NOT NULL,
  repo TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner, repo)
);

-- Milestones (from GitHub)
CREATE TABLE IF NOT EXISTS milestones (
  id SERIAL PRIMARY KEY,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  milestone_number INTEGER NOT NULL,
  milestone_title TEXT NOT NULL,
  github_milestone_id INTEGER,
  state TEXT DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, milestone_number)
);

-- Milestone chains (PDE orchestration sequences)
CREATE TABLE IF NOT EXISTS milestone_chains (
  id SERIAL PRIMARY KEY,
  chain_id TEXT NOT NULL UNIQUE,
  milestone_id INTEGER NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PDE nodes (individual PDE executions in a chain)
CREATE TABLE IF NOT EXISTS pde_nodes (
  id SERIAL PRIMARY KEY,
  node_id TEXT NOT NULL UNIQUE,
  chain_id TEXT NOT NULL REFERENCES milestone_chains(chain_id) ON DELETE CASCADE,
  pde_payload JSONB NOT NULL,
  sequence_number INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',
  result JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PDE executions (historical log of all PDE runs)
CREATE TABLE IF NOT EXISTS pde_executions (
  id SERIAL PRIMARY KEY,
  execution_id TEXT NOT NULL UNIQUE,
  node_id TEXT REFERENCES pde_nodes(node_id) ON DELETE SET NULL,
  pde_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  result JSONB,
  status TEXT DEFAULT 'pending',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Engine sessions (STC charting sessions tied to milestones)
CREATE TABLE IF NOT EXISTS engine_sessions (
  id SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  milestone_id INTEGER REFERENCES milestones(id) ON DELETE CASCADE,
  chart_name TEXT NOT NULL,
  session_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- STC charts (observations and structural tension data)
CREATE TABLE IF NOT EXISTS stc_charts (
  id SERIAL PRIMARY KEY,
  chart_name TEXT NOT NULL,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  milestone_id INTEGER REFERENCES milestones(id) ON DELETE SET NULL,
  observations JSONB DEFAULT '[]',
  chart_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, chart_name)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_milestone_chains_milestone ON milestone_chains(milestone_id);
CREATE INDEX IF NOT EXISTS idx_pde_nodes_chain ON pde_nodes(chain_id);
CREATE INDEX IF NOT EXISTS idx_pde_nodes_status ON pde_nodes(status);
CREATE INDEX IF NOT EXISTS idx_pde_executions_node ON pde_executions(node_id);
CREATE INDEX IF NOT EXISTS idx_engine_sessions_milestone ON engine_sessions(milestone_id);
CREATE INDEX IF NOT EXISTS idx_stc_charts_milestone ON stc_charts(milestone_id);
CREATE INDEX IF NOT EXISTS idx_stc_charts_workspace ON stc_charts(workspace_id);
