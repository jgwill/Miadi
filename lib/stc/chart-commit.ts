/**
 * Committing a checkout's chart memories (.coaia/) when its workspace asks for it.
 *
 * Moved out of lib/stc/chart-manager.ts when that module was retired (P4,
 * jgwill/Miadi#679): charts are now written by coaia-narrative's writer
 * (lib/stc/workspace-charts.ts, lib/stc/issue-charts.ts, lib/stc/steer-charts.ts);
 * what stays in Miadi is the git side. The "[coaia]" commit prefix callers pass is
 * what lib/stc-bot-detector.ts excludes on, so a pushed chart commit never steers
 * a bot in a loop.
 */

import fs from 'fs';
import path from 'path';
import { execFileSync, execSync } from 'child_process';
import type { STCBotName } from '@/lib/stc-bot-detector';
import { resolveWorkspace } from './workspace-resolver';

export function getCoaiaDir(workspacePath: string): string {
  return path.join(workspacePath, '.coaia');
}

/**
 * Check if auto-commit is enabled for a workspace/bot
 * Respects workspace.bots[botName].autoSync configuration
 */
export function isAutoCommitEnabled(
  repository: string,
  botName?: STCBotName
): boolean {
  const resolved = resolveWorkspace(repository);
  if (!resolved) return false;
  
  // If bot specified, check bot-specific autoSync
  if (botName && resolved.workspace.bots[botName]) {
    return resolved.workspace.bots[botName].autoSync;
  }
  
  // Default: check if any bot has autoSync enabled
  const bots = resolved.workspace.bots;
  return bots.stcgoal.autoSync || bots.stcissue.autoSync || bots.stcmastery.autoSync || bots.stckin.autoSync;
}

/**
 * Auto-commit and push chart changes to GitHub
 * Called after chart updates to sync .coaia/ folder
 * Only commits .coaia/ folder - does not affect other staged files
 */
export function autoCommitChartChanges(
  repository: string,
  message?: string
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const coaiaDir = getCoaiaDir(workspacePath);
  
  if (!fs.existsSync(coaiaDir)) {
    return { success: false, error: '.coaia directory not found' };
  }

  try {
    const commitMessage = message || `[coaia] Auto-update structural tension chart`;
    
    // Stage .coaia folder changes
    execSync(`git add .coaia/`, { 
      cwd: workspacePath,
      stdio: 'pipe'
    });
    
    // Check if there are changes to commit
    const status = execSync('git status --porcelain .coaia/', {
      cwd: workspacePath,
      encoding: 'utf-8'
    });
    
    if (!status.trim()) {
      return { success: true, error: 'No changes to commit' };
    }
    
    // Commit ONLY .coaia/ changes (not other staged files)
    // execFileSync with an argument array: `commitMessage` reaches git as one
    // argv entry and never as shell syntax. It was interpolated into a template
    // string inside double quotes, so a caller-supplied message containing `"` or
    // `$(…)` executed. Found by review 2026-07-29.
    execFileSync('git', ['commit', '-m', commitMessage, '--', '.coaia/'], {
      cwd: workspacePath,
      stdio: 'pipe'
    });
    
    // Push to remote (background, non-blocking)
    execSync('git push &', {
      cwd: workspacePath,
      shell: '/bin/bash',
      stdio: 'pipe'
    });
    
    return { success: true };
  } catch (error) {
    return { success: false, error: `Git operation failed: ${error}` };
  }
}
