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
  steer,
  steeringStatus,
  loadSteeringConfig,
  saveSteeringConfig,
  validateSteeringConfig,
  composePrompt,
  renderTemplate,
  prepareForTmux,
  normalizeBot,
  buildTriageKey,
  readDispatches,
  tmuxSessionAlive,
  STEER_BOTS,
  STEER_VARIABLES,
  type SteerBotName,
  type SteerInput,
  type SteerResult,
  type SteerTemplate,
  type SteeringConfig,
  type DispatchRecord,
} from './steering';

export {
  initializeWorkspaceChart,
  getWorkspaceChart,
  listWorkspaceCharts,
  addChartObservation,
  addChartActionStep,
  addChartNarrativeBeat,
  type WorkspaceChart,
  type ChartRecord,
} from './workspace-charts';

export { getCoaiaDir, isAutoCommitEnabled, autoCommitChartChanges } from './chart-commit';
