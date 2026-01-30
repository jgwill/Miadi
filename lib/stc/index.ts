/**
 * STC Library - Structural Tension Charts
 * Central exports for STC workspace and file management
 */

export {
  loadWorkspacesConfig,
  saveWorkspacesConfig,
  resolveWorkspace,
  upsertWorkspace,
  deleteWorkspace,
  listWorkspaces,
  getSTCFile,
  writeSTCFile,
  workspaceToEnv,
  type STCWorkspace,
  type STCWorkspacesConfig,
  type STCBotConfig,
  type ResolvedWorkspace,
} from './workspace-resolver';

export {
  parseSTCFile,
  parseSTCGoalFile,
  parseSTCIssueFile,
  parseSTCMasteryFile,
  generateSTCTemplate,
  generateSTCGoalTemplate,
  generateSTCIssueTemplate,
  generateSTCMasteryTemplate,
  type STCChart,
  type STCGoal,
  type STCIssue,
  type STCMastery,
} from './file-parser';

export {
  initializeWorkspaceChart,
  getWorkspaceChart,
  listWorkspaceCharts,
  addChartObservation,
  addChartActionStep,
  addChartNarrativeBeat,
  getCoaiaDir,
  getSTCChartPath,
  type WorkspaceChart,
  type ChartRecord,
} from './chart-manager';
