/**
 * Execution Planner - PDE Layer 5
 * 
 * Converts workflow templates into agent-executable plans
 * with progress tracking and failure recovery.
 */

import {
  WorkflowTemplate,
  WorkflowStage,
  WorkflowTask,
  ExecutionTask,
  ExecutionCheckpoint,
  ExecutionPlan,
  TaskStatus,
  CeremonyType,
} from './pde-types.js';

// Generate short ID
function shortId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Generate CLI command for a task based on its description
 */
function generateCommand(task: WorkflowTask): string {
  const desc = task.description.toLowerCase();
  
  // Map common actions to CLI patterns
  if (desc.includes('create') || desc.includes('generate')) {
    return `# Create: ${task.description}`;
  }
  if (desc.includes('test') || desc.includes('validate')) {
    return `npm test # or: pytest`;
  }
  if (desc.includes('build')) {
    return `npm run build`;
  }
  if (desc.includes('deploy')) {
    return `npm run deploy # or: deploy.sh`;
  }
  if (desc.includes('analyze')) {
    return `# Analyze: ${task.description}`;
  }
  if (desc.includes('update') || desc.includes('modify')) {
    return `# Modify: ${task.description}`;
  }
  
  return `# Execute: ${task.description}`;
}

/**
 * Generate success criteria for a task
 */
function generateSuccessCriteria(task: WorkflowTask): string {
  if (task.outputs.length > 0) {
    return `Verify outputs exist: ${task.outputs.join(', ')}`;
  }
  
  // Default criteria based on ceremony type
  const criteriaByceremony: Record<CeremonyType, string> = {
    vision_inquiry: 'Clear understanding documented',
    wave_counting: 'Data collected and patterns identified',
    talking_circles: 'Validation complete, integration verified',
    elder_council: 'Action completed with authority',
  };
  
  return criteriaByceremony[task.ceremony] || 'Task completed successfully';
}

/**
 * Generate fallback strategy for a task
 */
function generateFallback(task: WorkflowTask): string {
  const desc = task.description.toLowerCase();
  
  if (desc.includes('test')) {
    return 'Skip failing tests and continue, or prompt user for guidance';
  }
  if (desc.includes('deploy')) {
    return 'Rollback to previous version, alert user';
  }
  if (desc.includes('create')) {
    return 'Use template or prompt user for manual creation';
  }
  
  return 'Log failure and continue to next task, or prompt user';
}

/**
 * Convert workflow task to execution task
 */
function createExecutionTask(task: WorkflowTask): ExecutionTask {
  return {
    taskId: task.taskId,
    description: task.description,
    command: generateCommand(task),
    inputs: task.inputs,
    outputs: task.outputs,
    successCriteria: generateSuccessCriteria(task),
    fallbackStrategy: generateFallback(task),
    status: 'pending',
  };
}

/**
 * Create checkpoints for workflow stages
 */
function createCheckpoints(workflow: WorkflowTemplate): ExecutionCheckpoint[] {
  const checkpoints: ExecutionCheckpoint[] = [];
  let totalTasksSoFar = 0;
  
  for (const stage of workflow.stages) {
    totalTasksSoFar += stage.tasks.length;
    
    if (stage.checkpointAfter) {
      checkpoints.push({
        checkpointId: `checkpoint-${stage.stageId}`,
        stageId: stage.stageId,
        description: `After ${stage.direction} stage: ${stage.tasks.length} tasks`,
        tasksCompleted: totalTasksSoFar,
        totalTasks: workflow.totalTasks,
        status: 'pending',
      });
    }
  }
  
  return checkpoints;
}

/**
 * Generate execution plan from workflow template
 */
export function generateExecutionPlan(workflow: WorkflowTemplate): ExecutionPlan {
  const planId = `plan-${shortId()}`;
  
  // Convert all tasks to execution tasks
  const tasks: ExecutionTask[] = [];
  for (const stage of workflow.stages) {
    for (const task of stage.tasks) {
      tasks.push(createExecutionTask(task));
    }
  }
  
  // Create checkpoints
  const checkpoints = createCheckpoints(workflow);
  
  // Extract required tools from commands
  const requiredTools = new Set<string>();
  for (const task of tasks) {
    if (task.command.includes('npm')) requiredTools.add('npm');
    if (task.command.includes('pytest')) requiredTools.add('pytest');
    if (task.command.includes('git')) requiredTools.add('git');
  }
  
  return {
    planId,
    workflowId: workflow.workflowId,
    tasks,
    checkpoints,
    totalSteps: tasks.length,
    completedSteps: 0,
    currentStep: 0,
    status: 'pending',
    requiredTools: Array.from(requiredTools),
  };
}

/**
 * Format execution plan for display
 */
export function formatExecutionPlan(plan: ExecutionPlan): string {
  const lines: string[] = [];
  
  lines.push('📝 Execution Plan');
  lines.push('═'.repeat(50));
  lines.push(`Plan ID: ${plan.planId}`);
  lines.push(`Workflow: ${plan.workflowId}`);
  lines.push(`Status: ${plan.status}`);
  lines.push(`Progress: ${plan.completedSteps}/${plan.totalSteps}`);
  
  if (plan.requiredTools.length > 0) {
    lines.push(`Required Tools: ${plan.requiredTools.join(', ')}`);
  }
  
  lines.push('\n📋 Tasks:');
  
  for (let i = 0; i < plan.tasks.length; i++) {
    const task = plan.tasks[i];
    const statusIcon = getStatusIcon(task.status);
    const current = i === plan.currentStep ? '→ ' : '  ';
    
    lines.push(`${current}${statusIcon} ${task.description}`);
    lines.push(`      Command: \`${task.command}\``);
    lines.push(`      Success: "${task.successCriteria}"`);
    lines.push(`      Fallback: "${task.fallbackStrategy}"`);
  }
  
  if (plan.checkpoints.length > 0) {
    lines.push('\n🚩 Checkpoints:');
    for (const checkpoint of plan.checkpoints) {
      const statusIcon = getStatusIcon(checkpoint.status);
      lines.push(`  ${statusIcon} ${checkpoint.description} (${checkpoint.tasksCompleted}/${checkpoint.totalTasks})`);
    }
  }
  
  return lines.join('\n');
}

/**
 * Get icon for task/checkpoint status
 */
function getStatusIcon(status: string): string {
  switch (status) {
    case 'pending': return '[ ]';
    case 'in_progress': return '[~]';
    case 'completed': return '[✓]';
    case 'reached': return '[✓]';
    case 'failed': return '[✗]';
    case 'skipped': return '[-]';
    default: return '[ ]';
  }
}

/**
 * Update task status in plan
 */
export function updateTaskStatus(
  plan: ExecutionPlan,
  taskId: string,
  status: TaskStatus,
  result?: string,
  error?: string
): ExecutionPlan {
  const taskIndex = plan.tasks.findIndex(t => t.taskId === taskId);
  if (taskIndex === -1) return plan;
  
  const updatedTasks = [...plan.tasks];
  updatedTasks[taskIndex] = {
    ...updatedTasks[taskIndex],
    status,
    result,
    error,
    completedAt: status === 'completed' || status === 'failed' 
      ? new Date().toISOString() 
      : undefined,
  };
  
  // Update progress
  const completedSteps = updatedTasks.filter(t => 
    t.status === 'completed' || t.status === 'skipped'
  ).length;
  
  // Update checkpoints
  const updatedCheckpoints = plan.checkpoints.map(cp => {
    if (completedSteps >= cp.tasksCompleted) {
      return { ...cp, status: 'reached' as const, timestamp: new Date().toISOString() };
    }
    return cp;
  });
  
  // Determine overall status
  let planStatus = plan.status;
  if (status === 'failed') {
    planStatus = 'failed';
  } else if (completedSteps === plan.totalSteps) {
    planStatus = 'completed';
  } else if (completedSteps > 0) {
    planStatus = 'running';
  }
  
  return {
    ...plan,
    tasks: updatedTasks,
    checkpoints: updatedCheckpoints,
    completedSteps,
    currentStep: Math.min(taskIndex + 1, plan.totalSteps - 1),
    status: planStatus,
    completedAt: planStatus === 'completed' ? new Date().toISOString() : undefined,
  };
}

/**
 * Get next pending task in plan
 */
export function getNextTask(plan: ExecutionPlan): ExecutionTask | null {
  return plan.tasks.find(t => t.status === 'pending') || null;
}

/**
 * Resume plan from checkpoint
 */
export function resumeFromCheckpoint(
  plan: ExecutionPlan,
  checkpointId: string
): ExecutionPlan {
  const checkpoint = plan.checkpoints.find(cp => cp.checkpointId === checkpointId);
  if (!checkpoint) return plan;
  
  // Find the task index after this checkpoint
  const taskIndex = plan.tasks.findIndex((_, i) => i >= checkpoint.tasksCompleted);
  
  return {
    ...plan,
    currentStep: taskIndex >= 0 ? taskIndex : 0,
    status: 'running',
  };
}
