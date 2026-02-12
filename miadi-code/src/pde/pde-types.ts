/**
 * PDE Types - Prompt Decomposition Engine
 * 
 * Five-layer architecture for decomposing complex prompts:
 * Layer 1: Intent Extraction & Classification
 * Layer 2: Dependency Graph Construction
 * Layer 3: Medicine Wheel Direction Assignment
 * Layer 4: Workflow Template Generation
 * Layer 5: Execution Plan with Checkpoints
 */

// ============== Layer 1: Intent Types ==============

export type IntentType = 
  | 'CREATION'      // Generate new artifacts
  | 'MODIFICATION'  // Update existing
  | 'ANALYSIS'      // Investigate/understand
  | 'VALIDATION'    // Verify/test
  | 'INTEGRATION'   // Connect systems
  | 'COMMUNICATION';// Notifications/reports

export interface ExplicitIntent {
  id: string;
  action: string;        // Verb: create, update, analyze, etc.
  target: string;        // Object: file, system, component
  constraints: string[]; // Parameters, requirements
  source: string;        // Original text that triggered extraction
}

export interface ImplicitIntent {
  id: string;
  intent: string;        // Inferred requirement
  triggerPhrase: string; // What indicated this intent
  priority: 'high' | 'medium' | 'low';
  confidence: number;    // 0-1 scale
}

export interface ClassifiedIntent {
  intentId: string;
  type: IntentType;
  confidence: number;
  explicit: boolean;
  description: string;
}

export interface IntentExtractionResult {
  explicitIntents: ExplicitIntent[];
  implicitIntents: ImplicitIntent[];
  classifiedIntents: ClassifiedIntent[];
  originalPrompt: string;
  timestamp: string;
}

// ============== Layer 2: Dependency Graph ==============

export interface DependencyEdge {
  from: string;  // Intent ID
  to: string;    // Intent ID that depends on 'from'
  type: 'prerequisite' | 'blocker' | 'enabler' | 'data_flow';
  description?: string;
}

export interface DependencyNode {
  intentId: string;
  intent: ClassifiedIntent;
  dependencies: string[];  // IDs of intents this depends on
  dependents: string[];    // IDs of intents that depend on this
  parallelizable: boolean;
  depth: number;           // Distance from root nodes
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: DependencyEdge[];
  hasCycles: boolean;
  maxDepth: number;
  executionOrder: string[][]; // Grouped by parallel execution stages
}

// ============== Layer 3: Medicine Wheel ==============

export type MedicineWheelDirection = 'EAST' | 'SOUTH' | 'WEST' | 'NORTH';

export type CeremonyType = 
  | 'vision_inquiry'    // EAST: What is being asked?
  | 'wave_counting'     // SOUTH: What needs analysis?
  | 'talking_circles'   // WEST: What needs reflection?
  | 'elder_council';    // NORTH: What completes the cycle?

export interface MedicineWheelAssignment {
  intentId: string;
  primaryDirection: MedicineWheelDirection;
  secondaryDirection?: MedicineWheelDirection;
  ceremony: CeremonyType;
  rationale: string;
}

export const DIRECTION_MEANINGS: Record<MedicineWheelDirection, string> = {
  EAST: 'Vision/inquiry - Exploratory, question-forming, visioning, initial research',
  SOUTH: 'Growth/learning - Learning-focused, data gathering, skill building, analysis',
  WEST: 'Integration/validation - Integrative, testing, reflection, refinement',
  NORTH: 'Wisdom/action - Action-completing, implementation, deployment, finalization'
};

export const DIRECTION_TO_CEREMONY: Record<MedicineWheelDirection, CeremonyType> = {
  EAST: 'vision_inquiry',
  SOUTH: 'wave_counting',
  WEST: 'talking_circles',
  NORTH: 'elder_council'
};

// ============== Layer 4: Workflow Templates ==============

export type StageType = 'parallel' | 'sequential' | 'conditional';

export interface WorkflowTask {
  taskId: string;
  intentId: string;
  description: string;
  command?: string;          // CLI command if applicable
  inputs: string[];          // Required inputs/files
  outputs: string[];         // Expected outputs/artifacts
  ceremony: CeremonyType;
  estimatedDuration?: string;
}

export interface WorkflowStage {
  stageId: string;
  type: StageType;
  direction: MedicineWheelDirection;
  tasks: WorkflowTask[];
  checkpointAfter: boolean;
  condition?: string;        // For conditional stages
}

export interface WorkflowTemplate {
  workflowId: string;
  name: string;
  description: string;
  stages: WorkflowStage[];
  totalTasks: number;
  estimatedDuration?: string;
  createdAt: string;
}

// ============== Layer 5: Execution Plan ==============

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';

export interface ExecutionTask {
  taskId: string;
  description: string;
  command: string;
  inputs: string[];
  outputs: string[];
  successCriteria: string;
  fallbackStrategy: string;
  status: TaskStatus;
  result?: string;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface ExecutionCheckpoint {
  checkpointId: string;
  stageId: string;
  description: string;
  timestamp?: string;
  tasksCompleted: number;
  totalTasks: number;
  status: 'pending' | 'reached' | 'failed';
}

export interface ExecutionPlan {
  planId: string;
  workflowId: string;
  tasks: ExecutionTask[];
  checkpoints: ExecutionCheckpoint[];
  totalSteps: number;
  completedSteps: number;
  currentStep: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
  startedAt?: string;
  completedAt?: string;
  requiredTools: string[];
}

// ============== Decomposition Result ==============

export interface DecomposedPrompt {
  originalPrompt: string;
  intents: IntentExtractionResult;
  dependencyGraph: DependencyGraph;
  wheelAssignments: MedicineWheelAssignment[];
  workflow: WorkflowTemplate;
  executionPlan: ExecutionPlan;
  decomposedAt: string;
}

// ============== PDE Configuration ==============

export interface PDEConfig {
  enabled: boolean;
  autoDecompose: boolean;        // Auto-decompose complex prompts
  complexityThreshold: number;   // Word count to trigger auto-decompose
  showPreview: boolean;          // Show decomposition before execution
  requireConfirmation: boolean;  // Ask before executing workflow
  defaultEngine: string;         // Which engine to use for decomposition
}

export const DEFAULT_PDE_CONFIG: PDEConfig = {
  enabled: true,
  autoDecompose: false,
  complexityThreshold: 50,
  showPreview: true,
  requireConfirmation: true,
  defaultEngine: 'claude'
};
