import { NextRequest, NextResponse } from 'next/server';
import { readTreeAuto, validateTree, walkTree, harvestArtifacts } from '@/lib/pde/tree-reader';
import { composeCeremonyPerspectives } from '@/lib/pde/ceremony-composer';
import { persistConsumedTree, getConsumedTree } from '@/lib/pde/redis-schema';
import { getFsDecomposition } from '@/lib/pde/fs-store';
import { requireApiAccess } from '@/lib/api-access';

/**
 * POST /api/pde/consume
 *
 * Consume a PDE tree: read, validate, harvest artifacts, compose ceremony perspectives, persist to Redis.
 *
 * Request Body:
 * {
 *   "pde_id": "caee75fa-bc79-4d6b-8cab-5accbbd15c5f" | "2605021440--caee75fa...",
 *   "folder_path": ".pde/2605021130--1d3b9dec.../2605021440--caee75fa.../",
 *   "base_dir": ".pde" (optional)
 * }
 *
 * Response (Success):
 * {
 *   "success": true,
 *   "root_pde_id": "1d3b9dec-...",
 *   "session_id": "c42f6a3b-...",
 *   "perspectives": {
 *     "engineer": "## Engineer View\n...",
 *     "ceremony": "## Ceremony View\n...",
 *     "story": "## Story View\n..."
 *   },
 *   "artifacts_count": 42,
 *   "redis_key": "pde:consumed:c42f6a3b-...",
 *   "mino_gist_url": "https://gist.github.com/..." | null
 * }
 *
 * Response (Error):
 * {
 *   "success": false,
 *   "error": "Error message"
 * }
 */

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    // Parse request body
    const body = await request.json();
    const { pde_id, folder_path, base_dir = '.pde' } = body;

    if (!pde_id && !folder_path) {
      return NextResponse.json(
        { success: false, error: 'Missing pde_id or folder_path' },
        { status: 400 }
      );
    }

    // Determine search path. A bare uuid is resolved through the filesystem
    // store first, so records in chronicle episodes and other workspaces are
    // reachable (readTreeAuto alone only searched <cwd>/.pde).
    let searchPath: string = folder_path || pde_id;
    let workspace: string | null = null;
    if (!folder_path && pde_id) {
      const known = await getFsDecomposition(String(pde_id));
      if (known) {
        searchPath = known.folderPath;
        workspace = known.workspace;
      }
    }

    // 1. Read the PDE tree
    const tree = await readTreeAuto(searchPath, base_dir);

    // 2. Validate lineage
    const validation = validateTree(tree);
    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid PDE tree: ${validation.errors.join('; ')}`,
        },
        { status: 422 }
      );
    }

    // 3. Harvest all artifacts across the tree
    const allArtifacts: { [pde_id: string]: Array<any> } = {};
    await walkTree(tree, async node => {
      const artifacts = await harvestArtifacts(node.folder_path);
      allArtifacts[node.pde_id] = artifacts;
    });

    // 4. Compose ceremony perspectives (Engineer/Ceremony/Story)
    const perspectives = await composeCeremonyPerspectives(tree, allArtifacts);

    // 5. Persist to Redis
    const redis_key = `pde:consumed:${tree.session_id}`;
    const mino_gist_url = await persistConsumedTree(redis_key, {
      root_pde_id: tree.root_pde_id,
      session_id: tree.session_id,
      tree_structure: tree,
      perspectives,
      artifacts_summary: {
        total_count: Object.values(allArtifacts).reduce((sum, arr) => sum + arr.length, 0),
        by_pde: Object.fromEntries(
          Object.entries(allArtifacts).map(([id, artifacts]) => [
            id,
            artifacts.length,
          ])
        ),
      },
      consumed_at: new Date().toISOString(),
    });

    // 6. Return perspectives and metadata
    return NextResponse.json({
      success: true,
      root_pde_id: tree.root_pde_id,
      session_id: tree.session_id,
      folderPath: tree.folder_path,
      workspace,
      perspectives,
      artifacts_count: Object.values(allArtifacts).reduce((sum, arr) => sum + arr.length, 0),
      redis_key,
      mino_gist_url,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('PDE consume error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/**
 * GET /api/pde/consume?session_id=<uuid>
 *
 * Retrieve a previously consumed PDE tree from Redis.
 */
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const session_id = searchParams.get('session_id');

    if (!session_id) {
      return NextResponse.json(
        { success: false, error: 'Missing session_id parameter' },
        { status: 400 }
      );
    }

    const redis_key = `pde:consumed:${session_id}`;
    const record = await getConsumedTree(redis_key);

    if (!record) {
      return NextResponse.json(
        { success: false, error: `No consumed tree found for session ${session_id}` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      ...record,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('PDE consume GET error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
