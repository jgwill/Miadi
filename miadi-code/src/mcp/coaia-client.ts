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
import { loadConfig } from '../config.js';
import { requiresFeature } from '../engines/features.js';
import { resolveChartPath } from '../chart-paths.js';
import { getChartRegistry } from '../registry/chart-registry.js';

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

  // Narrative beat operations
  createNarrativeBeat(params: CreateBeatParams): Promise<any>;
  listNarrativeBeats(chartId?: string): Promise<any[]>;

  // Connection management
  disconnect(): Promise<void>;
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
  private transport: StdioClientTransport;
  private connected: boolean = false;

  constructor(config: {
    memoryPath: string;
    chartId?: string;  // Optional ID for logging
  }) {
    const { memoryPath, chartId } = config;

    // Create transport with command parameters (SDK spawns process internally)
    this.transport = new StdioClientTransport({
      command: 'npx',
      args: [
        '-y',  // Auto-install if needed
        'coaia-narrative',  // MCP server with STC tools
        '--memory-path',
        memoryPath
      ],
      env: {
        ...process.env,
        COAIAV_MEMORY_PATH: memoryPath
      }
    });

    this.client = new Client(
      {
        name: chartId ? `miadi-code-${chartId}` : 'miadi-code',
        version: '0.1.0',
      },
      {
        capabilities: {},
        // Disable JSON schema validation to avoid circular reference errors
        jsonSchemaValidator: undefined
      }
    );
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    await this.client.connect(this.transport);
    this.connected = true;
  }

  get serverPid(): number | undefined {
    return undefined; // SDK manages process internally
  }

  private async callTool(name: string, args: Record<string, any>): Promise<any> {
    try {
      if (!this.connected) {
        await this.connect();
      }

      const response = await this.client.callTool({ name, arguments: args });

      const contentArray = response.content as any[];

      if (response.isError) {
        // Extract error message without circular reference
        const errorText = contentArray?.[0]?.text || 'Unknown MCP error';
        throw new Error(`MCP tool error: ${errorText}`);
      }

      if (!contentArray || contentArray.length === 0) {
        throw new Error(`No content in response from tool: ${name}`);
      }

      const content = contentArray[0];
      if (content.type !== 'text') {
        throw new Error(`Unexpected content type: ${content.type}`);
      }

      try {
        return JSON.parse(content.text);
      } catch (e) {
        // If not JSON, return raw text
        return content.text;
      }
    } catch (error: any) {
      // Handle circular reference errors from MCP SDK
      if (error.message?.includes('circular')) {
        throw new Error(`MCP connection error. Try restarting the CLI.`);
      }
      throw error;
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

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.transport.close();
      this.connected = false;
    }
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
  async createNarrativeBeat(params: CreateBeatParams): Promise<any> { return this.throwError(); }
  async listNarrativeBeats(chartId?: string): Promise<any[]> { return this.throwError(); }
  async disconnect(): Promise<void> {}
  get serverPid(): undefined { return undefined; }
}

// ═══════════════════════════════════════════════════════════════════
// Global Client Instance
// ═══════════════════════════════════════════════════════════════════

let globalClient: CoaiaClient | null = null;
let currentMemoryPath: string | null = null;

export function getCoaiaClient(options?: {
  sessionId?: string;
  projectRoot?: string;
  chartId?: string;
}): CoaiaClient {
  const config = loadConfig();

  // Only create MCP client for Claude engine
  if (config.engine !== 'claude') {
    return new NoOpCoaiaClient();
  }

  // Resolve chart path
  const memoryPath = resolveChartPath({
    explicitPath: config.coaiaMemoryPath,
    sessionId: options?.sessionId,
    projectRoot: options?.projectRoot,
  });

  const registry = getChartRegistry();
  const chartId = options?.chartId || options?.sessionId || 'default';

  // Check if already registered
  const existing = registry.getByMemoryPath(memoryPath);
  if (existing && existing.client) {
    globalClient = existing.client;
    currentMemoryPath = memoryPath;
    return existing.client;
  }

  // Recreate client if memory path changed
  if (!globalClient || currentMemoryPath !== memoryPath) {
    if (globalClient) {
      globalClient.disconnect();
    }

    globalClient = new RemoteCoaiaClient({
      memoryPath,
      chartId
    });
    currentMemoryPath = memoryPath;

    // Register in registry
    registry.register({
      chartId,
      memoryPath,
      client: globalClient,
      metadata: {
        sessionId: options?.sessionId,
        projectRoot: options?.projectRoot,
      }
    });
  }

  return globalClient;
}

export function setCoaiaClient(client: CoaiaClient): void {
  globalClient = client;
  currentMemoryPath = null;
}

/**
 * Get client for specific chart by ID (from registry)
 */
export function getChartClient(chartId: string): CoaiaClient | undefined {
  const registry = getChartRegistry();
  const session = registry.get(chartId);
  return session?.client;
}

/**
 * Get focused chart's client
 */
export function getFocusedClient(): CoaiaClient | undefined {
  const registry = getChartRegistry();
  const focused = registry.getFocused();
  return focused?.client;
}
