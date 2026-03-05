/**
 * PDE Module - Prompt Decomposition Engine
 * 
 * Exports all PDE functionality for use in miadi-code CLI
 */

// Types
export * from './pde-types.js';

// Layer 1: Intent Extraction
export {
  extractIntents,
  extractExplicitIntents,
  extractImplicitIntents,
  classifyIntents,
  formatIntentExtraction,
} from './intent-extractor.js';

// Layer 2: Dependency Analysis
export {
  buildDependencyGraph,
  formatDependencyGraph,
  getParallelGroups,
} from './dependency-analyzer.js';

// Layer 3: Medicine Wheel Mapping
export {
  mapIntentToWheel,
  mapIntentsToWheel,
  getCeremonyRequirements,
  formatWheelAssignments,
  getNextDirection,
  validateCeremonialOrder,
} from './medicine-wheel-mapper.js';

// Layer 4: Workflow Generation
export {
  generateWorkflow,
  formatWorkflow,
  exportWorkflowYAML,
} from './workflow-generator.js';

// Layer 5: Execution Planning
export {
  generateExecutionPlan,
  formatExecutionPlan,
  updateTaskStatus,
  getNextTask,
  resumeFromCheckpoint,
} from './execution-planner.js';

// Layer 1 (LLM-Enhanced): Intent Extraction via Engine
export {
  extractIntentsWithLLM,
  type LLMExtractOptions,
} from './llm-intent-extractor.js';

// Main Decomposer
export {
  decomposePrompt,
  decomposePromptWithLLM,
  formatDecomposition,
  quickDecompose,
  isComplexPrompt,
  exportDecompositionJSON,
  exportWorkflow,
} from './decomposer.js';

// CLI Commands
export { handlePDECommand } from './pde-commands.js';
