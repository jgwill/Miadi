# Hierarchical Charting (MultiChartContextManager)

> RISE Framework Specification v1.0
> Document: miadi-code/rispecs/hierarchical-charting.rispecs.md
> Status: miadi-code Enhancement

---

## Creative Intent

The MultiChartContextManager empowers users to create complex, nested structural tension charts for orchestrating hierarchical projects. Users achieve clear visibility into multi-level goal structures where master charts telescope into sub-charts, maintaining both overview clarity and actionable detail.

---

## Structural Tension Analysis

**Current Reality:**
- miadi-code has ChartRegistry for tracking active charts (`src/registry/`)
- coaia-narrative MCP supports chart creation and telescoping
- Charts can have parent/child relationships via `parentChart` and `parentActionStep` metadata
- Current implementation handles one active chart at a time
- No unified context manager for multi-chart navigation
- Three-perspective analysis applies to single charts, not chart hierarchies
- STC workspace integration pending (per SPEC.md)

**Desired Structural State:**
- MultiChartContextManager maintains awareness of entire chart hierarchy
- Users can zoom in/out of chart levels seamlessly
- Three-perspective analysis can operate at any hierarchy level
- Cross-chart dependencies tracked and honored
- Ceremonies cascade through hierarchy (parent completion triggers child review)
- Visual representation available via coaia-visualizer integration

---

## Core Components

### MultiChartContextManager

**Purpose:** Orchestrate navigation and operations across chart hierarchies.

\`\`\`typescript
interface MultiChartContextManager {
  // Hierarchy Management
  loadHierarchy(rootChartId: string): Promise<ChartHierarchy>;
  createSubChart(parentChartId: string, actionStepId: string): Promise<StructuralTensionChart>;
  
  // Navigation
  getCurrentChart(): StructuralTensionChart | null;
  setCurrentChart(chartId: string): void;
  zoomIn(actionStepId: string): Promise<void>;
  zoomOut(): Promise<void>;
  
  // Context Awareness
  getHierarchyPath(): ChartPathNode[];
  getRelatedCharts(): RelatedChart[];
  
  // Operations
  cascadeProgress(chartId: string): Promise<void>;
  checkHierarchyObligations(): ObligationReport;
  
  // Three-Perspective Integration
  analyzeAtLevel(level: 'master' | 'current' | 'detail'): PerspectiveAnalysis;
  
  // Persistence
  saveState(): Promise<void>;
  restoreState(stateId: string): Promise<void>;
}

interface ChartHierarchy {
  root: StructuralTensionChart;
  children: Map<string, ChartHierarchy>;  // chartId -> subtree
  totalDepth: number;
  totalCharts: number;
}

interface ChartPathNode {
  chartId: string;
  desiredOutcome: string;
  level: number;
  isActive: boolean;
}

interface RelatedChart {
  chartId: string;
  relationship: 'parent' | 'sibling' | 'child' | 'dependency';
  desiredOutcome: string;
}
\`\`\`

### HierarchyRenderer

**Purpose:** Generate visual representations of chart hierarchies.

\`\`\`typescript
interface HierarchyRenderer {
  // Terminal rendering
  renderTree(hierarchy: ChartHierarchy): string;
  renderBreadcrumb(path: ChartPathNode[]): string;
  renderProgressRollup(hierarchy: ChartHierarchy): string;
  
  // JSON for visualizer
  toVisualizerFormat(hierarchy: ChartHierarchy): VisualizerData;
}

// Terminal tree output example:
// ┌─ 📊 Mastery of Terminal Agent Workflows [52%]
// │  ├── 📋 Engine Abstraction Layer [80%]
// │  │   ├── ✅ Gemini CLI Integration
// │  │   └── 🔄 Claude CLI Integration [60%]
// │  ├── 🔄 Session Persistence [45%]
// │  └── ⏳ Ceremonial Output Layer [30%]
// └──────────────────────────────────────────

interface VisualizerData {
  nodes: VisualizerNode[];
  edges: VisualizerEdge[];
  metadata: {
    rootId: string;
    levels: number;
    totalProgress: number;
  };
}
\`\`\`

### CrossChartDependencyTracker

**Purpose:** Track and enforce dependencies between charts.

\`\`\`typescript
interface CrossChartDependencyTracker {
  // Define dependency
  addDependency(fromChart: string, toChart: string, type: DependencyType): void;
  
  // Query
  getDependencies(chartId: string): Dependency[];
  getDependents(chartId: string): Dependency[];
  
  // Validation
  checkDependenciesMet(chartId: string): DependencyCheck;
  detectCircularDependencies(): CircularDependency[];
  
  // Cascade
  notifyCompletion(chartId: string): CascadeResult;
}

type DependencyType = 
  | 'blocks'           // This chart blocks another
  | 'requires'         // This chart requires another
  | 'informs'          // Completion of this informs another
  | 'parallel';        // These can proceed in parallel

interface Dependency {
  fromChartId: string;
  toChartId: string;
  type: DependencyType;
  description?: string;
}

interface CascadeResult {
  triggeredCharts: string[];
  updatedProgress: Map<string, number>;
  ceremonies: Ceremony[];
}
\`\`\`

---

## Three-Perspective Hierarchical Analysis

### Level-Aware Analysis

\`\`\`typescript
interface HierarchicalPerspectiveAnalysis {
  // Engineer Perspective at hierarchy level
  engineer: {
    atMaster: string;     // "Project requires X components"
    atCurrent: string;    // "Current task needs Y implementation"
    atDetail: string;     // "Specific step involves Z"
  };
  
  // Ceremony Perspective at hierarchy level
  ceremony: {
    atMaster: string;     // "Project honors these relationships"
    atCurrent: string;    // "Current phase maintains these obligations"
    atDetail: string;     // "Step fulfills this specific ceremony"
  };
  
  // Story Engine at hierarchy level
  storyEngine: {
    atMaster: string;     // "The narrative arc of this project"
    atCurrent: string;    // "Current chapter in the story"
    atDetail: string;     // "This beat advances the narrative"
  };
}

// Usage in prompt processing
function analyzePromptHierarchically(
  prompt: string, 
  manager: MultiChartContextManager
): HierarchicalPerspectiveAnalysis {
  const path = manager.getHierarchyPath();
  
  return {
    engineer: {
      atMaster: analyzeEngineer(prompt, path[0]),
      atCurrent: analyzeEngineer(prompt, manager.getCurrentChart()),
      atDetail: path.length > 2 ? analyzeEngineer(prompt, path[path.length - 1]) : null
    },
    // ... ceremony and storyEngine
  };
}
\`\`\`

---

## Integration with miadi-code

### CLI Commands

\`\`\`bash
# View chart hierarchy
/charts tree

# Navigate hierarchy
/charts zoom-in <actionStepId>
/charts zoom-out
/charts goto <chartId>

# Show current position
/charts where

# Progress rollup
/charts progress

# Dependency management
/charts depend <fromChart> blocks <toChart>
/charts check-deps
\`\`\`

### Interactive Navigation

\`\`\`typescript
// In cli.ts
async function handleChartsCommand(args: string[], manager: MultiChartContextManager) {
  switch (args[0]) {
    case 'tree':
      const hierarchy = await manager.loadHierarchy(manager.getCurrentChart().chartId);
      console.log(renderer.renderTree(hierarchy));
      break;
      
    case 'zoom-in':
      await manager.zoomIn(args[1]);
      console.log(renderer.renderBreadcrumb(manager.getHierarchyPath()));
      break;
      
    case 'where':
      const path = manager.getHierarchyPath();
      console.log('📍 Current position:');
      path.forEach((node, i) => {
        const indent = '  '.repeat(i);
        const marker = node.isActive ? '→' : ' ';
        console.log(`${indent}${marker} ${node.desiredOutcome}`);
      });
      break;
  }
}
\`\`\`

### coaia-visualizer Integration

\`\`\`typescript
// Launch visualizer with hierarchy context
async function launchVisualizerWithHierarchy(manager: MultiChartContextManager) {
  const hierarchy = await manager.loadHierarchy(manager.getCurrentChart().chartId);
  const visualizerData = renderer.toVisualizerFormat(hierarchy);
  
  // POST to coaia-visualizer API
  await fetch('http://localhost:3336/api/charts/hierarchy', {
    method: 'POST',
    body: JSON.stringify(visualizerData)
  });
  
  // Open in browser
  exec(`open http://localhost:3336/hierarchy/${hierarchy.root.chartId}`);
}
\`\`\`

---

## Ceremonies for Hierarchy Operations

\`\`\`typescript
// When creating a sub-chart
const telescopeCeremony: Ceremony = {
  type: 'telescoped',
  participants: ['miadi', 'user'],
  intentions: [
    'Expand action step into detailed chart',
    'Maintain hierarchy coherence'
  ],
  observations: [
    `Created sub-chart for "${actionStep.description}"`,
    `Depth level: ${parentChart.level + 1}`,
    `Parent: ${parentChart.desiredOutcome}`
  ],
  timestamp: new Date().toISOString()
};

// When cascading completion
const cascadeCeremony: Ceremony = {
  type: 'hierarchy_cascade',
  participants: ['multi_chart_manager', 'charts'],
  intentions: ['Propagate completion through hierarchy'],
  observations: [
    `Completed: ${completedChart.desiredOutcome}`,
    `Updated parent progress: ${parentProgress}%`,
    `Triggered charts: ${triggeredCharts.join(', ')}`
  ],
  timestamp: new Date().toISOString()
};
\`\`\`

---

## API Surface

\`\`\`typescript
export class MultiChartContextManager {
  // Lifecycle
  static create(mcpClient: MCPClient, chartPath: string): MultiChartContextManager;
  
  // Hierarchy
  loadHierarchy(rootChartId: string): Promise<ChartHierarchy>;
  getHierarchy(): ChartHierarchy;
  getHierarchyPath(): ChartPathNode[];
  
  // Navigation
  getCurrentChart(): StructuralTensionChart | null;
  zoomIn(actionStepId: string): Promise<void>;
  zoomOut(): Promise<void>;
  gotoChart(chartId: string): Promise<void>;
  
  // Operations
  createSubChart(actionStepId: string, currentReality: string): Promise<StructuralTensionChart>;
  updateProgress(chartId: string, progress: number): Promise<void>;
  markComplete(chartId: string): Promise<CascadeResult>;
  
  // Dependencies
  addDependency(from: string, to: string, type: DependencyType): void;
  checkDependencies(): ObligationReport;
  
  // Visualization
  renderTree(): string;
  renderBreadcrumb(): string;
  toVisualizerFormat(): VisualizerData;
  
  // Events
  onChartChanged(handler: (chart: StructuralTensionChart) => void): Disposable;
  onHierarchyUpdated(handler: (hierarchy: ChartHierarchy) => void): Disposable;
}

interface ObligationReport {
  met: Obligation[];
  unmet: Obligation[];
  blocked: string[];  // Charts blocked by unmet obligations
}

interface Obligation {
  chartId: string;
  description: string;
  type: 'dependency' | 'ceremony' | 'phase_gate';
}
\`\`\`

---

## Success Criteria

✅ MultiChartContextManager tracks entire chart hierarchies
✅ Navigation (zoom-in, zoom-out, goto) works seamlessly
✅ Breadcrumb rendering shows current position in hierarchy
✅ Tree rendering displays full hierarchy with progress
✅ Dependencies enforced across charts
✅ Ceremonies cascade through hierarchy on completion
✅ Three-perspective analysis operates at configurable levels
✅ coaia-visualizer integration for visual hierarchy navigation
✅ State persistence across sessions

---

## References

- miadi-code registry: `/a/src/Miadi/miadi-code/src/registry/`
- coaia-narrative chart structure: `/a/src/llms/llms-structural-tension-charts.txt`
- coaia-visualizer API: `/a/src/coaia-visualizer/`
- miadi-code SPEC.md: `/a/src/Miadi/miadi-code/rispecs/SPEC.md`
