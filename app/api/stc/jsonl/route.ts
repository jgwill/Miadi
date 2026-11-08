import { requireApiAccess } from "@/lib/api-access"
/**
 * Raw JSONL Content API for STC Charts
 * GET: Read raw JSONL content for a workspace chart.
 * The PUT that wrote a whole file back from the browser is gone (P5,
 * jgwill/Miadi#679): the /stc-config panel edits through
 * app/api/stc/chart-memory, which applies each change with coaia-narrative's writer.
 */
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { resolveWorkspace } from '@/lib/stc/workspace-resolver';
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
