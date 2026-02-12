/**
 * Chart Registry
 * Manages multiple active chart sessions with port allocation and MCP client pooling
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { CoaiaClient } from '../mcp/coaia-client.js';

// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

export interface ChartSession {
  chartId: string;
  memoryPath: string;
  port: number;
  createdAt: string;
  lastAccessedAt: string;
  client?: CoaiaClient;
  visualizerPid?: number;
  metadata: {
    desiredOutcome?: string;
    projectRoot?: string;
    sessionId?: string;
  };
}

export interface RegistryState {
  sessions: Record<string, ChartSession>;
  allocatedPorts: number[];
  focusedChartId?: string;
}

// ═══════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════

const PORT_RANGE = { min: 3000, max: 3010 };
const REGISTRY_PATH = join(homedir(), '.config', 'miadi-code', 'chart-registry.json');

// ═══════════════════════════════════════════════════════════════════
// Chart Registry
// ═══════════════════════════════════════════════════════════════════

export class ChartRegistry {
  private state: RegistryState;

  constructor() {
    this.state = this.loadState();
  }

  // ─────────────────────────────────────────────────────────────────
  // State Persistence
  // ─────────────────────────────────────────────────────────────────

  private loadState(): RegistryState {
    if (existsSync(REGISTRY_PATH)) {
      try {
        const data = readFileSync(REGISTRY_PATH, 'utf8');
        return JSON.parse(data);
      } catch {
        // Corrupted state, start fresh
      }
    }

    return {
      sessions: {},
      allocatedPorts: [],
    };
  }

  private saveState(): void {
    const dir = join(homedir(), '.config', 'miadi-code');
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    // Omit non-serializable fields (client instances) before saving
    const serializableState = {
      ...this.state,
      sessions: Object.fromEntries(
        Object.entries(this.state.sessions).map(([id, session]) => [
          id,
          {
            chartId: session.chartId,
            memoryPath: session.memoryPath,
            port: session.port,
            createdAt: session.createdAt,
            lastAccessedAt: session.lastAccessedAt,
            visualizerPid: session.visualizerPid,
            metadata: session.metadata,
            // Omit client - not serializable
          }
        ])
      )
    };

    writeFileSync(REGISTRY_PATH, JSON.stringify(serializableState, null, 2));
  }

  // ─────────────────────────────────────────────────────────────────
  // Port Allocation
  // ─────────────────────────────────────────────────────────────────

  private allocatePort(): number {
    for (let port = PORT_RANGE.min; port <= PORT_RANGE.max; port++) {
      if (!this.state.allocatedPorts.includes(port)) {
        this.state.allocatedPorts.push(port);
        return port;
      }
    }

    throw new Error(`No available ports in range ${PORT_RANGE.min}-${PORT_RANGE.max}`);
  }

  private releasePort(port: number): void {
    const index = this.state.allocatedPorts.indexOf(port);
    if (index >= 0) {
      this.state.allocatedPorts.splice(index, 1);
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Session Management
  // ─────────────────────────────────────────────────────────────────

  register(options: {
    chartId: string;
    memoryPath: string;
    client?: CoaiaClient;
    metadata?: ChartSession['metadata'];
  }): ChartSession {
    const { chartId, memoryPath, client, metadata = {} } = options;

    // Reuse existing session if same memory path
    const existing = Object.values(this.state.sessions).find(
      s => s.memoryPath === memoryPath
    );

    if (existing) {
      existing.lastAccessedAt = new Date().toISOString();
      if (client) existing.client = client;
      if (metadata) existing.metadata = { ...existing.metadata, ...metadata };
      this.saveState();
      return existing;
    }

    // Create new session
    const port = this.allocatePort();
    const session: ChartSession = {
      chartId,
      memoryPath,
      port,
      createdAt: new Date().toISOString(),
      lastAccessedAt: new Date().toISOString(),
      client,
      metadata,
    };

    this.state.sessions[chartId] = session;
    this.saveState();

    return session;
  }

  unregister(chartId: string): void {
    const session = this.state.sessions[chartId];
    if (!session) return;

    // Cleanup
    if (session.client) {
      session.client.disconnect();
    }
    this.releasePort(session.port);

    delete this.state.sessions[chartId];

    // Clear focus if unregistering focused chart
    if (this.state.focusedChartId === chartId) {
      this.state.focusedChartId = undefined;
    }

    this.saveState();
  }

  get(chartId: string): ChartSession | undefined {
    const session = this.state.sessions[chartId];
    if (session) {
      session.lastAccessedAt = new Date().toISOString();
      this.saveState();
    }
    return session;
  }

  getByMemoryPath(memoryPath: string): ChartSession | undefined {
    return Object.values(this.state.sessions).find(
      s => s.memoryPath === memoryPath
    );
  }

  listAll(): ChartSession[] {
    return Object.values(this.state.sessions);
  }

  // ─────────────────────────────────────────────────────────────────
  // Focus Management
  // ─────────────────────────────────────────────────────────────────

  focus(chartId: string): void {
    if (!this.state.sessions[chartId]) {
      throw new Error(`Chart not registered: ${chartId}`);
    }

    this.state.focusedChartId = chartId;
    this.state.sessions[chartId].lastAccessedAt = new Date().toISOString();
    this.saveState();
  }

  getFocused(): ChartSession | undefined {
    if (!this.state.focusedChartId) return undefined;
    return this.state.sessions[this.state.focusedChartId];
  }

  // ─────────────────────────────────────────────────────────────────
  // Visualizer Tracking
  // ─────────────────────────────────────────────────────────────────

  setVisualizerPid(chartId: string, pid: number): void {
    const session = this.state.sessions[chartId];
    if (session) {
      session.visualizerPid = pid;
      this.saveState();
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Health & Cleanup
  // ─────────────────────────────────────────────────────────────────

  cleanup(): void {
    const now = Date.now();
    const staleThreshold = 24 * 60 * 60 * 1000; // 24 hours

    for (const [chartId, session] of Object.entries(this.state.sessions)) {
      const lastAccess = new Date(session.lastAccessedAt).getTime();
      if (now - lastAccess > staleThreshold) {
        this.unregister(chartId);
      }
    }
  }

  getStats(): {
    totalSessions: number;
    activePorts: number[];
    focusedChart?: string;
    oldestSession?: string;
  } {
    const sessions = this.listAll();
    const oldest = sessions.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )[0];

    return {
      totalSessions: sessions.length,
      activePorts: [...this.state.allocatedPorts],
      focusedChart: this.state.focusedChartId,
      oldestSession: oldest?.chartId,
    };
  }
}

// ═══════════════════════════════════════════════════════════════════
// Global Instance
// ═══════════════════════════════════════════════════════════════════

let globalRegistry: ChartRegistry | null = null;

export function getChartRegistry(): ChartRegistry {
  if (!globalRegistry) {
    globalRegistry = new ChartRegistry();
  }
  return globalRegistry;
}
