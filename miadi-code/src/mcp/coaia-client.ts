/**
 * COAIA MCP Client - Chart Operations
 * Provides structural tension charts and narrative beat functionality
 */

import {
  CoaiaChart,
  CoaiaActionStep,
  NarrativeBeat,
  PerspectiveType
} from '../types.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { loadConfig } from '../config.js';
import { requiresFeature } from '../engines/features.js';
import { resolveChartPath } from '../chart-paths.js';
import { getChartRegistry } from '../registry/chart-registry.js';
import { FileChartClient } from './file-chart-client.js';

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
  perspective_types?: PerspectiveType[];
  /** @deprecated use perspective_types (coaia-narrative 0.17.0 still accepts universes) */
  universes?: PerspectiveType[];
  fourDirections?: {
    north_vision?: string;
    east_intention?: string;
    south_emotion?: string;
    west_introspection?: string;
  };
}

// ═══════════════════════════════════════════════════════════════════
// Direct Stdio MCP Client (bypasses SDK for reliability)
// ═══════════════════════════════════════════════════════════════════

export class DirectStdioCoaiaClient implements CoaiaClient {
  private process: ChildProcess | null = null;
  private requestId = 0;
  private pendingRequests: Map<number, { resolve: (value: any) => void; reject: (error: any) => void }> = new Map();
  private buffer = '';
  private memoryPath: string;
  private chartId: string;
  private serverReady: Promise<void> | null = null;
  private serverReadyResolve: (() => void) | null = null;

  constructor(config: {
    memoryPath: string;
    chartId?: string;
  }) {
    this.memoryPath = config.memoryPath;
    this.chartId = config.chartId || 'default';
  }

  get serverPid(): number | undefined {
    return this.process?.pid;
  }

  private async ensureConnected(): Promise<void> {
    if (this.process && this.serverReady) {
      console.error('[MCP] Already connected, PID:', this.process.pid);
      return this.serverReady;
    }

    console.error('[MCP] Starting direct stdio connection...');
    console.error('[MCP] Memory path:', this.memoryPath);

    // Create promise that resolves when server is ready
    this.serverReady = new Promise<void>((resolve) => {
      this.serverReadyResolve = resolve;
    });

    this.process = spawn('npx', [
      '-y',
      'coaia-narrative',
      '--memory-path',
      this.memoryPath
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        COAIAV_MEMORY_PATH: this.memoryPath
      }
    });

    console.error('[MCP] Process spawned, PID:', this.process.pid);

    // Log spawn event
    this.process.on('spawn', () => {
      console.error('[MCP] Process spawn event fired');
    });

    if (!this.process.stdout || !this.process.stderr || !this.process.stdin) {
      throw new Error('Process stdio streams not available');
    }

    console.error('[MCP] Stdio streams verified');

    // Handle stdout (JSON-RPC responses)
    this.process.stdout.on('data', (data) => {
      const chunk = data.toString();
      console.error('[MCP] Received data:', chunk.substring(0, 100));

      this.buffer += chunk;
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;

        // Server banner signals ready state
        if (line.includes('COAIA Narrative')) {
          console.error('[MCP] Server banner received - server ready');
          if (this.serverReadyResolve) {
            this.serverReadyResolve();
            this.serverReadyResolve = null;
          }
          continue;
        }

        try {
          const response = JSON.parse(line);
          console.error('[MCP] Parsed response for ID:', response.id);
          const pending = this.pendingRequests.get(response.id);
          if (pending) {
            this.pendingRequests.delete(response.id);
            if (response.error) {
              pending.reject(new Error(response.error.message || 'MCP error'));
            } else {
              pending.resolve(response.result);
            }
          } else {
            console.error('[MCP] No pending request for ID:', response.id);
          }
        } catch (e) {
          console.error('[MCP] Failed to parse response:', line.substring(0, 100));
        }
      }
    });

    // Handle stderr (server logs, errors, and banner)
    this.process.stderr.on('data', (data) => {
      const msg = data.toString().trim();
      console.error('[MCP stderr] Received:', msg.substring(0, 100));
      if (msg) {
        console.error('[MCP Server]', msg);

        // Server banner signals ready state
        if (msg.includes('COAIA Narrative') && this.serverReadyResolve) {
          console.error('[MCP] Server ready signal detected');
          this.serverReadyResolve();
          this.serverReadyResolve = null;
        }
      }
    });

    // Handle process errors
    this.process.on('error', (err) => {
      console.error('[MCP] Process error:', err);
    });

    // Handle process exit
    this.process.on('exit', (code, signal) => {
      console.error('[MCP] Server exited with code:', code, 'signal:', signal);
      console.error('[MCP] Exit timestamp:', new Date().toISOString());
      if (this.serverReadyResolve) {
        console.error('[MCP] Server exited before ready signal');
      }
      this.process = null;
      // Reject all pending requests
      for (const [id, pending] of this.pendingRequests) {
        pending.reject(new Error('MCP server exited'));
      }
      this.pendingRequests.clear();
    });

    console.error('[MCP] Event handlers attached, waiting for server banner...');
    console.error('[MCP] stderr readable:', this.process.stderr.readable);
    console.error('[MCP] stderr paused:', this.process.stderr.isPaused());

    // Wait for server banner (with timeout)
    await Promise.race([
      this.serverReady,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Server startup timeout')), 5000)
      )
    ]);

    console.error('[MCP] Direct stdio connection established');
  }

  private async callTool(name: string, args: Record<string, any>): Promise<any> {
    await this.ensureConnected();

    const id = ++this.requestId;
    const request = {
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: {
        name,
        arguments: args
      }
    };

    console.error('[MCP] Sending request:', id, name);

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });

      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          console.error('[MCP] Request timeout:', id, name);
          reject(new Error(`MCP request timeout: ${name}`));
        }
      }, 10000);

      const requestStr = JSON.stringify(request) + '\n';
      console.error('[MCP] Writing to stdin:', requestStr.substring(0, 100));
      this.process!.stdin!.write(requestStr);
    }).then((result: any) => {
      // Extract content from MCP response
      if (result.content?.[0]?.text) {
        try {
          return JSON.parse(result.content[0].text);
        } catch {
          return result.content[0].text;
        }
      }
      return result;
    });
  }

  // Chart operations
  async listActiveCharts(): Promise<any[]> {
    const result = await this.callTool('list_active_charts', {});
    return result.charts || [];
  }

  async getChart(chartId: string): Promise<any | null> {
    const result = await this.callTool('get_chart_details', { chartId });
    return result.chart || null;
  }

  async createChart(desiredOutcome: string, currentReality: string, dueDate?: string): Promise<any> {
    return this.callTool('create_structural_tension_chart', {
      desiredOutcome,
      currentReality,
      dueDate
    });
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
    const chart = await this.getChart(chartId);
    return chart?.progress || 0;
  }

  // Action step operations
  async addActionStep(chartId: string, actionStepTitle: string, currentReality: string, dueDate?: string): Promise<any> {
    return this.callTool('manage_action_step', {
      chartId,
      actionDescription: actionStepTitle,
      currentReality,
      dueDate,
      mode: 'add'
    });
  }

  async updateActionStep(chartId: string, actionName: string, description: string): Promise<any> {
    throw new Error('updateActionStep not directly supported');
  }

  async markActionComplete(chartId: string, actionStepName: string): Promise<void> {
    await this.callTool('mark_action_complete', {
      chartId,
      actionStepId: actionStepName
    });
  }

  async updateActionProgress(chartId: string, actionStepName: string, progressObservation: string): Promise<any> {
    const chart = await this.getChart(chartId);
    if (chart) {
      return this.updateCurrentReality(chartId, [progressObservation]);
    }
    throw new Error('Chart not found');
  }

  async toggleActionCompletion(chartId: string, actionName: string): Promise<void> {
    throw new Error('toggleActionCompletion not supported');
  }

  async deleteActionStep(chartId: string, actionName: string): Promise<void> {
    throw new Error('deleteActionStep not supported');
  }

  async updateCurrentReality(chartId: string, newObservations: string[]): Promise<any> {
    return this.callTool('add_current_reality_observation', {
      chartId,
      observations: newObservations
    });
  }

  async createNarrativeBeat(params: CreateBeatParams): Promise<any> {
    return this.callTool('create_narrative_beat', params);
  }

  async listNarrativeBeats(chartId?: string): Promise<any[]> {
    const result = await this.callTool('list_narrative_beats', { chartId });
    return result.beats || [];
  }

  async disconnect(): Promise<void> {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════
// Remote MCP COAIA Client (coaia-visualizer MCP server) - DEPRECATED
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
        capabilities: {}
        // Don't override jsonSchemaValidator - let SDK use default
      }
    );
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    console.error('[MCP] Connecting to MCP server...');
    await this.transport.start();
    console.error('[MCP] Transport started');

    try {
      // Add timeout to client.connect
      await Promise.race([
        this.client.connect(this.transport).then(() => {
          console.error('[MCP] client.connect() resolved');
        }),
        new Promise((_, reject) =>
          setTimeout(() => {
            console.error('[MCP] Connect timeout triggered!');
            reject(new Error('MCP connect timeout after 5s'));
          }, 5000)
        )
      ]);

      console.error('[MCP] Client connected');
      this.connected = true;
    } catch (error) {
      console.error('[MCP] Connection error:', error);
      throw error;
    }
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
    try {
      const result = await Promise.race([
        this.callTool('list_active_charts', {}),
        new Promise((_, reject) => setTimeout(() => reject(new Error('MCP timeout after 5s')), 5000))
      ]);
      return (result as any).charts || [];
    } catch (error: any) {
      console.error('[MCP] listActiveCharts error:', error.message);
      throw error;
    }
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

    // Use file-based client for now (MCP client has connection issues)
    globalClient = new FileChartClient({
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
