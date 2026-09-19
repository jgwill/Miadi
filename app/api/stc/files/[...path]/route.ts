import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Files API
 * Read/write STC markdown files in workspaces
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  resolveWorkspace,
  getSTCFile,
  writeSTCFile,
} from '@/lib/stc/workspace-resolver';
import {
  parseSTCFile,
  parseSTCGoalFile,
  parseSTCIssueFile,
  parseSTCKinFile,
  parseSTCMasteryFile,
  generateSTCTemplate,
  generateSTCGoalTemplate,
  generateSTCIssueTemplate,
  generateSTCKinTemplate,
  generateSTCMasteryTemplate,
} from '@/lib/stc/file-parser';

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

const VALID_FILES = ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md', 'STCKIN.md'];

/**
 * GET /api/stc/files/[owner]/[repo]/[filename]
 * Get STC file content, optionally parsed
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { path } = await context.params;
    
    if (!path || path.length < 2) {
      return NextResponse.json(
        { error: 'Invalid path. Expected: /api/stc/files/{owner}/{repo}[/{filename}]' },
        { status: 400 }
      );
    }

    const [owner, repo, filename] = path;
    const repository = `${owner}/${repo}`;
    const { searchParams } = new URL(request.url);
    const parsed = searchParams.get('parsed') === 'true';

    // Resolve workspace
    const resolved = resolveWorkspace(repository);
    if (!resolved) {
      return NextResponse.json(
        { error: 'Workspace not found', repository },
        { status: 404 }
      );
    }

    // If no filename, return all STC files status
    if (!filename) {
      const files: Record<string, any> = {};
      
      for (const file of VALID_FILES) {
        const content = getSTCFile(repository, file);
        files[file] = {
          exists: content !== null,
          content: content,
          parsed: parsed && content ? parseFileByName(file, content) : undefined,
        };
      }

      return NextResponse.json({
        success: true,
        repository,
        workspace: resolved.workspace,
        files,
      });
    }

    // Validate filename
    if (!VALID_FILES.includes(filename)) {
      return NextResponse.json(
        { error: `Invalid filename. Valid files: ${VALID_FILES.join(', ')}` },
        { status: 400 }
      );
    }

    const content = getSTCFile(repository, filename);
    
    if (content === null) {
      return NextResponse.json({
        success: false,
        repository,
        filename,
        exists: false,
        template: getTemplateByName(filename),
        message: 'File does not exist. Template provided for creation.',
      });
    }

    return NextResponse.json({
      success: true,
      repository,
      filename,
      exists: true,
      content,
      parsed: parsed ? parseFileByName(filename, content) : undefined,
    });
  } catch (error) {
    console.error('Error reading STC file:', error);
    return NextResponse.json(
      { error: 'Failed to read file' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/stc/files/[owner]/[repo]/[filename]
 * Write STC file content
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { path } = await context.params;
    
    if (!path || path.length !== 3) {
      return NextResponse.json(
        { error: 'Invalid path. Expected: /api/stc/files/{owner}/{repo}/{filename}' },
        { status: 400 }
      );
    }

    const [owner, repo, filename] = path;
    const repository = `${owner}/${repo}`;

    // Validate filename
    if (!VALID_FILES.includes(filename)) {
      return NextResponse.json(
        { error: `Invalid filename. Valid files: ${VALID_FILES.join(', ')}` },
        { status: 400 }
      );
    }

    const body = await request.json();
    const content = body.content;

    if (typeof content !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: content (string)' },
        { status: 400 }
      );
    }

    const written = writeSTCFile(repository, filename, content);
    
    if (!written) {
      return NextResponse.json(
        { error: 'Failed to write file. Workspace may not exist or is not configured for autoCreate.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      repository,
      filename,
      message: 'File written successfully',
    });
  } catch (error) {
    console.error('Error writing STC file:', error);
    return NextResponse.json(
      { error: 'Failed to write file' },
      { status: 500 }
    );
  }
}

function parseFileByName(filename: string, content: string): any {
  switch (filename) {
    case 'STC.md':
      return parseSTCFile(content);
    case 'STCGOAL.md':
      return parseSTCGoalFile(content);
    case 'STCISSUE.md':
      return parseSTCIssueFile(content);
    case 'STCKIN.md':
      return parseSTCKinFile(content);
    case 'STCMASTERY.md':
      return parseSTCMasteryFile(content);
    default:
      return null;
  }
}

function getTemplateByName(filename: string): string {
  switch (filename) {
    case 'STC.md':
      return generateSTCTemplate();
    case 'STCGOAL.md':
      return generateSTCGoalTemplate();
    case 'STCISSUE.md':
      return generateSTCIssueTemplate();
    case 'STCKIN.md':
      return generateSTCKinTemplate();
    case 'STCMASTERY.md':
      return generateSTCMasteryTemplate();
    default:
      return '';
  }
}
