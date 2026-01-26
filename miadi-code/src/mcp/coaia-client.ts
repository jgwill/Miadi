/**
 * COAIA MCP Client - Chart Operations
 * Provides structural tension charts and narrative beat functionality
 */

import {
  CoaiaChart,
  CoaiaActionStep,
  NarrativeBeat,
  Universe
} from '../types.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { getConfig } from '../config.js';
import { requiresFeature } from '../engines/features.js';

// ═══════════════════════════════════════════════════════════════════
// COAIA Memory Interface (works with coaia-visualizer MCP)
// ═══════════════════════════════════════════════════════════════════

export interface CoaiaClient {
  // Chart operations
  listActiveCharts(): Promise<any[]>;
  getChart(chartId: string): Promise<any | null>;
  createChart(desiredOutcome: string, currentReality: string, dueDate?: string): Promise<any>;
  updateChart(chartId: string, updates: any): Promise<any>;
  deleteChart(chartId: string): Promise<void>;
  searchCharts(query: string): Promise<any[]>;
  getChartProgress(chartId: string): Promise<number>;

  // Action step operations
  addActionStep(chartId: string, actionStepTitle: string, currentReality: string, dueDate?: string): Promise<any>;
  updateActionStep(chartId: string, actionName: string, description: string): Promise<any>;
  markActionComplete(chartId: string, actionStepName: string): Promise<void>;
  updateActionProgress(chartId: string, actionStepName: string, progressObservation: string): Promise<any>;
  toggleActionCompletion(chartId: string, actionName: string): Promise<void>;
  deleteActionStep(chartId: string, actionName: string): Promise<void>;

  // Current reality operations
  updateCurrentReality(chartId: string, newObservations: string[]): Promise<any>;

  // Connection management
  disconnect(): void;
  get serverPid(): number | undefined;
}

export interface CreateBeatParams {
  chartId?: string;
  description: string;
  act?: number;
  drammaticType?: string;
  universes?: Universe[];
  fourDirections?: {
    north_vision?: string;
    east_intention?: string;
    south_emotion?: string;
    west_introspection?: string;
  };
}

// ═══════════════════════════════════════════════════════════════════
// Remote MCP COAIA Client (coaia-visualizer MCP server)
// ═══════════════════════════════════════════════════════════════════

export class RemoteCoaiaClient implements CoaiaClient {
  private client: Client;
  private serverProcess: ChildProcess;
  private connected: boolean = false;

  constructor(config: {
    memoryPath: string;
    chartId?: string;  // Optional ID for logging
  }) {
    const { memoryPath, chartId } = config;

    // Spawn coaia-narrative MCP server (has direct JSONL access)
    // Note: Will enhance coaia-visualizer-mcp later for direct file mode
    this.serverProcess = spawn('npx', [
      '-y',  // Auto-install if needed
      'coaia-narrative',  // MCP server with STC tools
      '--memory-path',
      memoryPath
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: process.cwd(),
      env: {
        ...process.env,
        COAIAV_MEMORY_PATH: memoryPath
      }
    });

    const transport = new StdioClientTransport(this.serverProcess);
    this.client = new Client(
      {
        name: chartId ? `miadi-code-${chartId}` : 'miadi-code',
        version: '0.1.0',
      },
      {
        capabilities: {}
      }
    );

    // Error handling
    this.serverProcess.stderr?.on('data', (data) => {
      const msg = data.toString();
      // Only log actual errors, not informational messages
      if (msg.includes('Error') || msg.includes('error')) {
        console.error(`MCP server error: ${msg}`);
      }
    });

    this.serverProcess.on('exit', (code, signal) => {
      this.connected = false;
      if (code !== 0 && code !== null) {
        console.error(`MCP server exited with code ${code}`);
      }
    });

    this.serverProcess.on('error', (error) => {
      console.error(`MCP server process error: ${error.message}`);
    });
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    await this.client.connect(new StdioClientTransport(this.serverProcess));
    this.connected = true;
  }

  get serverPid(): number | undefined {
    return this.serverProcess.pid;
  }

  private async callTool(name: string, args: Record<string, any>): Promise<any> {
    if (!this.connected) {
      await this.connect();
    }

    const response = await this.client.callTool({ name, arguments: args });

    if (response.isError) {
      throw new Error(`MCP tool error: ${JSON.stringify(response.content)}`);
    }

    if (!response.content || response.content.length === 0) {
      throw new Error(`No content in response from tool: ${name}`);
    }

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error(`Unexpected content type: ${content.type}`);
    }

    try {
      return JSON.parse(content.text);
    } catch (e) {
      // If not JSON, return raw text
      return content.text;
    }
  }

  // ═══════════════════════════════════════════════════════════
  // Chart Operations (coaia-narrative STC tools)
  // ═══════════════════════════════════════════════════════════

  async listActiveCharts(): Promise<any[]> {
    const result = await this.callTool('list_active_charts', {});
    return result.charts || [];
  }

  async getChart(chartId: string): Promise<any | null> {
    const result = await this.callTool('get_chart_details', { chartId });
    return result.chart || null;
  }

  async createChart(
    desiredOutcome: string,
    currentReality: string,
    dueDate?: string
  ): Promise<any> {
    return this.callTool('create_structural_tension_chart', {
      desiredOutcome,
      currentReality,
      dueDate
    });
  }

  async updateChart(chartId: string, updates: any): Promise<any> {
    // coaia-narrative doesn't have generic update_chart
    // Use specific update methods as needed
    throw new Error('updateChart not directly supported - use specific update methods');
  }

  async deleteChart(chartId: string): Promise<void> {
    // Not available in coaia-narrative (by design - charts are permanent records)
    throw new Error('deleteChart not supported in coaia-narrative');
  }

  async searchCharts(query: string): Promise<any[]> {
    // Not available in current coaia-narrative
    // Fallback: list all and filter client-side
    const charts = await this.listActiveCharts();
    return charts.filter((c: any) =>
      JSON.stringify(c).toLowerCase().includes(query.toLowerCase())
    );
  }

  async getChartProgress(chartId: string): Promise<number> {
    const chart = await this.getChart(chartId);
    return chart?.progress || 0;
  }

  // ═══════════════════════════════════════════════════════════
  // Action Step Operations (using coaia-narrative's manage_action_step)
  // ═══════════════════════════════════════════════════════════

  async addActionStep(
    chartId: string,
    actionStepTitle: string,
    currentReality: string,
    dueDate?: string
  ): Promise<any> {
    return this.callTool('manage_action_step', {
      chartId,
      actionDescription: actionStepTitle,
      currentReality,
      dueDate,
      mode: 'add'  // Add new action step
    });
  }

  async updateActionStep(
    chartId: string,
    actionName: string,
    description: string
  ): Promise<any> {
    // Not directly supported in current coaia-narrative
    throw new Error('updateActionStep not directly supported');
  }

  async markActionComplete(
    chartId: string,
    actionStepName: string
  ): Promise<void> {
    await this.callTool('mark_action_complete', {
      chartId,
      actionStepId: actionStepName
    });
  }

  async updateActionProgress(
    chartId: string,
    actionStepName: string,
    progressObservation: string
  ): Promise<any> {
    // Implement as adding to current reality
    const chart = await this.getChart(chartId);
    if (chart) {
      return this.updateCurrentReality(chartId, [progressObservation]);
    }
    throw new Error('Chart not found');
  }

  async toggleActionCompletion(
    chartId: string,
    actionName: string
  ): Promise<void> {
    // Not directly supported
    throw new Error('toggleActionCompletion not supported');
  }

  async deleteActionStep(
    chartId: string,
    actionName: string
  ): Promise<void> {
    // Not supported (by design in coaia-narrative)
    throw new Error('deleteActionStep not supported');
  }

  async telescopeActionStep(
    chartId: string,
    stepId: string
  ): Promise<any> {
    return this.callTool('manage_action_step', {
      chartId,
      actionStepId: stepId,
      mode: 'telescope'  // Expand action into sub-chart
    });
  }

  // ═══════════════════════════════════════════════════════════
  // Current Reality Operations
  // ═══════════════════════════════════════════════════════════

  async updateCurrentReality(
    chartId: string,
    newObservations: string[]
  ): Promise<any> {
    return this.callTool('add_current_reality_observation', {
      chartId,
      observations: newObservations
    });
  }

  // Narrative beat operations (if needed)
  async createNarrativeBeat(params: CreateBeatParams): Promise<any> {
    return this.callTool('create_narrative_beat', params);
  }

  async listNarrativeBeats(chartId?: string): Promise<any[]> {
    const result = await this.callTool('list_narrative_beats', {
      chartId
    });
    return result.beats || [];
  }

  // ═══════════════════════════════════════════════════════════
  // Connection Management
  // ═══════════════════════════════════════════════════════════

  disconnect(): void {
    if (this.serverProcess && !this.serverProcess.killed) {
      this.serverProcess.kill();
    }
    this.connected = false;
  }
}

// ═══════════════════════════════════════════════════════════════════
// No-Op Client (for unsupported engines)
// ═══════════════════════════════════════════════════════════════════

class NoOpCoaiaClient implements CoaiaClient {
  private throwError(): never {
    throw new Error(
      'Chart operations require Claude engine.\n' +
      'Restart with: miadi chat --claude'
    );
  }

  async listActiveCharts(): Promise<any[]> { return this.throwError(); }
  async getChart(chartId: string): Promise<any | null> { return this.throwError(); }
  async createChart(desiredOutcome: string, currentReality: string, dueDate?: string): Promise<any> { return this.throwError(); }
  async updateChart(chartId: string, updates: any): Promise<any> { return this.throwError(); }
  async deleteChart(chartId: string): Promise<void> { return this.throwError(); }
  async searchCharts(query: string): Promise<any[]> { return this.throwError(); }
  async getChartProgress(chartId: string): Promise<number> { return this.throwError(); }
  async addActionStep(chartId: string, actionStepTitle: string, currentReality: string, dueDate?: string): Promise<any> { return this.throwError(); }
  async updateActionStep(chartId: string, actionName: string, description: string): Promise<any> { return this.throwError(); }
  async markActionComplete(chartId: string, actionStepName: string): Promise<void> { return this.throwError(); }
  async updateActionProgress(chartId: string, actionStepName: string, progressObservation: string): Promise<any> { return this.throwError(); }
  async toggleActionCompletion(chartId: string, actionName: string): Promise<void> { return this.throwError(); }
  async deleteActionStep(chartId: string, actionName: string): Promise<void> { return this.throwError(); }
  async updateCurrentReality(chartId: string, newObservations: string[]): Promise<any> { return this.throwError(); }
  disconnect(): void {}
  get serverPid(): undefined { return undefined; }
}

// ═══════════════════════════════════════════════════════════════════
// Global Client Instance
// ═══════════════════════════════════════════════════════════════════

let globalClient: CoaiaClient | null = null;

export function getCoaiaClient(): CoaiaClient {
  const config = getConfig();

  // Only create MCP client for Claude engine
  if (config.engine !== 'claude') {
    return new NoOpCoaiaClient();
  }

  if (!globalClient) {
    const memoryPath = config.coaiaMemoryPath || './miadi-charts.jsonl';

    globalClient = new RemoteCoaiaClient({
      memoryPath,
      chartId: 'default'
    });
  }

  return globalClient;
}

export function setCoaiaClient(client: CoaiaClient): void {
  globalClient = client;
}
