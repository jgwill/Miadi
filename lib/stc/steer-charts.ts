/**
 * The chart a steer hands its seat (P3, jgwill/Miadi#679).
 *
 * A steer on an issue gets that issue's own chart, in the repository's issue
 * charts file (noteSteerOnIssueChart in ./issue-charts), so the chart id a seat is
 * given is the chart Asterion shows for that issue. A steer on anything else (a
 * pull request, a commit, a bare mention) keeps a chart of its own in
 * `.coaia/steer-<bot>-<subject>.jsonl`, now written through coaia-narrative's
 * manager instead of by hand.
 */

import path from 'path';
import fs from 'fs';
import { KnowledgeGraphManager, recordable } from 'coaia-narrative/writer';
import { resolveWorkspace } from './workspace-resolver';
import { noteSteerOnIssueChart } from './issue-charts';

export interface SteerChartInput {
  bot: string;
  /** issue-12, pr-4, commit-2b3091e, or a mention id: names the steer file. */
  discriminator: string;
  issueNumber?: number | null;
  issueTitle?: string;
  commentBody?: string;
  eventType?: string;
  author?: string;
  seat?: string | null;
}

export interface SteerChart {
  chartId: string;
  chartPath: string;
  created: boolean;
}

export async function chartForSteer(repository: string, input: SteerChartInput): Promise<SteerChart | null> {
  if (input.issueNumber && Number.isInteger(input.issueNumber) && input.issueNumber > 0) {
    return noteSteerOnIssueChart(repository, {
      bot: input.bot,
      issueNumber: input.issueNumber,
      issueTitle: input.issueTitle,
      author: input.author,
      eventType: input.eventType,
      seat: input.seat,
    });
  }

  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) return null;
  const name = `steer-${input.bot}-${input.discriminator}`.replace(/[^A-Za-z0-9._-]+/g, '-');
  const chartPath = path.join(resolved.workspace.localPath, '.coaia', `${name}.jsonl`);
  fs.mkdirSync(path.dirname(chartPath), { recursive: true });

  const manager = new KnowledgeGraphManager(chartPath);
  const day = new Date().toISOString().slice(0, 10);
  const said = recordable((input.commentBody || input.issueTitle || '(no body)').replace(/\s+/g, ' ').trim()).slice(0, 300);
  const line = `${day}: ${input.eventType || 'event'} by ${input.author || '(none given)'}: ${said}`;

  const graph = await manager.readGraph();
  const charts = graph.entities.filter(e => e.entityType === 'structural_tension_chart');
  if (charts.length === 1) {
    const chartId = String((charts[0].metadata as { chartId?: string } | undefined)?.chartId ?? charts[0].name.replace(/_chart$/, ''));
    await manager.updateCurrentReality(chartId, [line]);
    return { chartId, chartPath, created: false };
  }
  if (charts.length > 1) return null; // not a steer file this module wrote; never guess which chart

  const outcome = input.issueTitle
    ? `${recordable(input.issueTitle).slice(0, 240)}, reached as stated, with the work recorded on this chart`
    : `The steered mention ${input.discriminator} on ${repository} reaches its stated outcome`;
  const { chartId } = await manager.createStructuralTensionChart(
    outcome, line, new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(), [], undefined, undefined, { orientation: 'flag' }
  );
  return { chartId, chartPath, created: true };
}
