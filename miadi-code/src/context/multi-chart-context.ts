/**
 * Multi-Chart Context Manager
 * Coordinate operations across multiple chart sessions
 */

import { getChartRegistry, ChartSession } from '../registry/chart-registry.js';
import { CoaiaClient } from '../mcp/coaia-client.js';

// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

export interface ChartDependency {
  from: string; // chartId
  to: string;   // chartId
  actionStep?: string; // Optional specific action dependency
  createdAt: string;
}

export interface CrossChartProgress {
  totalCharts: number;
  totalActions: number;
  completedActions: number;
  overallProgress: number;
  byChart: Record<string, {
    progress: number;
    actionCount: number;
    completedCount: number;
  }>;
}

export interface MultiChartContext {
  chartIds: string[];
  dependencies: ChartDependency[];
  createdAt: string;
  name?: string;
}

// ═══════════════════════════════════════════════════════════════════
// Multi-Chart Context Manager
// ═══════════════════════════════════════════════════════════════════

export class MultiChartContextManager {
  private contexts: Map<string, MultiChartContext>;
  private dependencies: ChartDependency[];

  constructor() {
    this.contexts = new Map();
    this.dependencies = [];
  }

  // ─────────────────────────────────────────────────────────────────
  // Context Management
  // ─────────────────────────────────────────────────────────────────

  createContext(name: string, chartIds: string[]): MultiChartContext {
    const context: MultiChartContext = {
      chartIds,
      dependencies: [],
      createdAt: new Date().toISOString(),
      name,
    };

    this.contexts.set(name, context);
    return context;
  }

  getContext(name: string): MultiChartContext | undefined {
    return this.contexts.get(name);
  }

  listContexts(): MultiChartContext[] {
    return Array.from(this.contexts.values());
  }

  // ─────────────────────────────────────────────────────────────────
  // Dependency Management
  // ─────────────────────────────────────────────────────────────────

  addDependency(from: string, to: string, actionStep?: string): ChartDependency {
    const dependency: ChartDependency = {
      from,
      to,
      actionStep,
      createdAt: new Date().toISOString(),
    };

    this.dependencies.push(dependency);
    return dependency;
  }

  getDependencies(chartId?: string): ChartDependency[] {
    if (!chartId) return this.dependencies;

    return this.dependencies.filter(
      d => d.from === chartId || d.to === chartId
    );
  }

  getBlockedCharts(chartId: string): string[] {
    // Charts that depend on this chart
    return this.dependencies
      .filter(d => d.to === chartId)
      .map(d => d.from);
  }

  getBlockingCharts(chartId: string): string[] {
    // Charts that this chart depends on
    return this.dependencies
      .filter(d => d.from === chartId)
      .map(d => d.to);
  }

  removeDependency(from: string, to: string): void {
    this.dependencies = this.dependencies.filter(
      d => !(d.from === from && d.to === to)
    );
  }

  // ─────────────────────────────────────────────────────────────────
  // Cross-Chart Operations
  // ─────────────────────────────────────────────────────────────────

  async getUnifiedProgress(): Promise<CrossChartProgress> {
    const registry = getChartRegistry();
    const sessions = registry.listAll();

    let totalActions = 0;
    let completedActions = 0;
    const byChart: CrossChartProgress['byChart'] = {};

    for (const session of sessions) {
      if (!session.client) continue;

      try {
        const charts = await session.client.listActiveCharts();
        for (const chart of charts) {
          const actionCount = chart.actionSteps?.length || 0;
          const completed = chart.actionSteps?.filter((a: any) => a.completed).length || 0;
          const progress = actionCount > 0 ? completed / actionCount : 0;

          totalActions += actionCount;
          completedActions += completed;

          byChart[session.chartId] = {
            progress,
            actionCount,
            completedCount: completed,
          };
        }
      } catch {
        // Skip charts that fail to load
        continue;
      }
    }

    return {
      totalCharts: sessions.length,
      totalActions,
      completedActions,
      overallProgress: totalActions > 0 ? completedActions / totalActions : 0,
      byChart,
    };
  }

  async executeInContext(
    contextName: string,
    operation: (client: CoaiaClient, chartId: string) => Promise<void>
  ): Promise<void> {
    const context = this.contexts.get(contextName);
    if (!context) {
      throw new Error(`Context not found: ${contextName}`);
    }

    const registry = getChartRegistry();
    const errors: string[] = [];

    for (const chartId of context.chartIds) {
      const session = registry.get(chartId);
      if (!session?.client) {
        errors.push(`No client for chart: ${chartId}`);
        continue;
      }

      try {
        await operation(session.client, chartId);
      } catch (e: any) {
        errors.push(`${chartId}: ${e.message}`);
      }
    }

    if (errors.length > 0) {
      throw new Error(`Errors in context execution:\n${errors.join('\n')}`);
    }
  }

  async copyAction(
    fromChartId: string,
    toChartId: string,
    actionName: string
  ): Promise<void> {
    const registry = getChartRegistry();
    const fromSession = registry.get(fromChartId);
    const toSession = registry.get(toChartId);

    if (!fromSession?.client || !toSession?.client) {
      throw new Error('Chart sessions not found or missing clients');
    }

    // Get action from source chart
    const charts = await fromSession.client.listActiveCharts();
    const sourceChart = charts.find(c => c.chartId === fromChartId);
    if (!sourceChart) {
      throw new Error(`Chart not found: ${fromChartId}`);
    }

    const action = sourceChart.actionSteps?.find((a: any) => a.name === actionName);
    if (!action) {
      throw new Error(`Action not found: ${actionName}`);
    }

    // Add action to target chart
    await toSession.client.addActionStep(
      toChartId,
      action.title || action.name,
      action.currentReality || 'Copied from another chart'
    );
  }

  async mergeProgress(
    workingChartId: string,
    mainChartId: string
  ): Promise<{ merged: number; skipped: number }> {
    const registry = getChartRegistry();
    const workingSession = registry.get(workingChartId);
    const mainSession = registry.get(mainChartId);

    if (!workingSession?.client || !mainSession?.client) {
      throw new Error('Chart sessions not found or missing clients');
    }

    // Get completed actions from working chart
    const workingCharts = await workingSession.client.listActiveCharts();
    const workingChart = workingCharts.find(c => c.chartId === workingChartId);
    if (!workingChart) {
      throw new Error(`Working chart not found: ${workingChartId}`);
    }

    const completedActions = workingChart.actionSteps?.filter((a: any) => a.completed) || [];

    let merged = 0;
    let skipped = 0;

    // Copy completed actions to main chart
    for (const action of completedActions) {
      try {
        await this.copyAction(workingChartId, mainChartId, action.name);
        // Mark as complete in main chart
        await mainSession.client.markActionComplete(mainChartId, action.name);
        merged++;
      } catch {
        skipped++;
      }
    }

    return { merged, skipped };
  }

  // ─────────────────────────────────────────────────────────────────
  // Analysis & Insights
  // ─────────────────────────────────────────────────────────────────

  getDependencyGraph(): Record<string, string[]> {
    const graph: Record<string, string[]> = {};

    for (const dep of this.dependencies) {
      if (!graph[dep.from]) {
        graph[dep.from] = [];
      }
      graph[dep.from].push(dep.to);
    }

    return graph;
  }

  detectCycles(): string[][] {
    const graph = this.getDependencyGraph();
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (node: string, path: string[]): void => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const neighbors = graph[node] || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          dfs(neighbor, [...path]);
        } else if (recursionStack.has(neighbor)) {
          // Cycle detected
          const cycleStart = path.indexOf(neighbor);
          cycles.push([...path.slice(cycleStart), neighbor]);
        }
      }

      recursionStack.delete(node);
    };

    for (const node of Object.keys(graph)) {
      if (!visited.has(node)) {
        dfs(node, []);
      }
    }

    return cycles;
  }

  getCriticalPath(): string[] {
    // Simple topological sort to find longest path
    const graph = this.getDependencyGraph();
    const inDegree: Record<string, number> = {};
    const distance: Record<string, number> = {};

    // Initialize
    for (const node of Object.keys(graph)) {
      inDegree[node] = 0;
      distance[node] = 0;
    }

    for (const deps of Object.values(graph)) {
      for (const dep of deps) {
        inDegree[dep] = (inDegree[dep] || 0) + 1;
      }
    }

    // Find nodes with no dependencies (start nodes)
    const queue: string[] = [];
    for (const [node, degree] of Object.entries(inDegree)) {
      if (degree === 0) {
        queue.push(node);
      }
    }

    // Process queue
    while (queue.length > 0) {
      const node = queue.shift()!;
      const neighbors = graph[node] || [];

      for (const neighbor of neighbors) {
        distance[neighbor] = Math.max(distance[neighbor], distance[node] + 1);
        inDegree[neighbor]--;
        if (inDegree[neighbor] === 0) {
          queue.push(neighbor);
        }
      }
    }

    // Find longest path
    let maxDistance = 0;
    let endNode = '';
    for (const [node, dist] of Object.entries(distance)) {
      if (dist > maxDistance) {
        maxDistance = dist;
        endNode = node;
      }
    }

    // Reconstruct path
    const path: string[] = [endNode];
    let current = endNode;
    while (distance[current] > 0) {
      for (const [node, neighbors] of Object.entries(graph)) {
        if (neighbors.includes(current) && distance[node] === distance[current] - 1) {
          path.unshift(node);
          current = node;
          break;
        }
      }
    }

    return path;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Global Instance
// ═══════════════════════════════════════════════════════════════════

let globalContextManager: MultiChartContextManager | null = null;

export function getMultiChartContext(): MultiChartContextManager {
  if (!globalContextManager) {
    globalContextManager = new MultiChartContextManager();
  }
  return globalContextManager;
}
