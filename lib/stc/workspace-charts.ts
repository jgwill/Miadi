/**
 * A checkout's chart memories (.coaia/*.jsonl), read through coaia-narrative's
 * contract and written through its writer. Serves the /api/stc/charts actions
 * (the milestone hooks, @miadi/code's workspace client, the stc-monitor page).
 *
 * This replaced lib/stc/chart-manager.ts (P4, jgwill/Miadi#679), which parsed and
 * rewrote the files by hand: whole-file writes that raced the webhook's, step
 * names reused after a delete, telescoping under whichever chart came first, and
 * "[ISO] ..." lines that made every chart it touched read as an event log. The
 * function names and result shapes are kept, so the API answers as it did.
 *
 * Which chart: a request names the file (`chartName`, default `<owner>-<repo>`)
 * and may name the chart (`chartId`). Without a chartId the file's one root chart
 * is used; a file with several roots is refused rather than written at random.
 * Writes to one file queue with the webhook's (serialised, ./issue-charts).
 */

import fs from 'fs';
import { KnowledgeGraphManager, recordable } from 'coaia-narrative/writer';
import { parseStore, getWork, metaString, ENTITY_TYPES, type ParsedStore, type StoreEntity } from 'coaia-narrative/contract';
import { resolveWorkspace } from './workspace-resolver';
import { chartFilePath } from './chart-files';
import { serialised } from './issue-charts';
import { getCoaiaDir } from './chart-commit';
import { toPerspectiveValues } from '../perspective';

export interface WorkspaceChart {
  chartId: string;
  filePath: string;
  desiredOutcome?: string;
  currentReality?: string;
  actionCount: number;
  lastUpdated: string;
}

export interface ChartRecord {
  type: 'entity' | 'relation';
  name?: string;
  entityType?: string;
  observations?: string[];
  metadata?: Record<string, unknown>;
  from?: string;
  to?: string;
  relationType?: string;
}

export interface FullWorkspaceChart {
  chartId: string;
  repository: string;
  chartEntity?: ChartRecord;
  desiredOutcome?: ChartRecord;
  currentReality?: ChartRecord;
  actions: ChartRecord[];
  narrativeBeats: ChartRecord[];
  relations: ChartRecord[];
}

type Result<T = {}> = ({ success: true } & T) | { success: false; error: string };

const DAY_MS = 24 * 3600 * 1000;
const today = () => new Date().toISOString().slice(0, 10);
const chartIdOf = (e: StoreEntity) => metaString(e, 'chartId') ?? e.name.replace(/_chart$/, '');
const asRecord = (e?: StoreEntity): ChartRecord | undefined =>
  e && { type: 'entity', name: e.name, entityType: e.entityType, observations: e.observations ?? [], metadata: e.metadata ?? {} };
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The checkout's path and the chart file a request names. */
function locate(repository: string, chartName?: string, create = false):
  { localPath: string; chartPath: string } | { error: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) return { error: 'Workspace not found' };
  const localPath = resolved.workspace.localPath;
  const coaiaDir = getCoaiaDir(localPath);
  if (!fs.existsSync(coaiaDir)) {
    if (!create) return { error: 'Chart not found' };
    fs.mkdirSync(coaiaDir, { recursive: true });
  }
  const chartPath = chartFilePath(localPath, `${chartName || repository.replace('/', '-')}.jsonl`);
  if (!chartPath) return { error: 'Invalid chart name' };
  return { localPath, chartPath };
}

function readStore(chartPath: string): ParsedStore | null {
  return fs.existsSync(chartPath) ? parseStore(fs.readFileSync(chartPath, 'utf-8')) : null;
}

const chartsIn = (s: ParsedStore) => [...s.entities.values()].filter(e => e.entityType === ENTITY_TYPES.chart);

function rootsIn(s: ParsedStore): StoreEntity[] {
  const ids = new Set(chartsIn(s).map(chartIdOf));
  return chartsIn(s).filter(c => {
    const parent = metaString(c, 'parentChart');
    return !parent || !ids.has(parent);
  });
}

/** The chart a write is about: the one named, or the file's single root chart. */
function pickChart(s: ParsedStore, chartId?: string): { chartId: string } | { error: string } {
  if (chartId) {
    return chartsIn(s).some(c => chartIdOf(c) === chartId) ? { chartId } : { error: `Chart ${chartId} not found` };
  }
  const roots = rootsIn(s);
  if (roots.length === 1) return { chartId: chartIdOf(roots[0]) };
  if (roots.length === 0) return { error: 'Chart not found' };
  return {
    error:
      `refusing to write: ${roots.length} charts in this store and no chartId given. ` +
      `Pass chartId to name which chart you mean — picking one silently is how an unrelated chart gets overwritten.`,
  };
}

/** Run one write against a chart file, queued with every other write to it. */
async function write<T>(
  repository: string,
  chartName: string | undefined,
  work: (m: KnowledgeGraphManager, chartPath: string) => Promise<Result<T>>,
  create = false,
): Promise<Result<T>> {
  const at = locate(repository, chartName, create);
  if ('error' in at) return { success: false, error: at.error };
  try {
    return await serialised(at.chartPath, () => work(new KnowledgeGraphManager(at.chartPath), at.chartPath));
  } catch (error) {
    return { success: false, error: message(error) };
  }
}

/** A write to the named chart, or the file's root chart, creating the file's chart when there is none. */
async function writeToChart<T>(
  repository: string,
  chartName: string | undefined,
  chartId: string | undefined,
  work: (m: KnowledgeGraphManager, chartId: string) => Promise<Result<T>>,
  initIfMissing = false,
): Promise<Result<T>> {
  return write<T>(repository, chartName, async (m, chartPath) => {
    let store = readStore(chartPath);
    if ((!store || chartsIn(store).length === 0) && initIfMissing) {
      await createChart(m, repository, {});
      store = readStore(chartPath);
    }
    if (!store) return { success: false, error: 'Chart not found' };
    const picked = pickChart(store, chartId);
    if ('error' in picked) return { success: false, error: picked.error };
    return work(m, picked.chartId);
  }, initIfMissing);
}

async function createChart(
  m: KnowledgeGraphManager,
  repository: string,
  options: { desiredOutcome?: string; currentReality?: string },
): Promise<string> {
  const { chartId } = await m.createStructuralTensionChart(
    recordable(options.desiredOutcome || `Successful development and collaboration on ${repository}`),
    recordable(options.currentReality || 'Repository initialized with STC bot integration'),
    new Date(Date.now() + 30 * DAY_MS).toISOString(),
    [],
    undefined,
    undefined,
    { orientation: 'flag' },
  );
  return chartId;
}

export async function initializeWorkspaceChart(
  repository: string,
  options?: { chartName?: string; desiredOutcome?: string; currentReality?: string },
): Promise<{ success: boolean; chartPath: string; error?: string }> {
  let path = '';
  const result = await write<{ chartPath: string; error?: string }>(repository, options?.chartName, async (m, chartPath) => {
    path = chartPath;
    const store = readStore(chartPath);
    if (store && chartsIn(store).length > 0) return { success: true, chartPath, error: 'Chart already exists' };
    await createChart(m, repository, options ?? {});
    return { success: true, chartPath };
  }, true);
  return result.success ? result : { success: false, chartPath: path, error: result.error };
}

export async function addChartObservation(
  repository: string,
  observation: string,
  chartName?: string,
  chartId?: string,
): Promise<Result> {
  return writeToChart(repository, chartName, chartId, async (m, id) => {
    await m.updateCurrentReality(id, [`${today()}: ${recordable(observation)}`]);
    return { success: true };
  }, true);
}

export async function addChartActionStep(
  repository: string,
  actionTitle: string,
  options?: { chartName?: string; dueDate?: string; currentReality?: string; chartId?: string },
): Promise<Result<{ actionId: string }>> {
  return writeToChart(repository, options?.chartName, options?.chartId, async (m, id) => {
    const actionId = await m.appendActionStep(id, recordable(actionTitle), options?.dueDate ? { dueDate: options.dueDate } : {});
    return { success: true, actionId };
  }, true);
}

export async function addChartNarrativeBeat(
  repository: string,
  beatData: {
    title: string;
    act: number;
    type_dramatic: string;
    description: string;
    /** Perspectives that read this beat: engineer, ceremony, story_engine. */
    perspective_types?: string[];
    /** @deprecated accepted alias of perspective_types (jgwill/Miadi#676) */
    universes?: string[];
    lessons?: string[];
  },
  chartName?: string,
  chartId?: string,
): Promise<Result<{ beatId: string }>> {
  return writeToChart(repository, chartName, chartId, async (m, id) => {
    const requested = toPerspectiveValues(beatData.perspective_types ?? beatData.universes);
    const { beatName } = await m.createNarrativeBeat(
      id,
      recordable(beatData.title),
      Number(beatData.act),
      recordable(beatData.type_dramatic),
      requested.length > 0 ? requested : ['engineer'],
      recordable(beatData.description),
      recordable(beatData.description),
      (beatData.lessons ?? []).map(l => recordable(String(l))),
    );
    return { success: true, beatId: beatName };
  }, true);
}

export async function updateChartDesiredOutcome(repository: string, text: string, chartName?: string, chartId?: string): Promise<Result> {
  return writeToChart(repository, chartName, chartId, async (m, id) => {
    await m.updateDesiredOutcome(id, recordable(text));
    return { success: true };
  });
}

export async function updateChartCurrentReality(repository: string, index: number, text: string, chartName?: string, chartId?: string): Promise<Result> {
  return writeToChart(repository, chartName, chartId, async (m, id) => {
    try {
      await m.replaceObservation(`${id}_current_reality`, Number(index), recordable(text));
    } catch {
      return { success: false, error: 'Invalid observation index' };
    }
    return { success: true };
  });
}

export async function deleteChartCurrentReality(repository: string, index: number, chartName?: string, chartId?: string): Promise<Result> {
  return writeToChart(repository, chartName, chartId, async (m, id) => {
    const graph = await m.readGraph();
    const line = graph.entities.find(e => e.name === `${id}_current_reality`)?.observations[Number(index)];
    if (line === undefined) return { success: false, error: 'Invalid observation index' };
    await m.deleteObservations([{ entityName: `${id}_current_reality`, observations: [line] }]);
    return { success: true };
  });
}

/** The step an action id names: a flat step, or a telescoped chart's desired outcome. */
async function stepIn(m: KnowledgeGraphManager, actionId: string) {
  const graph = await m.readGraph();
  return graph.entities.find(e => e.name === actionId && (e.entityType === 'action_step' || e.entityType === 'desired_outcome'));
}

export async function updateChartActionStep(repository: string, actionId: string, text: string, chartName?: string): Promise<Result> {
  return write(repository, chartName, async m => {
    if (!(await stepIn(m, actionId))) return { success: false, error: 'Action step not found' };
    await m.updateActionStepTitle(actionId, recordable(text));
    return { success: true };
  });
}

export async function deleteChartActionStep(repository: string, actionId: string, chartName?: string): Promise<Result> {
  return write(repository, chartName, async m => {
    const step = await stepIn(m, actionId);
    if (!step || step.entityType !== 'action_step') return { success: false, error: 'Action step not found' };
    await m.deleteEntities([actionId]);
    return { success: true };
  });
}

/** Mark a step complete: the same writer call toggle-action makes, never undoing a completion. */
export async function completeChartActionStep(repository: string, actionId: string, chartName?: string): Promise<Result<{ completed: boolean }>> {
  return write<{ completed: boolean }>(repository, chartName, async m => {
    if (!(await stepIn(m, actionId))) return { success: false, error: 'Action step not found' };
    await m.setActionStepCompletion(actionId, true);
    return { success: true, completed: true };
  });
}

export async function toggleChartActionStep(repository: string, actionId: string, chartName?: string): Promise<Result<{ completed: boolean }>> {
  return write<{ completed: boolean }>(repository, chartName, async m => {
    const step = await stepIn(m, actionId);
    if (!step) return { success: false, error: 'Action step not found' };
    const completed = (step.metadata as { completionStatus?: boolean } | undefined)?.completionStatus !== true;
    await m.setActionStepCompletion(actionId, completed);
    return { success: true, completed };
  });
}

export async function telescopeChartActionStep(
  repository: string,
  actionId: string,
  currentReality: string,
  chartName?: string,
): Promise<Result<{ newChartId: string }>> {
  return write<{ newChartId: string }>(repository, chartName, async m => {
    const step = await stepIn(m, actionId);
    if (!step || step.entityType !== 'action_step') return { success: false, error: 'Action step not found' };
    const { chartId } = await m.telescopeActionStep(actionId, recordable(currentReality || 'Starting work on this action step'));
    return { success: true, newChartId: chartId };
  });
}

// ─── Reads ─────────────────────────────────────────────

function chartFiles(repository: string): string[] {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) return [];
  const dir = getCoaiaDir(resolved.workspace.localPath);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.jsonl') && chartFilePath(resolved.workspace.localPath, f))
    .map(f => f.replace(/\.jsonl$/, ''));
}

/** The chart a read shows for a file: its first root chart. */
function shownChart(s: ParsedStore): StoreEntity | undefined {
  return rootsIn(s)[0] ?? chartsIn(s)[0];
}

export function getWorkspaceChart(repository: string, chartName?: string): WorkspaceChart | null {
  const at = locate(repository, chartName);
  if ('error' in at) return null;
  const s = readStore(at.chartPath);
  const chart = s && shownChart(s);
  if (!s || !chart) return null;
  const id = chartIdOf(chart);
  return {
    chartId: id,
    filePath: at.chartPath,
    desiredOutcome: s.entities.get(`${id}_desired_outcome`)?.observations?.[0],
    currentReality: s.entities.get(`${id}_current_reality`)?.observations?.slice(-1)[0],
    actionCount: getWork(s, id).length,
    lastUpdated: metaString(chart, 'updatedAt') || new Date().toISOString(),
  };
}

export function listWorkspaceCharts(repository: string): WorkspaceChart[] {
  return chartFiles(repository).flatMap(name => getWorkspaceChart(repository, name) ?? []);
}

export function getFullWorkspaceChart(repository: string, chartName?: string): FullWorkspaceChart | null {
  const at = locate(repository, chartName);
  if ('error' in at) return null;
  const s = readStore(at.chartPath);
  const chart = s && shownChart(s);
  if (!s || !chart) return null;
  const id = chartIdOf(chart);
  return {
    chartId: id,
    repository,
    chartEntity: asRecord(chart),
    desiredOutcome: asRecord(s.entities.get(`${id}_desired_outcome`)),
    currentReality: asRecord(s.entities.get(`${id}_current_reality`)),
    // This chart's work as the contract counts it: flat steps, and child charts no step stands for.
    actions: getWork(s, id).flatMap(w => asRecord(w.telescoped ? s.entities.get(`${w.id}_desired_outcome`) ?? w.entity : w.entity) ?? []),
    narrativeBeats: [...s.entities.values()]
      .filter(e => e.entityType === ENTITY_TYPES.narrativeBeat && metaString(e, 'chartId') === id)
      .flatMap(e => asRecord(e) ?? []),
    relations: s.relations.map(r => ({ type: 'relation' as const, from: r.from, to: r.to, relationType: r.relationType, metadata: r.metadata ?? {} })),
  };
}

export function listFullWorkspaceCharts(repository: string): FullWorkspaceChart[] {
  return chartFiles(repository).flatMap(name => getFullWorkspaceChart(repository, name) ?? []);
}

// ─── STC files ─────────────────────────────────────────

/**
 * Read the checkout's STCGOAL.md and STCISSUE.md and record their stated desired
 * outcome and current reality as lines on the checkout's chart.
 */
export async function syncSTCFilesToChart(repository: string): Promise<{ success: boolean; synced: string[]; error?: string }> {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) return { success: false, synced: [], error: 'Workspace not found' };
  const synced: string[] = [];
  for (const stcFile of ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md']) {
    const filePath = `${resolved.workspace.localPath}/${stcFile}`;
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const sections: Record<string, string> = {};
      const sectionRegex = /^###?\s+(.+?)\s*\n([\s\S]*?)(?=^###?\s+|\Z)/gm;
      let match;
      while ((match = sectionRegex.exec(content)) !== null) {
        sections[match[1].trim().toLowerCase()] = match[2].trim();
      }
      if (stcFile === 'STCGOAL.md' && sections['desired outcome']) {
        await addChartObservation(repository, `[STCGOAL.md] ${sections['desired outcome'].substring(0, 200)}`);
      }
      if (stcFile === 'STCISSUE.md' && sections['current reality']) {
        await addChartObservation(repository, `[STCISSUE.md] ${sections['current reality'].substring(0, 200)}`);
      }
      synced.push(stcFile);
    } catch (err) {
      console.error(`Failed to sync ${stcFile}:`, err);
    }
  }
  return { success: true, synced };
}
