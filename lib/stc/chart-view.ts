/**
 * A chart memory as the /stc-config panel shows it, read through coaia-narrative's
 * contract (P5, jgwill/Miadi#679). The panel used to parse and rewrite the file in
 * the browser with a fork of the visualizer's parser and editor (lib/coaia, removed).
 * Now the server reads the file through the contract and the panel sends edits as
 * operations the writer applies (app/api/stc/chart-memory).
 *
 * Client components import only the types from this module.
 */

import { parseStore, getWork, getChildCharts, metaString, ENTITY_TYPES, type ParsedStore } from 'coaia-narrative/contract';
import { ISSUE_CHARTS_SUFFIX } from './issue-charts';

export interface ChartViewLines {
  name: string;
  observations: string[];
}

export interface ChartViewStep {
  /** The entity the writer edits: a flat step's name, or a telescoped chart's desired outcome. */
  name: string;
  title: string;
  completed: boolean;
  /** True when the step is a child chart no flat step stands for. */
  telescoped: boolean;
  /** The chart this step opened into, when it was telescoped. */
  childChartId?: string;
}

export interface ChartView {
  id: string;
  level: number;
  parentChart?: string;
  dueDate?: string;
  desiredOutcome?: ChartViewLines;
  currentReality?: ChartViewLines;
  actions: ChartViewStep[];
  narrativeBeats: ChartViewLines[];
  subChartIds: string[];
  github?: { owner: string; repo: string; number: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface ChartMemoryView {
  file: string;
  /** False for a file another writer owns; readOnlyReason says which and where to edit. */
  editable: boolean;
  readOnlyReason?: string;
  charts: ChartView[];
  rootChartIds: string[];
  /** Lines the contract could not read as records. */
  skipped: number;
}

const chartIdOf = (s: ParsedStore, name: string) => metaString(s.entities.get(name), 'chartId') ?? name.replace(/_chart$/, '');

export function readOnlyReason(file: string): string | undefined {
  if (file.endsWith(ISSUE_CHARTS_SUFFIX)) {
    return 'These charts are kept by the issue webhook: each records one GitHub issue. Edit the issue on GitHub.';
  }
  return undefined;
}

export function chartMemoryView(file: string, raw: string): ChartMemoryView {
  const s = parseStore(raw);
  const charts: ChartView[] = [];
  for (const e of s.entities.values()) {
    if (e.entityType !== ENTITY_TYPES.chart) continue;
    const id = chartIdOf(s, e.name);
    const outcome = s.entities.get(`${id}_desired_outcome`);
    const reality = s.entities.get(`${id}_current_reality`);
    const gh = (e.metadata as { github?: { issue?: { owner?: string; repo?: string; number?: number } } } | undefined)?.github?.issue;
    charts.push({
      id,
      level: Number((e.metadata as { level?: number } | undefined)?.level ?? 0),
      parentChart: metaString(e, 'parentChart'),
      dueDate: metaString(e, 'dueDate'),
      desiredOutcome: outcome ? { name: outcome.name, observations: outcome.observations ?? [] } : undefined,
      currentReality: reality ? { name: reality.name, observations: reality.observations ?? [] } : undefined,
      actions: getWork(s, id).map(w => ({
        name: w.telescoped ? `${w.id}_desired_outcome` : w.id,
        title: w.title,
        completed: w.completed,
        telescoped: w.telescoped,
        ...(w.telescoped ? { childChartId: w.id } : w.childChartId ? { childChartId: w.childChartId } : {}),
      })),
      narrativeBeats: [...s.entities.values()]
        .filter(b => b.entityType === ENTITY_TYPES.narrativeBeat && metaString(b, 'chartId') === id)
        .map(b => ({ name: b.name, observations: b.observations ?? [] })),
      subChartIds: getChildCharts(s, id).map(c => chartIdOf(s, c.name)),
      ...(gh?.owner && gh.repo && gh.number ? { github: { owner: gh.owner, repo: gh.repo, number: gh.number } } : {}),
      createdAt: metaString(e, 'createdAt'),
      updatedAt: metaString(e, 'updatedAt'),
    });
  }
  const ids = new Set(charts.map(c => c.id));
  const reason = readOnlyReason(file);
  return {
    file,
    editable: !reason,
    ...(reason ? { readOnlyReason: reason } : {}),
    charts,
    rootChartIds: charts.filter(c => !c.parentChart || !ids.has(c.parentChart)).map(c => c.id),
    skipped: s.skipped,
  };
}
