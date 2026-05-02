import { Redis } from '@upstash/redis';
import { CeremonyPerspectives } from '@/lib/pde/ceremony-composer';
import { PDETreeNode } from '@/lib/pde/tree-reader';

/**
 * Redis Schema for Consumed PDE Trees
 *
 * Key: pde:consumed:<session_id>
 * Value: Consumed tree record with full lineage, artifacts, perspectives, gist URL
 *
 * TTL: 30 days (configurable)
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
});

export interface ConsumedTreeRecord {
  root_pde_id: string;
  session_id: string;
  tree_structure: any; // PDETreeNode (serialized)
  perspectives: CeremonyPerspectives;
  artifacts_summary: {
    total_count: number;
    by_pde: { [pde_id: string]: number };
  };
  consumed_at: string;
  mino_gist_url?: string | null;
}

/**
 * Persist a consumed PDE tree to Redis
 *
 * Also attempts to export perspectives to mino gist (best-effort).
 * If gist export fails, persists anyway with gist_url = null.
 */
export async function persistConsumedTree(
  redis_key: string,
  record: ConsumedTreeRecord
): Promise<string | null> {
  try {
    // Try to export perspectives to mino gist
    let mino_gist_url: string | null = null;
    try {
      mino_gist_url = await exportToMinoGist(record);
    } catch (e) {
      // Non-blocking: log but continue
      console.warn(`Mino gist export failed: ${(e as any).message}`);
    }

    // Persist to Redis with TTL (30 days)
    const recordToStore: ConsumedTreeRecord = {
      ...record,
      mino_gist_url,
    };

    const ttl_seconds = 30 * 24 * 60 * 60; // 30 days
    await redis.setex(redis_key, ttl_seconds, JSON.stringify(recordToStore));

    return mino_gist_url;
  } catch (error) {
    console.error(`Failed to persist consumed tree to Redis: ${(error as any).message}`);
    throw error;
  }
}

/**
 * Retrieve a consumed tree from Redis
 */
export async function getConsumedTree(redis_key: string): Promise<ConsumedTreeRecord | null> {
  try {
    const data = await redis.get(redis_key);
    if (!data) return null;
    return JSON.parse(data as string) as ConsumedTreeRecord;
  } catch (error) {
    console.error(`Failed to retrieve consumed tree from Redis: ${(error as any).message}`);
    return null;
  }
}

/**
 * Delete a consumed tree from Redis
 */
export async function deleteConsumedTree(redis_key: string): Promise<boolean> {
  try {
    const deleted = await redis.del(redis_key);
    return deleted > 0;
  } catch (error) {
    console.error(`Failed to delete consumed tree from Redis: ${(error as any).message}`);
    return false;
  }
}

/**
 * List all consumed trees (keys only)
 */
export async function listConsumedTrees(pattern: string = 'pde:consumed:*'): Promise<string[]> {
  try {
    const keys = await redis.keys(pattern);
    return keys;
  } catch (error) {
    console.error(`Failed to list consumed trees: ${(error as any).message}`);
    return [];
  }
}

/**
 * Export perspectives to mino gist
 * Returns gist URL on success, null if export fails
 *
 * Mino gist format (one gist per ceremony, with three files):
 * - engineer.md
 * - ceremony.md
 * - story.md
 *
 * Note: This is a placeholder. Actual mino integration depends on
 * jgwill/mia-code mino package.
 */
async function exportToMinoGist(record: ConsumedTreeRecord): Promise<string | null> {
  try {
    // TODO: Integrate with mino package to export perspectives as gist
    // This requires: jgwill/mia-code to export mino CLI/library
    // For now, placeholder that returns null

    console.debug(`Mino gist export stub: would export perspectives for session ${record.session_id}`);
    return null;
  } catch (error) {
    console.warn(`Mino export failed: ${(error as any).message}`);
    return null;
  }
}

/**
 * Schema: Consumed Tree Record (for documentation)
 *
 * Key: pde:consumed:<session_id>
 * Format: JSON string of ConsumedTreeRecord
 *
 * Example Key: pde:consumed:c42f6a3b-eb9d-4cad-8519-7d39eaf60a25
 *
 * Example Value:
 * {
 *   "root_pde_id": "1d3b9dec-0c8d-43dc-b477-f0a082b51bda",
 *   "session_id": "c42f6a3b-eb9d-4cad-8519-7d39eaf60a25",
 *   "tree_structure": { ... serialized PDETreeNode ... },
 *   "perspectives": {
 *     "engineer": "## Engineer View\n...",
 *     "ceremony": "## Ceremony View\n...",
 *     "story": "## Story View\n..."
 *   },
 *   "artifacts_summary": {
 *     "total_count": 42,
 *     "by_pde": {
 *       "2605021130--1d3b9dec...": 25,
 *       "2605021440--caee75fa...": 17
 *     }
 *   },
 *   "consumed_at": "2026-05-02T20:30:00Z",
 *   "mino_gist_url": "https://gist.github.com/..." | null
 * }
 */

/**
 * Milestone Closure Hook Integration
 *
 * When a milestone issue is closed (GitHub webhook), trigger:
 * 1. Fetch root PDE for that milestone
 * 2. Call POST /api/pde/consume with root PDE
 * 3. Retrieve from Redis
 * 4. Generate milestone closure report
 *
 * Hook Implementation (in .github-hooks/issues):
 * - Listen for action == "closed" on milestone issue
 * - Extract milestone number from issue
 * - Look up corresponding root PDE
 * - POST to /api/pde/consume
 * - Persist result to ceremony ledger
 */

export default {
  persistConsumedTree,
  getConsumedTree,
  deleteConsumedTree,
  listConsumedTrees,
};
