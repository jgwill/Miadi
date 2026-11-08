import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Workspaces API
 * CRUD operations for workspace mappings
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  listWorkspaces,
  upsertWorkspace,
  deleteWorkspace,
  resolveWorkspace,
  STCWorkspace,
} from '@/lib/stc/workspace-resolver';

/**
 * GET /api/stc/workspaces - List all workspaces or resolve one
 * Query params:
 *   - repository: Resolve specific repository
 */
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const repository = searchParams.get('repository');

    if (repository) {
      // Resolve specific workspace
      const resolved = resolveWorkspace(repository);
      if (!resolved) {
        return NextResponse.json(
          { error: 'Workspace not found', repository },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        workspace: resolved.workspace,
        exists: resolved.exists,
        stcFiles: resolved.stcFilesStatus,
      });
    }

    // List all workspaces
    const workspaces = listWorkspaces();
    return NextResponse.json({
      success: true,
      count: workspaces.length,
      workspaces,
    });
  } catch (error) {
    console.error('Error listing workspaces:', error);
    return NextResponse.json(
      { error: 'Failed to list workspaces' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/stc/workspaces - Create or update workspace
 */
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();

    // Validate required fields
    if (!body.repository || !body.localPath) {
      return NextResponse.json(
        { error: 'Missing required fields: repository, localPath' },
        { status: 400 }
      );
    }

    const workspace: STCWorkspace = {
      id: body.id || generateWorkspaceId(body.repository),
      repository: body.repository,
      localPath: body.localPath,
      description: body.description || '',
      stcFiles: body.stcFiles || {
        enabled: true,
        files: ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md', 'STCKIN.md'],
        autoCreate: false,
      },
      bots: body.bots || {
        stcgoal: { enabled: true, autoSync: false },
        stcissue: { enabled: true, autoSync: false },
        stcmastery: { enabled: true, autoSync: false },
        stckin: { enabled: true, autoSync: false },
      },
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const saved = upsertWorkspace(workspace);
    
    return NextResponse.json({
      success: true,
      workspace: saved,
      message: 'Workspace saved successfully',
    });
  } catch (error) {
    console.error('Error saving workspace:', error);
    return NextResponse.json(
      { error: 'Failed to save workspace' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/stc/workspaces - Delete workspace
 * Query params:
 *   - id: Workspace ID or repository name
 */
export async function DELETE(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Missing required parameter: id' },
        { status: 400 }
      );
    }

    const deleted = deleteWorkspace(id);
    
    if (!deleted) {
      return NextResponse.json(
        { error: 'Workspace not found', id },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Workspace deleted successfully',
      id,
    });
  } catch (error) {
    console.error('Error deleting workspace:', error);
    return NextResponse.json(
      { error: 'Failed to delete workspace' },
      { status: 500 }
    );
  }
}

function generateWorkspaceId(repository: string): string {
  return repository.replace('/', '-').toLowerCase();
}
