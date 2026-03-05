/**
 * Workflow Generator - PDE Layer 4
 * 
 * Generates structured, executable workflow templates from
 * dependency graphs and Medicine Wheel assignments.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  ClassifiedIntent,
  DependencyGraph,
  MedicineWheelAssignment,
  WorkflowTask,
  WorkflowStage,
  WorkflowTemplate,
  StageType,
  CeremonyType,
  MedicineWheelDirection,
} from './pde-types.js';

// Generate short UUID for IDs
function shortId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Determine stage type based on node parallelizability
 */
function determineStageType(intentIds: string[], graph: DependencyGraph): StageType {
  if (intentIds.length === 1) {
    return 'sequential';
  }
  
  // Check if all intents in stage can run in parallel
  const allParallel = intentIds.every(id => {
    const node = graph.nodes.get(id);
    return node?.parallelizable ?? false;
  });
  
  return allParallel ? 'parallel' : 'sequential';
}

/**
 * Create a workflow task from an intent
 */
function createTask(
  intent: ClassifiedIntent,
  wheelAssignment: MedicineWheelAssignment | undefined
): WorkflowTask {
  const ceremony = wheelAssignment?.ceremony || 'vision_inquiry';
  
  // Generate reasonable inputs/outputs based on intent type
  const inputs: string[] = [];
  const outputs: string[] = [];
  
  switch (intent.type) {
    case 'CREATION':
      outputs.push(`created-${intent.description.split(' ')[1] || 'artifact'}`);
      break;
    case 'MODIFICATION':
      inputs.push(`existing-${intent.description.split(' ')[1] || 'file'}`);
      outputs.push(`modified-${intent.description.split(' ')[1] || 'file'}`);
      break;
    case 'ANALYSIS':
      inputs.push('source-data');
      outputs.push('analysis-report');
      break;
    case 'VALIDATION':
      inputs.push('target-artifact');
      outputs.push('validation-result');
      break;
    case 'INTEGRATION':
      inputs.push('component-a', 'component-b');
      outputs.push('integrated-system');
      break;
    case 'COMMUNICATION':
      inputs.push('content-to-share');
      outputs.push('notification-sent');
      break;
  }
  
  return {
    taskId: `task-${shortId()}`,
    intentId: intent.intentId,
    description: intent.description,
    inputs,
    outputs,
    ceremony,
  };
}

/**
 * Group intents by execution stage
 */
function groupByStage(
  executionOrder: string[][],
  graph: DependencyGraph,
  assignments: MedicineWheelAssignment[]
): Map<number, { intentIds: string[], direction: MedicineWheelDirection }> {
  const stages = new Map<number, { intentIds: string[], direction: MedicineWheelDirection }>();
  
  for (let i = 0; i < executionOrder.length; i++) {
    const intentIds = executionOrder[i];
    
    // Get dominant direction for stage
    let direction: MedicineWheelDirection = 'EAST';
    const directionCounts: Record<MedicineWheelDirection, number> = {
      EAST: 0,
      SOUTH: 0,
      WEST: 0,
      NORTH: 0,
    };
    
    for (const intentId of intentIds) {
      const assignment = assignments.find(a => a.intentId === intentId);
      if (assignment) {
        directionCounts[assignment.primaryDirection]++;
      }
    }
    
    // Find most common direction
    let maxCount = 0;
    for (const [dir, count] of Object.entries(directionCounts)) {
      if (count > maxCount) {
        maxCount = count;
        direction = dir as MedicineWheelDirection;
      }
    }
    
    stages.set(i, { intentIds, direction });
  }
  
  return stages;
}

/**
 * Generate workflow template from decomposed components
 */
export function generateWorkflow(
  intents: ClassifiedIntent[],
  graph: DependencyGraph,
  wheelAssignments: MedicineWheelAssignment[],
  name?: string
): WorkflowTemplate {
  const workflowId = `workflow-${shortId()}`;
  const stages: WorkflowStage[] = [];
  
  // Group intents by execution stage
  const stageGroups = groupByStage(graph.executionOrder, graph, wheelAssignments);
  
  // Create workflow stages
  for (const [stageIndex, stageInfo] of stageGroups) {
    const { intentIds, direction } = stageInfo;
    const stageType = determineStageType(intentIds, graph);
    
    // Create tasks for this stage
    const tasks: WorkflowTask[] = [];
    for (const intentId of intentIds) {
      const intent = intents.find(i => i.intentId === intentId);
      const assignment = wheelAssignments.find(a => a.intentId === intentId);
      
      if (intent) {
        tasks.push(createTask(intent, assignment));
      }
    }
    
    // Determine if checkpoint needed (after complex or validation stages)
    const needsCheckpoint = 
      tasks.length > 1 || 
      direction === 'WEST' || // Validation stages
      direction === 'NORTH';  // Action stages
    
    stages.push({
      stageId: `stage-${stageIndex + 1}`,
      type: stageType,
      direction,
      tasks,
      checkpointAfter: needsCheckpoint,
    });
  }
  
  // Calculate totals
  const totalTasks = stages.reduce((sum, s) => sum + s.tasks.length, 0);
  
  return {
    workflowId,
    name: name || `Decomposed Workflow ${new Date().toISOString().slice(0, 10)}`,
    description: `Auto-generated workflow with ${stages.length} stages and ${totalTasks} tasks`,
    stages,
    totalTasks,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Format workflow for display
 */
export function formatWorkflow(workflow: WorkflowTemplate): string {
  const lines: string[] = [];
  
  lines.push('📋 Workflow Template');
  lines.push('═'.repeat(50));
  lines.push(`ID: ${workflow.workflowId}`);
  lines.push(`Name: ${workflow.name}`);
  lines.push(`Stages: ${workflow.stages.length}`);
  lines.push(`Total Tasks: ${workflow.totalTasks}`);
  
  // Direction glyphs
  const glyphs: Record<MedicineWheelDirection, string> = {
    EAST: '🌅',
    SOUTH: '🌱',
    WEST: '🌊',
    NORTH: '❄️',
  };
  
  for (const stage of workflow.stages) {
    const typeLabel = stage.type === 'parallel' ? '[parallel]' : '';
    const checkpoint = stage.checkpointAfter ? ' ✓' : '';
    
    lines.push(`\n${glyphs[stage.direction]} Stage ${stage.stageId.split('-')[1]} (${stage.direction}) ${typeLabel}${checkpoint}`);
    
    for (const task of stage.tasks) {
      lines.push(`  - [ ] ${task.description}`);
      if (task.inputs.length > 0) {
        lines.push(`        Inputs: ${task.inputs.join(', ')}`);
      }
      if (task.outputs.length > 0) {
        lines.push(`        Outputs: ${task.outputs.join(', ')}`);
      }
    }
  }
  
  return lines.join('\n');
}

/**
 * Export workflow as YAML-like structure
 */
export function exportWorkflowYAML(workflow: WorkflowTemplate): string {
  const lines: string[] = [];
  
  lines.push(`workflow:`);
  lines.push(`  id: ${workflow.workflowId}`);
  lines.push(`  name: "${workflow.name}"`);
  lines.push(`  created: ${workflow.createdAt}`);
  lines.push(`  stages:`);
  
  for (const stage of workflow.stages) {
    lines.push(`    - id: ${stage.stageId}`);
    lines.push(`      type: ${stage.type}`);
    lines.push(`      direction: ${stage.direction}`);
    lines.push(`      checkpoint: ${stage.checkpointAfter}`);
    lines.push(`      tasks:`);
    
    for (const task of stage.tasks) {
      lines.push(`        - id: ${task.taskId}`);
      lines.push(`          description: "${task.description}"`);
      lines.push(`          ceremony: ${task.ceremony}`);
      if (task.inputs.length > 0) {
        lines.push(`          inputs: [${task.inputs.join(', ')}]`);
      }
      if (task.outputs.length > 0) {
        lines.push(`          outputs: [${task.outputs.join(', ')}]`);
      }
    }
  }
  
  return lines.join('\n');
}
