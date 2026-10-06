/**
 * The /stc-config panel's charts, read through coaia-narrative's contract and
 * changed through its writer (P5, jgwill/Miadi#679).
 *
 * GET  ?repository=<owner/repo>[&file=<name>.jsonl]
 *      The checkout's chart memories, and one of them as a view (lib/stc/chart-view.ts).
 * POST { repository, file, op, ... }
 *      One edit, applied by KnowledgeGraphManager and serialised per file with the
 *      webhook's writes, then the file's view again. The panel never sends a file.
 *
 * The issue charts file is read-only here: each of its charts records a GitHub
 * issue, and the issue is where it changes. /stc-config stays editable until
 * Asterion's project page shows the checkout's path, STC files and bots (T4's D3).
 */

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { KnowledgeGraphManager } from 'coaia-narrative/writer';
import { requireApiAccess } from '@/lib/api-access';
import { resolveWorkspace } from '@/lib/stc/workspace-resolver';
import { chartFilePath } from '@/lib/stc/chart-files';
import { serialised } from '@/lib/stc/issue-charts';
import { chartMemoryView, readOnlyReason } from '@/lib/stc/chart-view';
import { autoCommitChartChanges, isAutoCommitEnabled } from '@/lib/stc/chart-manager';

type Op =
  | { op: 'create-chart'; desiredOutcome: string; currentReality: string }
  | { op: 'update-desired-outcome'; chartId: string; text: string }
  | { op: 'add-observation'; chartId: string; text: string }
  | { op: 'update-observation'; chartId: string; index: number; text: string }
  | { op: 'delete-observation'; chartId: string; index: number }
  | { op: 'add-action'; chartId: string; title: string }
  | { op: 'update-action'; step: string; title: string }
  | { op: 'set-action-completion'; step: string; complete: boolean }
  | { op: 'delete-action'; chartId: string; step: string }
  | { op: 'telescope-action'; step: string; currentReality?: string };

const OPS = new Set<Op['op']>([
  'create-chart', 'update-desired-outcome', 'add-observation', 'update-observation', 'delete-observation',
  'add-action', 'update-action', 'set-action-completion', 'delete-action', 'telescope-action',
]);

function checkout(repository: unknown) {
  if (typeof repository !== 'string' || !repository.includes('/')) return null;
  const resolved = resolveWorkspace(repository);
  return resolved?.exists ? resolved.workspace.localPath : null;
}

function listFiles(localPath: string): string[] {
  const dir = path.join(localPath, '.coaia');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.jsonl') && chartFilePath(localPath, f)).sort();
}

function viewOf(localPath: string, file: string) {
  const target = chartFilePath(localPath, file);
  if (!target) return null;
  return chartMemoryView(file, fs.existsSync(target) ? fs.readFileSync(target, 'utf-8') : '');
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const repository = searchParams.get('repository');
  const localPath = checkout(repository);
  if (!localPath) return NextResponse.json({ error: 'No checkout for that repository' }, { status: 404 });
  const files = listFiles(localPath);
  const file = searchParams.get('file') || files[0];
  const view = file ? viewOf(localPath, file) : null;
  if (file && !view) return NextResponse.json({ error: 'Invalid chart file' }, { status: 400 });
  return NextResponse.json({
    success: true,
    files: files.map(f => ({ file: f, editable: !readOnlyReason(f) })),
    view,
  });
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send JSON' }, { status: 400 });
  }
  const repository = body.repository as string;
  const localPath = checkout(repository);
  if (!localPath) return NextResponse.json({ error: 'No checkout for that repository' }, { status: 404 });
  const op = body as unknown as Op;
  if (!OPS.has(op.op)) return NextResponse.json({ error: `Unknown op; one of ${[...OPS].join(', ')}` }, { status: 400 });

  // A new chart goes to the checkout's own chart memory unless a file is named.
  const file = text(body.file) || `${repository.replace('/', '-')}.jsonl`;
  const reason = readOnlyReason(file);
  if (reason) return NextResponse.json({ error: reason }, { status: 409 });
  fs.mkdirSync(path.join(localPath, '.coaia'), { recursive: true });
  const target = chartFilePath(localPath, file);
  if (!target) return NextResponse.json({ error: 'Invalid chart file' }, { status: 400 });

  try {
    const result = await serialised(target, async () => {
      const m = new KnowledgeGraphManager(target);
      const day = new Date().toISOString().slice(0, 10);
      switch (op.op) {
        case 'create-chart': {
          const { chartId } = await m.createStructuralTensionChart(
            text(op.desiredOutcome), text(op.currentReality) || 'Not yet assessed',
            new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(), [], undefined, undefined, { orientation: 'flag' });
          return { chartId, message: 'Chart created' };
        }
        case 'update-desired-outcome':
          await m.updateDesiredOutcome(op.chartId, text(op.text));
          return { message: 'Desired outcome updated' };
        case 'add-observation':
          await m.updateCurrentReality(op.chartId, [`${day}: ${text(op.text)}`]);
          return { message: 'Observation added' };
        case 'update-observation':
          await m.replaceObservation(`${op.chartId}_current_reality`, Number(op.index), text(op.text));
          return { message: 'Current reality updated' };
        case 'delete-observation': {
          const g = await m.readGraph();
          const line = g.entities.find(e => e.name === `${op.chartId}_current_reality`)?.observations[Number(op.index)];
          if (line === undefined) throw new Error(`No observation ${op.index}`);
          await m.deleteObservations([{ entityName: `${op.chartId}_current_reality`, observations: [line] }]);
          return { message: 'Observation deleted' };
        }
        case 'add-action': {
          const name = await m.appendActionStep(op.chartId, text(op.title));
          return { step: name, message: `Action added: ${text(op.title).slice(0, 50)}` };
        }
        case 'update-action':
          await m.updateActionStepTitle(op.step, text(op.title));
          return { message: 'Action step updated' };
        case 'set-action-completion':
          await m.setActionStepCompletion(op.step, op.complete === true);
          return { message: op.complete ? 'Action completed' : 'Action reopened' };
        case 'delete-action': {
          const g = await m.readGraph();
          const step = g.entities.find(e => e.name === op.step);
          if (!step) throw new Error(`Action step ${op.step} not found`);
          if (step.entityType === 'desired_outcome') await m.removeActionStep(op.chartId, op.step);
          else await m.deleteEntities([op.step]);
          return { message: 'Action step deleted' };
        }
        case 'telescope-action': {
          const { chartId } = await m.telescopeActionStep(op.step, text(op.currentReality) || 'Not yet assessed');
          return { chartId, message: 'Sub-chart created via telescope' };
        }
      }
    });
    const autoCommitted = isAutoCommitEnabled(repository);
    if (autoCommitted) autoCommitChartChanges(repository, `[coaia] ${result.message}`);
    return NextResponse.json({ success: true, ...result, autoCommitted, view: viewOf(localPath, file) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 422 });
  }
}
