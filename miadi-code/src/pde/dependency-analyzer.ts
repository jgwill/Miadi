/**
 * Dependency Analyzer - PDE Layer 2
 * 
 * Builds dependency graphs from classified intents.
 * Determines execution order and parallelization opportunities.
 */

import {
  ClassifiedIntent,
  DependencyEdge,
  DependencyNode,
  DependencyGraph,
  IntentType,
} from './pde-types.js';

// Rules for automatic dependency detection
const DEPENDENCY_RULES: Record<IntentType, IntentType[]> = {
  // CREATION typically comes first
  CREATION: [],
  // MODIFICATION requires something to exist
  MODIFICATION: ['CREATION'],
  // ANALYSIS can happen on existing or new things
  ANALYSIS: [],
  // VALIDATION requires something to validate
  VALIDATION: ['CREATION', 'MODIFICATION'],
  // INTEGRATION requires components to exist
  INTEGRATION: ['CREATION', 'MODIFICATION'],
  // COMMUNICATION can happen at any point
  COMMUNICATION: [],
};

// Types that can run in parallel
const PARALLELIZABLE_TYPES: IntentType[] = ['ANALYSIS', 'COMMUNICATION'];

/**
 * Detect if intent B depends on intent A based on type rules
 */
function detectTypeDependency(intentA: ClassifiedIntent, intentB: ClassifiedIntent): boolean {
  const dependsOnTypes = DEPENDENCY_RULES[intentB.type] || [];
  return dependsOnTypes.includes(intentA.type);
}

/**
 * Detect data flow dependencies from descriptions
 */
function detectDataFlowDependency(intentA: ClassifiedIntent, intentB: ClassifiedIntent): boolean {
  // Simple keyword overlap detection
  const wordsA = intentA.description.toLowerCase().split(/\s+/);
  const wordsB = intentB.description.toLowerCase().split(/\s+/);
  
  // Filter out common words
  const commonWords = ['the', 'a', 'an', 'to', 'and', 'or', 'with', 'for', 'on', 'in'];
  const significantA = wordsA.filter(w => w.length > 3 && !commonWords.includes(w));
  const significantB = wordsB.filter(w => w.length > 3 && !commonWords.includes(w));
  
  // Check for shared significant words (potential data flow)
  const overlap = significantA.filter(w => significantB.includes(w));
  return overlap.length > 0;
}

/**
 * Build dependency graph from classified intents
 */
export function buildDependencyGraph(intents: ClassifiedIntent[]): DependencyGraph {
  const nodes = new Map<string, DependencyNode>();
  const edges: DependencyEdge[] = [];
  
  // Initialize nodes
  for (const intent of intents) {
    nodes.set(intent.intentId, {
      intentId: intent.intentId,
      intent,
      dependencies: [],
      dependents: [],
      parallelizable: PARALLELIZABLE_TYPES.includes(intent.type),
      depth: 0,
    });
  }
  
  // Detect dependencies between all intent pairs
  for (let i = 0; i < intents.length; i++) {
    for (let j = 0; j < intents.length; j++) {
      if (i === j) continue;
      
      const intentA = intents[i];
      const intentB = intents[j];
      
      // Check type-based dependency
      if (detectTypeDependency(intentA, intentB)) {
        edges.push({
          from: intentA.intentId,
          to: intentB.intentId,
          type: 'prerequisite',
          description: `${intentB.type} depends on ${intentA.type}`,
        });
        
        const nodeA = nodes.get(intentA.intentId)!;
        const nodeB = nodes.get(intentB.intentId)!;
        nodeB.dependencies.push(intentA.intentId);
        nodeA.dependents.push(intentB.intentId);
      }
      
      // Check data flow dependency
      if (detectDataFlowDependency(intentA, intentB) && i < j) {
        // Only add if not already a prerequisite
        const existingEdge = edges.find(e => 
          e.from === intentA.intentId && e.to === intentB.intentId
        );
        if (!existingEdge) {
          edges.push({
            from: intentA.intentId,
            to: intentB.intentId,
            type: 'data_flow',
            description: 'Shared context detected',
          });
        }
      }
    }
  }
  
  // Calculate depths
  const calculateDepth = (nodeId: string, visited: Set<string>): number => {
    if (visited.has(nodeId)) return -1; // Cycle detected
    visited.add(nodeId);
    
    const node = nodes.get(nodeId)!;
    if (node.dependencies.length === 0) {
      return 0;
    }
    
    let maxDepth = 0;
    for (const depId of node.dependencies) {
      const depDepth = calculateDepth(depId, new Set(visited));
      if (depDepth === -1) return -1; // Propagate cycle
      maxDepth = Math.max(maxDepth, depDepth + 1);
    }
    
    return maxDepth;
  };
  
  let hasCycles = false;
  let maxDepth = 0;
  
  for (const [nodeId, node] of nodes) {
    const depth = calculateDepth(nodeId, new Set());
    if (depth === -1) {
      hasCycles = true;
      node.depth = -1;
    } else {
      node.depth = depth;
      maxDepth = Math.max(maxDepth, depth);
    }
  }
  
  // Generate execution order (topological sort by depth)
  const executionOrder: string[][] = [];
  if (!hasCycles) {
    for (let d = 0; d <= maxDepth; d++) {
      const atDepth = Array.from(nodes.values())
        .filter(n => n.depth === d)
        .map(n => n.intentId);
      if (atDepth.length > 0) {
        executionOrder.push(atDepth);
      }
    }
  }
  
  return {
    nodes,
    edges,
    hasCycles,
    maxDepth,
    executionOrder,
  };
}

/**
 * Format dependency graph for display
 */
export function formatDependencyGraph(graph: DependencyGraph): string {
  const lines: string[] = [];
  
  lines.push('🔗 Dependency Graph');
  lines.push('═'.repeat(50));
  
  if (graph.hasCycles) {
    lines.push('\n⚠️  Warning: Circular dependencies detected!');
  }
  
  lines.push(`\nDepth: ${graph.maxDepth} levels`);
  lines.push(`Edges: ${graph.edges.length} dependencies`);
  
  // Show nodes by depth
  if (graph.executionOrder.length > 0) {
    lines.push('\n📊 Execution Order:');
    for (let i = 0; i < graph.executionOrder.length; i++) {
      const stage = graph.executionOrder[i];
      const parallel = stage.length > 1 ? ' [parallel]' : '';
      lines.push(`\n  Stage ${i + 1}${parallel}:`);
      for (const nodeId of stage) {
        const node = graph.nodes.get(nodeId)!;
        const parallelMark = node.parallelizable ? '∥' : '→';
        lines.push(`    ${parallelMark} ${node.intent.description}`);
      }
    }
  }
  
  // Show edges
  if (graph.edges.length > 0) {
    lines.push('\n📈 Dependencies:');
    for (const edge of graph.edges) {
      const fromNode = graph.nodes.get(edge.from)!;
      const toNode = graph.nodes.get(edge.to)!;
      const arrow = edge.type === 'prerequisite' ? '→' : '⇢';
      lines.push(`  ${fromNode.intent.description.slice(0, 25)} ${arrow} ${toNode.intent.description.slice(0, 25)}`);
      if (edge.description) {
        lines.push(`    (${edge.description})`);
      }
    }
  }
  
  return lines.join('\n');
}

/**
 * Get parallelizable groups from execution order
 */
export function getParallelGroups(graph: DependencyGraph): { sequential: string[], parallel: string[][] } {
  const sequential: string[] = [];
  const parallel: string[][] = [];
  
  for (const stage of graph.executionOrder) {
    if (stage.length === 1) {
      sequential.push(stage[0]);
    } else {
      // Check if all in stage are truly parallelizable
      const allParallel = stage.every(id => {
        const node = graph.nodes.get(id)!;
        return node.parallelizable;
      });
      
      if (allParallel) {
        parallel.push(stage);
      } else {
        // Add sequentially if not all parallelizable
        sequential.push(...stage);
      }
    }
  }
  
  return { sequential, parallel };
}
