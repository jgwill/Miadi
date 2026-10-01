import { ISSUE_CHARTS_SUFFIX } from '@/lib/stc/issue-charts';
import { requireApiAccess } from "@/lib/api-access"
/**
 * Raw JSONL Content API for STC Charts
 * GET: Read raw JSONL content for a workspace chart
 * PUT: Write raw JSONL content back (used after ChartEditor mutations)
 */
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { resolveWorkspace } from '@/lib/stc/workspace-resolver';
import { autoCommitChartChanges, isAutoCommitEnabled } from '@/lib/stc/chart-manager';
import { trace } from '@/lib/tracer';
import { chartFilePath } from '@/lib/stc/chart-files';

function getCoaiaDir(workspacePath: string): string {
  return path.join(workspacePath, '.coaia');
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const repository = searchParams.get('repository');
    const chartFile = searchParams.get('file');

    if (!repository) {
      return NextResponse.json({ error: 'Missing repository' }, { status: 400 });
    }

    const resolved = resolveWorkspace(repository);
    if (!resolved?.exists) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const coaiaDir = getCoaiaDir(resolved.workspace.localPath);
    if (!fs.existsSync(coaiaDir)) {
      return NextResponse.json({ success: true, files: [], content: '' });
    }

    // If specific file requested, return its content
    if (chartFile) {
      const filePath = chartFilePath(resolved.workspace.localPath, chartFile);
      if (!filePath) return NextResponse.json({ error: 'Invalid chart file' }, { status: 400 });
      if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      return NextResponse.json({ success: true, file: chartFile, content });
    }

    // Otherwise list all JSONL files with their content
    const files = fs.readdirSync(coaiaDir).filter(f => f.endsWith('.jsonl'));
    const result = files.flatMap(file => {
      const filePath = chartFilePath(resolved.workspace.localPath, file);
      return filePath ? [{ file, content: fs.readFileSync(filePath, 'utf-8') }] : [];
    });

    return NextResponse.json({ success: true, files: result });
  } catch (error) {
    return NextResponse.json({ error: `Failed: ${error}` }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();
    const { repository, file, content, commitMessage } = body;

    if (typeof repository !== 'string' || !repository || typeof file !== 'string' || !file || typeof content !== 'string' || !content) {
      return NextResponse.json({ error: 'Missing repository, file, or content' }, { status: 400 });
    }

    // The issue charts file has one writer, coaia-narrative's (lib/stc/issue-charts.ts),
    // which serialises its writes. A whole-file save from a browser's copy would undo
    // webhook writes made since that copy was read.
    if (file.endsWith(ISSUE_CHARTS_SUFFIX)) {
      return NextResponse.json({ error: `${file} is written only by the issue webhook; edit the issue on GitHub` }, { status: 409 });
    }

    const resolved = resolveWorkspace(repository);
    if (!resolved?.exists) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const coaiaDir = getCoaiaDir(resolved.workspace.localPath);
    if (!fs.existsSync(coaiaDir)) {
      fs.mkdirSync(coaiaDir, { recursive: true });
    }

    const filePath = chartFilePath(resolved.workspace.localPath, file);
    if (!filePath) return NextResponse.json({ error: 'Invalid chart file' }, { status: 400 });

    // Sanitize: strip empty-observation entity lines before writing
    const sanitized = content
      .split('\n')
      .filter((line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return false;
        try {
          const rec = JSON.parse(trimmed);
          if (rec.type === 'entity') {
            if (!rec.entityType || !rec.observations || rec.observations.length === 0) {
              trace('stc.jsonl.put.skippedInvalidRecord', { file, entityType: rec.entityType ?? null });
              return false;
            }
          }
          return true;
        } catch {
          return true; // preserve non-JSON lines
        }
      })
      .join('\n') + '\n';

    // Refuse a last-moment symlink at the destination as well. #657
    const fd = fs.openSync(filePath, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW, 0o600);
    try { fs.writeFileSync(fd, sanitized); } finally { fs.closeSync(fd); }

    // Auto-commit if enabled
    const shouldCommit = isAutoCommitEnabled(repository);
    if (shouldCommit) {
      autoCommitChartChanges(repository, commitMessage || '[coaia] Chart updated from UI');
    }

    return NextResponse.json({ success: true, autoCommitted: shouldCommit });
  } catch (error) {
    return NextResponse.json({ error: `Failed: ${error}` }, { status: 500 });
  }
}
