/**
 * STC Types - TypeScript interfaces for Structural Tension Chart operations
 */

// ═══════════════════════════════════════════════════════════════════
// Workspace Types
// ═══════════════════════════════════════════════════════════════════

export interface STCWorkspace {
  id: string;
  repository: string;  // owner/repo format
  localPath: string;
  stcFiles: STCFileStatus;
  chartId?: string;
  lastSync?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface STCFileStatus {
  stc: boolean;
  stcgoal: boolean;
  stcissue: boolean;
  stcmastery: boolean;
}

export interface WorkspaceListResponse {
  workspaces: STCWorkspace[];
  count: number;
}

export interface WorkspaceGetResponse {
  workspace: STCWorkspace | null;
  exists: boolean;
  stcFiles?: STCFileStatus;
}

// ═══════════════════════════════════════════════════════════════════
// STC File Types
// ═══════════════════════════════════════════════════════════════════

export type STCFileName = 'STC.md' | 'STCGOAL.md' | 'STCISSUE.md' | 'STCMASTERY.md';

export interface STCFileContent {
  filename: STCFileName;
  content: string;
  exists: boolean;
  lastModified?: string;
  path?: string;
}

export interface STCFilesBundle {
  repository: string;
  localPath: string;
  files: STCFileContent[];
}

// ═══════════════════════════════════════════════════════════════════
// Chart Types
// ═══════════════════════════════════════════════════════════════════

export interface STCChart {
  id: string;
  desiredOutcome: string;
  currentReality: string[];
  actionSteps: STCActionStep[];
  narrativeBeats: STCNarrativeBeat[];
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface STCActionStep {
  id: string;
  description: string;
  completed: boolean;
  dueDate?: string;
  createdAt: string;
  completedAt?: string;
}

export interface STCNarrativeBeat {
  id: string;
  description: string;
  act?: number;
  drammaticType?: string;
  createdAt: string;
}

// ═══════════════════════════════════════════════════════════════════
// API Request Types
// ═══════════════════════════════════════════════════════════════════

export interface AddWorkspaceRequest {
  repository: string;
  localPath: string;
}

export interface AddObservationRequest {
  repository: string;
  observation: string;
  autoCommit?: boolean;
}

export interface AddActionRequest {
  repository: string;
  actionDescription: string;
  currentReality?: string;
  dueDate?: string;
  autoCommit?: boolean;
}

export interface CompleteActionRequest {
  repository: string;
  actionStepName: string;
  autoCommit?: boolean;
}

export interface ChartActionParams {
  action: 'initialize' | 'add-observation' | 'add-action' | 'add-beat' | 'commit' | 'sync';
  repository?: string;
  observation?: string;
  actionDescription?: string;
  currentReality?: string;
  dueDate?: string;
  autoCommit?: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// API Response Types
// ═══════════════════════════════════════════════════════════════════

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface ChartListResponse {
  charts: STCChart[];
  repository?: string;
}

export interface ChartOperationResponse {
  success: boolean;
  chartId?: string;
  message?: string;
  committed?: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// CLI Command Types
// ═══════════════════════════════════════════════════════════════════

export type STCCommand = 
  | 'config'
  | 'load'
  | 'status'
  | 'observe'
  | 'action'
  | 'goal'
  | 'issue'
  | 'mastery'
  | 'sync'
  | 'commit'
  | 'charts'
  | 'help';

export type STCConfigSubCommand = 'list' | 'add' | 'remove';
export type STCActionSubCommand = 'add' | 'complete' | 'list';

export interface STCCommandContext {
  command: STCCommand;
  subCommand?: string;
  args: string[];
  projectRoot: string;
  currentRepository?: string;
}
