/**
 * PDE Decomposer - Main orchestrator
 * 
 * Orchestrates the 5-layer decomposition pipeline:
 * 1. Intent Extraction
 * 2. Dependency Analysis
 * 3. Medicine Wheel Mapping
 * 4. Workflow Generation
 * 5. Execution Planning
 */

import {
  DecomposedPrompt,
  IntentExtractionResult,
  DependencyGraph,
  MedicineWheelAssignment,
  WorkflowTemplate,
  ExecutionPlan,
  PDEConfig,
  DEFAULT_PDE_CONFIG,
} from './pde-types.js';

import { extractIntents, formatIntentExtraction } from './intent-extractor.js';
import { extractIntentsWithLLM, LLMExtractOptions } from './llm-intent-extractor.js';
import { buildDependencyGraph, formatDependencyGraph } from './dependency-analyzer.js';
import { mapIntentsToWheel, formatWheelAssignments } from './medicine-wheel-mapper.js';
import { generateWorkflow, formatWorkflow, exportWorkflowYAML } from './workflow-generator.js';
import { generateExecutionPlan, formatExecutionPlan } from './execution-planner.js';

export interface DecompositionOptions {
  showIntents?: boolean;
  showDependencies?: boolean;
  showWheel?: boolean;
  showWorkflow?: boolean;
  showPlan?: boolean;
  workflowName?: string;
}

/**
 * Full prompt decomposition pipeline
 */
export function decomposePrompt(
  prompt: string,
  options: DecompositionOptions = {}
): DecomposedPrompt {
  // Layer 1: Intent Extraction
  const intents = extractIntents(prompt);
  
  // Layer 2: Dependency Analysis
  const dependencyGraph = buildDependencyGraph(intents.classifiedIntents);
  
  // Layer 3: Medicine Wheel Mapping
  const wheelAssignments = mapIntentsToWheel(intents.classifiedIntents);
  
  // Layer 4: Workflow Generation
  const workflow = generateWorkflow(
    intents.classifiedIntents,
    dependencyGraph,
    wheelAssignments,
    options.workflowName
  );
  
  // Layer 5: Execution Planning
  const executionPlan = generateExecutionPlan(workflow);
  
  return {
    originalPrompt: prompt,
    intents,
    dependencyGraph,
    wheelAssignments,
    workflow,
    executionPlan,
    decomposedAt: new Date().toISOString(),
  };
}

/**
 * LLM-enhanced prompt decomposition pipeline.
 * Uses the active engine for Layer 1 (intent extraction),
 * then runs Layers 2-5 with the same deterministic pipeline.
 * Falls back to keyword extraction on engine failure.
 */
export async function decomposePromptWithLLM(
  prompt: string,
  llmOpts: LLMExtractOptions,
  options: DecompositionOptions = {}
): Promise<DecomposedPrompt & { llmEnhanced?: boolean; engine?: string }> {
  let intents: IntentExtractionResult;
  let llmEnhanced = false;
  let engine: string | undefined;

  try {
    const llmResult = await extractIntentsWithLLM(prompt, llmOpts);
    intents = llmResult;
    llmEnhanced = true;
    engine = llmResult.engine;
  } catch (err) {
    // Fallback to keyword extraction
    intents = extractIntents(prompt);
  }

  // Layers 2-5: deterministic pipeline (unchanged)
  const dependencyGraph = buildDependencyGraph(intents.classifiedIntents);
  const wheelAssignments = mapIntentsToWheel(intents.classifiedIntents);
  const workflow = generateWorkflow(
    intents.classifiedIntents,
    dependencyGraph,
    wheelAssignments,
    options.workflowName
  );
  const executionPlan = generateExecutionPlan(workflow);

  return {
    originalPrompt: prompt,
    intents,
    dependencyGraph,
    wheelAssignments,
    workflow,
    executionPlan,
    decomposedAt: new Date().toISOString(),
    llmEnhanced,
    engine,
  };
}

/**
 * Format decomposition results for display
 */
export function formatDecomposition(
  result: DecomposedPrompt,
  options: DecompositionOptions = {}
): string {
  const sections: string[] = [];
  
  // Header
  sections.push('🔍 Prompt Decomposition Engine (PDE)');
  sections.push('═'.repeat(60));
  sections.push(`Original prompt: "${result.originalPrompt.slice(0, 100)}${result.originalPrompt.length > 100 ? '...' : ''}"`);
  sections.push(`Decomposed at: ${result.decomposedAt}`);
  sections.push('');
  
  // Summary stats
  sections.push('📊 Summary:');
  sections.push(`  • Explicit intents: ${result.intents.explicitIntents.length}`);
  sections.push(`  • Implicit intents: ${result.intents.implicitIntents.length}`);
  sections.push(`  • Dependency depth: ${result.dependencyGraph.maxDepth}`);
  sections.push(`  • Workflow stages: ${result.workflow.stages.length}`);
  sections.push(`  • Total tasks: ${result.executionPlan.totalSteps}`);
  sections.push('');
  
  // Conditional sections
  const showAll = !options.showIntents && !options.showDependencies && 
                  !options.showWheel && !options.showWorkflow && !options.showPlan;
  
  if (showAll || options.showIntents) {
    sections.push(formatIntentExtraction(result.intents));
    sections.push('');
  }
  
  if (showAll || options.showDependencies) {
    sections.push(formatDependencyGraph(result.dependencyGraph));
    sections.push('');
  }
  
  if (showAll || options.showWheel) {
    sections.push(formatWheelAssignments(result.wheelAssignments));
    sections.push('');
  }
  
  if (showAll || options.showWorkflow) {
    sections.push(formatWorkflow(result.workflow));
    sections.push('');
  }
  
  if (showAll || options.showPlan) {
    sections.push(formatExecutionPlan(result.executionPlan));
    sections.push('');
  }
  
  return sections.join('\n');
}

/**
 * Quick decomposition - just show key summary
 */
export function quickDecompose(prompt: string): string {
  const result = decomposePrompt(prompt);
  
  const lines: string[] = [];
  lines.push('🔍 Quick Decomposition');
  lines.push('─'.repeat(40));
  
  // Show just the workflow stages
  for (const stage of result.workflow.stages) {
    const parallel = stage.type === 'parallel' ? ' [∥]' : '';
    lines.push(`\nStage ${stage.stageId.split('-')[1]} (${stage.direction})${parallel}:`);
    
    for (const task of stage.tasks) {
      lines.push(`  - [ ] ${task.description}`);
    }
  }
  
  return lines.join('\n');
}

/**
 * Check if a prompt is complex enough to warrant decomposition
 */
export function isComplexPrompt(prompt: string, config: PDEConfig = DEFAULT_PDE_CONFIG): boolean {
  const wordCount = prompt.split(/\s+/).length;
  
  // Check word count threshold
  if (wordCount < config.complexityThreshold) {
    return false;
  }
  
  // Check for multiple action indicators
  const actionIndicators = [
    /\band\b/gi,
    /\bthen\b/gi,
    /\balso\b/gi,
    /\bafter\b/gi,
    /\bbefore\b/gi,
    /\bwhile\b/gi,
    /[,;]/g,
  ];
  
  let indicatorCount = 0;
  for (const pattern of actionIndicators) {
    const matches = prompt.match(pattern);
    if (matches) {
      indicatorCount += matches.length;
    }
  }
  
  return indicatorCount >= 2;
}

/**
 * Export decomposition as JSON
 */
export function exportDecompositionJSON(result: DecomposedPrompt): string {
  // Convert Map to object for JSON serialization
  const serializable = {
    ...result,
    dependencyGraph: {
      ...result.dependencyGraph,
      nodes: Object.fromEntries(result.dependencyGraph.nodes),
    },
  };
  
  return JSON.stringify(serializable, null, 2);
}

/**
 * Export workflow in various formats
 */
export function exportWorkflow(result: DecomposedPrompt, format: 'yaml' | 'json' | 'markdown'): string {
  switch (format) {
    case 'yaml':
      return exportWorkflowYAML(result.workflow);
    case 'json':
      return JSON.stringify(result.workflow, null, 2);
    case 'markdown':
      return formatWorkflow(result.workflow);
  }
}
