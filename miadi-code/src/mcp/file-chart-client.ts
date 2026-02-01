/**
 * File-based Chart Client
 * Reads charts directly from JSONL files using documented schema
 * See: /schema/coaia-narrative-jsonl.schema.json
 */

import { readFileSync, existsSync, appendFileSync } from 'fs';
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
    return content
      .split('\n')
      .filter(line => line.trim())
      .map(line => JSON.parse(line) as CoaiaJsonlLine);
  }

  private extractCharts(lines: CoaiaJsonlLine[]): StructuralTensionChart[] {
    const entities = lines.filter(isEntity);
    const chartEntities = entities.filter(e =>
      e.entityType === 'structural_tension_chart'
    );

    const charts: StructuralTensionChart[] = [];

    for (const chartEntity of chartEntities) {
      const chartId = chartEntity.metadata?.chartId;
      if (!chartId) continue;

      // Find desired outcome
      const outcome = entities.find(e =>
        e.entityType === 'desired_outcome' &&
        belongsToChart(e, chartId)
      );

      // Find current reality
      const reality = entities.find(e =>
        e.entityType === 'current_reality' &&
        belongsToChart(e, chartId)
      );

      // Find action steps
      const actionSteps = entities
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

  async getChartProgress(chartId: string): Promise<number> {
    return 0; // Not implemented yet
  }

  async addActionStep(chartId: string, actionStepTitle: string, currentReality: string, dueDate?: string): Promise<any> {
    throw new Error('addActionStep not implemented for file client');
  }

  async updateActionStep(chartId: string, actionName: string, description: string): Promise<any> {
    throw new Error('updateActionStep not implemented');
  }

  async markActionComplete(chartId: string, actionStepName: string): Promise<void> {
    throw new Error('markActionComplete not implemented');
  }

  async updateActionProgress(chartId: string, actionStepName: string, progressObservation: string): Promise<any> {
    throw new Error('updateActionProgress not implemented');
  }

  async toggleActionCompletion(chartId: string, actionName: string): Promise<void> {
    throw new Error('toggleActionCompletion not implemented');
  }

  async deleteActionStep(chartId: string, actionName: string): Promise<void> {
    throw new Error('deleteActionStep not implemented');
  }

  async updateCurrentReality(chartId: string, newObservations: string[]): Promise<any> {
    throw new Error('updateCurrentReality not implemented');
  }

  async createNarrativeBeat(params: CreateBeatParams): Promise<any> {
    throw new Error('createNarrativeBeat not implemented');
  }

  async listNarrativeBeats(chartId?: string): Promise<any[]> {
    return [];
  }

  async disconnect(): Promise<void> {
    // No connection to close
  }
}
