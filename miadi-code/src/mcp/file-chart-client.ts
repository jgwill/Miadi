/**
 * File-based Chart Client
 * Reads charts directly from JSONL files using documented schema
 * See: /schema/coaia-narrative-jsonl.schema.json
 *
 * Store SHAPE knowledge — which entity kinds exist, the `${chartId}_chart`
 * naming scheme, what counts as a chart's work — comes from
 * `coaia-narrative/contract`, the package that owns the writes. Re-deriving it
 * here is how this client came to report a fully telescoped chart as 0%.
 *
 * Import the `/contract` subpath, never the package root: coaia-narrative's
 * `main` IS its MCP stdio server, so importing the root starts a server.
 */

import { readFileSync, existsSync, appendFileSync } from 'fs';
import { parseStore, getWork } from 'coaia-narrative/contract';
import type { CoaiaClient, CreateBeatParams } from './coaia-client.js';
import {
  CoaiaJsonlLine,
  CoaiaEntity,
  CoaiaRelation,
  isEntity,
  isRelation,
  generateChartId,
  belongsToChart,
  type StructuralTensionChart
} from '../types/coaia-jsonl.js';

export class FileChartClient implements CoaiaClient {
  private memoryPath: string;

  constructor(config: { memoryPath: string; chartId?: string }) {
    this.memoryPath = config.memoryPath;
  }

  get serverPid(): number | undefined {
    return undefined;
  }

  private readJsonl(): CoaiaJsonlLine[] {
    if (!existsSync(this.memoryPath)) {
      return [];
    }

    const content = readFileSync(this.memoryPath, 'utf8');
    const lines: CoaiaJsonlLine[] = [];
    let skipped = 0;
    for (const line of content.split('\n')) {
      if (!line.trim()) continue;
      try {
        lines.push(JSON.parse(line) as CoaiaJsonlLine);
      } catch {
        // One malformed line used to throw out of here and take every chart
        // command down with it. Several MCP instances append to this file with
        // no lock, so a torn write is a live possibility, not a hypothetical.
        skipped++;
      }
    }
    if (skipped > 0) {
      console.warn(`⚠️  skipped ${skipped} unparseable line(s) in ${this.memoryPath}`);
    }
    return lines;
  }

  /** Raw file contents for the contract parser, which does its own tolerance. */
  private readRaw(): string {
    return existsSync(this.memoryPath) ? readFileSync(this.memoryPath, 'utf8') : '';
  }

  /**
   * Extract charts with append-only semantics:
   * - For each entity name, the LAST occurrence is canonical
   * - Entities with metadata.deleted === true are filtered out
   */
  private extractCharts(lines: CoaiaJsonlLine[]): StructuralTensionChart[] {
    const entities = lines.filter(isEntity);

    // Build canonical map: last entity per name wins (append-only log)
    const canonicalMap = new Map<string, CoaiaEntity>();
    for (const e of entities) {
      canonicalMap.set(e.name, e);
    }
    const canonical = [...canonicalMap.values()].filter(
      e => !e.metadata?.deleted
    );

    const chartEntities = canonical.filter(e =>
      e.entityType === 'structural_tension_chart'
    );

    const charts: StructuralTensionChart[] = [];

    for (const chartEntity of chartEntities) {
      const chartId = chartEntity.metadata?.chartId;
      if (!chartId) continue;

      // Find desired outcome — last canonical entry
      const outcome = [...canonical].reverse().find(e =>
        e.entityType === 'desired_outcome' &&
        belongsToChart(e, chartId)
      );

      // Find current reality — last canonical entry
      const reality = [...canonical].reverse().find(e =>
        e.entityType === 'current_reality' &&
        belongsToChart(e, chartId)
      );

      // Find action steps (deduplicated, not deleted)
      const actionSteps = canonical
        .filter(e => e.entityType === 'action_step' && belongsToChart(e, chartId))
        .map(step => ({
          name: step.name,
          title: step.observations[0] || '',
          currentReality: step.observations[1] || '',
          dueDate: step.metadata?.dueDate,
          completionStatus: step.metadata?.completionStatus || false,
          telescopedChartId: step.metadata?.telescopedChartId,
          createdAt: step.metadata?.createdAt,
          updatedAt: step.metadata?.updatedAt
        }));

      charts.push({
        chartId,
        desiredOutcome: outcome?.observations[0] || '',
        currentReality: reality?.observations[0] || '',
        dueDate: chartEntity.metadata?.dueDate,
        level: chartEntity.metadata?.level || 0,
        phase: chartEntity.metadata?.phase,
        actionSteps,
        parentChart: chartEntity.metadata?.parentChart,
        parentActionStep: chartEntity.metadata?.parentActionStep,
        createdAt: chartEntity.metadata?.createdAt,
        updatedAt: chartEntity.metadata?.updatedAt
      });
    }

    return charts;
  }

  async listActiveCharts(): Promise<any[]> {
    const entities = this.readJsonl();
    return this.extractCharts(entities);
  }

  async getChart(chartId: string): Promise<any | null> {
    const charts = await this.listActiveCharts();
    return charts.find(c => c.chartId === chartId) || null;
  }

  async createChart(
    desiredOutcome: string,
    currentReality: string,
    dueDate?: string
  ): Promise<StructuralTensionChart> {
    const chartId = generateChartId();
    const now = new Date().toISOString();
    const due = dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Create entities following coaia-narrative schema
    const chartEntity: CoaiaEntity = {
      type: 'entity',
      name: `${chartId}_chart`,
      entityType: 'structural_tension_chart',
      observations: [`Chart created on ${now}`],
      metadata: { chartId, dueDate: due, level: 0, createdAt: now, updatedAt: now }
    };

    const outcomeEntity: CoaiaEntity = {
      type: 'entity',
      name: `${chartId}_desired_outcome`,
      entityType: 'desired_outcome',
      observations: [desiredOutcome],
      metadata: { chartId, dueDate: due, createdAt: now, updatedAt: now }
    };

    const realityEntity: CoaiaEntity = {
      type: 'entity',
      name: `${chartId}_current_reality`,
      entityType: 'current_reality',
      observations: [currentReality],
      metadata: { chartId, createdAt: now, updatedAt: now }
    };

    // Create relations following coaia-narrative schema
    const relations: CoaiaRelation[] = [
      {
        type: 'relation',
        from: `${chartId}_chart`,
        to: `${chartId}_desired_outcome`,
        relationType: 'contains',
        metadata: { createdAt: now }
      },
      {
        type: 'relation',
        from: `${chartId}_chart`,
        to: `${chartId}_current_reality`,
        relationType: 'contains',
        metadata: { createdAt: now }
      },
      {
        type: 'relation',
        from: `${chartId}_current_reality`,
        to: `${chartId}_desired_outcome`,
        relationType: 'creates_tension_with',
        metadata: { createdAt: now }
      }
    ];

    // Write to JSONL file
    const lines: CoaiaJsonlLine[] = [chartEntity, outcomeEntity, realityEntity, ...relations];
    const content = lines.map(line => JSON.stringify(line)).join('\n') + '\n';
    appendFileSync(this.memoryPath, content);

    return {
      chartId,
      desiredOutcome,
      currentReality,
      dueDate: due,
      level: 0,
      actionSteps: [],
      createdAt: now,
      updatedAt: now
    };
  }

  async updateChart(chartId: string, updates: any): Promise<any> {
    throw new Error('updateChart not directly supported - use specific update methods');
  }

  async deleteChart(chartId: string): Promise<void> {
    throw new Error('deleteChart not supported in coaia-narrative');
  }

  async searchCharts(query: string): Promise<any[]> {
    const charts = await this.listActiveCharts();
    return charts.filter((c: any) =>
      JSON.stringify(c).toLowerCase().includes(query.toLowerCase())
    );
  }

  /**
   * Fraction of a chart's work that is complete.
   *
   * A chart holds its work in two shapes: flat `action_step` entities, and
   * child charts telescoped out of a step. This counted only the first, so a
   * chart whose work had been telescoped reported 0 while holding real
   * results — coaia-narrative fixed the same defect in its own tools at 0.14.1.
   * `getWork` is the contract function written for exactly this: it returns
   * both shapes, counting a telescoped child through its originating step so
   * nothing is counted twice.
   */
  async getChartProgress(chartId: string): Promise<number> {
    const store = parseStore(this.readRaw());
    const work = getWork(store, chartId);
    if (work.length === 0) return 0;
    return work.filter(w => w.completed).length / work.length;
  }

  async addActionStep(chartId: string, actionStepTitle: string, currentReality: string, dueDate?: string): Promise<any> {
    const now = new Date().toISOString();
    const stepName = `${chartId}_action_${Date.now()}`;

    const stepEntity: CoaiaEntity = {
      type: 'entity',
      name: stepName,
      entityType: 'action_step',
      observations: [actionStepTitle, currentReality],
      metadata: { chartId, completionStatus: false, dueDate, createdAt: now, updatedAt: now }
    };

    const relation: CoaiaRelation = {
      type: 'relation',
      from: `${chartId}_chart`,
      to: stepName,
      relationType: 'contains',
      metadata: { createdAt: now }
    };

    const content = [stepEntity, relation].map(l => JSON.stringify(l)).join('\n') + '\n';
    appendFileSync(this.memoryPath, content);
    return { name: stepName, title: actionStepTitle, currentReality, completionStatus: false, dueDate, createdAt: now };
  }

  async updateActionStep(chartId: string, actionName: string, description: string): Promise<any> {
    const now = new Date().toISOString();
    const lines = this.readJsonl();
    const entities = lines.filter(isEntity);
    const existing = [...entities].reverse().find(
      e => e.entityType === 'action_step' && e.name === actionName && belongsToChart(e, chartId)
    );

    const updated: CoaiaEntity = {
      type: 'entity',
      name: actionName,
      entityType: 'action_step',
      observations: [description, existing?.observations[1] || ''],
      metadata: { ...existing?.metadata, chartId, updatedAt: now }
    };

    appendFileSync(this.memoryPath, JSON.stringify(updated) + '\n');
    return updated;
  }

  async markActionComplete(chartId: string, actionStepName: string): Promise<void> {
    const now = new Date().toISOString();
    const lines = this.readJsonl();
    const entities = lines.filter(isEntity);
    const existing = [...entities].reverse().find(
      e => e.entityType === 'action_step' && e.name === actionStepName && belongsToChart(e, chartId)
    );

    const completed: CoaiaEntity = {
      type: 'entity',
      name: actionStepName,
      entityType: 'action_step',
      observations: existing?.observations || [],
      metadata: { ...existing?.metadata, chartId, completionStatus: true, completedAt: now, updatedAt: now }
    };

    appendFileSync(this.memoryPath, JSON.stringify(completed) + '\n');
  }

  async toggleActionCompletion(chartId: string, actionName: string): Promise<void> {
    const now = new Date().toISOString();
    const lines = this.readJsonl();
    const entities = lines.filter(isEntity);
    const existing = [...entities].reverse().find(
      e => e.entityType === 'action_step' && e.name === actionName && belongsToChart(e, chartId)
    );

    const toggled: CoaiaEntity = {
      type: 'entity',
      name: actionName,
      entityType: 'action_step',
      observations: existing?.observations || [],
      metadata: {
        ...existing?.metadata,
        chartId,
        completionStatus: !existing?.metadata?.completionStatus,
        updatedAt: now,
        ...(existing?.metadata?.completionStatus ? {} : { completedAt: now })
      }
    };

    appendFileSync(this.memoryPath, JSON.stringify(toggled) + '\n');
  }

  async deleteActionStep(chartId: string, actionName: string): Promise<void> {
    const now = new Date().toISOString();
    const lines = this.readJsonl();
    const entities = lines.filter(isEntity);
    const existing = [...entities].reverse().find(
      e => e.entityType === 'action_step' && e.name === actionName && belongsToChart(e, chartId)
    );

    const tombstone: CoaiaEntity = {
      type: 'entity',
      name: actionName,
      entityType: 'action_step',
      observations: existing?.observations || [],
      metadata: { ...existing?.metadata, chartId, deleted: true, deletedAt: now, updatedAt: now }
    };

    appendFileSync(this.memoryPath, JSON.stringify(tombstone) + '\n');
  }

  async updateCurrentReality(chartId: string, newObservations: string[]): Promise<any> {
    const now = new Date().toISOString();

    const realityEntity: CoaiaEntity = {
      type: 'entity',
      name: `${chartId}_current_reality`,
      entityType: 'current_reality',
      observations: newObservations,
      metadata: { chartId, createdAt: now, updatedAt: now }
    };

    appendFileSync(this.memoryPath, JSON.stringify(realityEntity) + '\n');
    return realityEntity;
  }

  async updateActionProgress(chartId: string, actionStepName: string, progressObservation: string): Promise<any> {
    const now = new Date().toISOString();

    const progressEntity: CoaiaEntity = {
      type: 'entity',
      name: `${actionStepName}_progress_${Date.now()}`,
      entityType: 'action_step' as any,
      observations: [progressObservation],
      metadata: { chartId, linkedStep: actionStepName, entitySubType: 'progress_note', createdAt: now }
    };

    const relation: CoaiaRelation = {
      type: 'relation',
      from: actionStepName,
      to: progressEntity.name,
      relationType: 'contains',
      metadata: { createdAt: now }
    };

    const content = [progressEntity, relation].map(l => JSON.stringify(l)).join('\n') + '\n';
    appendFileSync(this.memoryPath, content);
    return progressEntity;
  }

  async createNarrativeBeat(params: CreateBeatParams): Promise<any> {
    const now = new Date().toISOString();
    const beatName = `beat_${Date.now()}`;

    const beatEntity: CoaiaEntity = {
      type: 'entity',
      name: beatName,
      entityType: 'narrative_beat',
      observations: [params.description],
      metadata: {
        chartId: params.chartId,
        act: params.act,
        drammaticType: params.drammaticType,
        perspective_types: params.perspective_types ?? params.universes,
        fourDirections: params.fourDirections,
        createdAt: now
      }
    };

    appendFileSync(this.memoryPath, JSON.stringify(beatEntity) + '\n');
    return beatEntity;
  }

  async listNarrativeBeats(chartId?: string): Promise<any[]> {
    const lines = this.readJsonl();
    const entities = lines.filter(isEntity);
    let beats = entities.filter(e => e.entityType === 'narrative_beat');
    if (chartId) {
      beats = beats.filter(e => e.metadata?.chartId === chartId);
    }
    return beats;
  }

  async disconnect(): Promise<void> {
    // No connection to close
  }
}
