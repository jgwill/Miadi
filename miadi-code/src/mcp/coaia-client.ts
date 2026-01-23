/**
 * COAIA-Narrative MCP Client for Miadi-Code
 * Provides structural tension charts and narrative beat functionality
 */

import { 
  CoaiaChart, 
  CoaiaActionStep, 
  NarrativeBeat,
  Universe 
} from '../types.js';

// ═══════════════════════════════════════════════════════════════════
// COAIA Memory Interface (works with coaia-narrative MCP)
// ═══════════════════════════════════════════════════════════════════

export interface CoaiaClient {
  // Chart operations
  listActiveCharts(): Promise<CoaiaChart[]>;
  createChart(name: string, desiredOutcome: string, currentReality: string): Promise<CoaiaChart>;
  getChart(chartId: string): Promise<CoaiaChart | null>;
  
  // Action step operations
  addActionStep(chartId: string, description: string, dueDate?: string): Promise<CoaiaActionStep>;
  markActionComplete(chartId: string, stepId: string): Promise<void>;
  telescopeActionStep(chartId: string, stepId: string): Promise<CoaiaChart>;
  
  // Narrative beat operations
  createNarrativeBeat(params: CreateBeatParams): Promise<NarrativeBeat>;
  listNarrativeBeats(chartId?: string): Promise<NarrativeBeat[]>;
}

export interface CreateBeatParams {
  chartId: string;
  description: string;
  act: number;
  drammaticType: string;
  universes: Universe[];
  fourDirections?: {
    north_vision?: string;
    east_intention?: string;
    south_emotion?: string;
    west_introspection?: string;
  };
}

// ═══════════════════════════════════════════════════════════════════
// In-Memory COAIA Client (works standalone, compatible with MCP)
// ═══════════════════════════════════════════════════════════════════

export class LocalCoaiaClient implements CoaiaClient {
  private charts: Map<string, CoaiaChart> = new Map();
  private beats: Map<string, NarrativeBeat> = new Map();

  async listActiveCharts(): Promise<CoaiaChart[]> {
    return Array.from(this.charts.values())
      .filter(c => c.progress < 100)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async createChart(
    name: string, 
    desiredOutcome: string, 
    currentReality: string
  ): Promise<CoaiaChart> {
    const id = `chart_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    
    const chart: CoaiaChart = {
      id,
      name,
      desiredOutcome,
      currentReality,
      actionSteps: [],
      progress: 0,
      createdAt: now,
      updatedAt: now,
    };
    
    this.charts.set(id, chart);
    return chart;
  }

  async getChart(chartId: string): Promise<CoaiaChart | null> {
    return this.charts.get(chartId) || null;
  }

  async addActionStep(
    chartId: string, 
    description: string, 
    dueDate?: string
  ): Promise<CoaiaActionStep> {
    const chart = this.charts.get(chartId);
    if (!chart) {
      throw new Error(`Chart not found: ${chartId}`);
    }

    const step: CoaiaActionStep = {
      id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      description,
      dueDate,
      completed: false,
      progress: 0,
    };

    chart.actionSteps.push(step);
    chart.updatedAt = new Date().toISOString();
    this.updateChartProgress(chart);
    
    return step;
  }

  async markActionComplete(chartId: string, stepId: string): Promise<void> {
    const chart = this.charts.get(chartId);
    if (!chart) {
      throw new Error(`Chart not found: ${chartId}`);
    }

    const step = chart.actionSteps.find(s => s.id === stepId);
    if (!step) {
      throw new Error(`Step not found: ${stepId}`);
    }

    step.completed = true;
    step.progress = 100;
    chart.updatedAt = new Date().toISOString();
    this.updateChartProgress(chart);
  }

  async telescopeActionStep(chartId: string, stepId: string): Promise<CoaiaChart> {
    const parentChart = this.charts.get(chartId);
    if (!parentChart) {
      throw new Error(`Chart not found: ${chartId}`);
    }

    const step = parentChart.actionSteps.find(s => s.id === stepId);
    if (!step) {
      throw new Error(`Step not found: ${stepId}`);
    }

    // Create sub-chart from action step
    const subChart = await this.createChart(
      `Sub: ${step.description}`,
      step.description,
      `Starting from parent chart: ${parentChart.name}`
    );

    step.subChart = subChart.id;
    parentChart.updatedAt = new Date().toISOString();

    return subChart;
  }

  async createNarrativeBeat(params: CreateBeatParams): Promise<NarrativeBeat> {
    const id = `beat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    
    const beat: NarrativeBeat = {
      id,
      chartId: params.chartId,
      description: params.description,
      act: params.act,
      drammaticType: params.drammaticType,
      universes: params.universes,
      fourDirections: params.fourDirections ? {
        north_vision: params.fourDirections.north_vision || null,
        east_intention: params.fourDirections.east_intention || null,
        south_emotion: params.fourDirections.south_emotion || null,
        west_introspection: params.fourDirections.west_introspection || null,
      } : undefined,
      timestamp: new Date().toISOString(),
    };

    this.beats.set(id, beat);
    return beat;
  }

  async listNarrativeBeats(chartId?: string): Promise<NarrativeBeat[]> {
    const allBeats = Array.from(this.beats.values());
    
    if (chartId) {
      return allBeats.filter(b => b.chartId === chartId);
    }
    
    return allBeats.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  private updateChartProgress(chart: CoaiaChart): void {
    if (chart.actionSteps.length === 0) {
      chart.progress = 0;
      return;
    }
    
    const completedSteps = chart.actionSteps.filter(s => s.completed).length;
    chart.progress = Math.round((completedSteps / chart.actionSteps.length) * 100);
  }
}

// ═══════════════════════════════════════════════════════════════════
// Global Client Instance
// ═══════════════════════════════════════════════════════════════════

let globalClient: CoaiaClient | null = null;

export function getCoaiaClient(): CoaiaClient {
  if (!globalClient) {
    globalClient = new LocalCoaiaClient();
  }
  return globalClient;
}

export function setCoaiaClient(client: CoaiaClient): void {
  globalClient = client;
}
