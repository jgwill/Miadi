/**
 * STC Commands - Command handlers for /stc CLI commands
 * Implements workspace configuration, STC file operations, and chart management
 */

import chalk from 'chalk';
import { getSTCClient, STCWorkspaceClient } from './workspace-client.js';
import { FileChartClient } from '../mcp/file-chart-client.js';
import {
  STCWorkspace,
  STCFileName,
  STCFileContent,
  STCCommand,
  STCCommandContext,
} from './stc-types.js';

// ═══════════════════════════════════════════════════════════════════
// Formatting Helpers
// ═══════════════════════════════════════════════════════════════════

const GLYPHS = {
  success: '✅',
  error: '❌',
  warning: '⚠️',
  info: 'ℹ️',
  chart: '📊',
  goal: '🎯',
  issue: '📋',
  mastery: '🏆',
  folder: '📁',
  file: '📄',
  sync: '🔄',
  config: '⚙️',
};

function formatSuccess(message: string): string {
  return chalk.green(`${GLYPHS.success} ${message}`);
}

function formatError(message: string): string {
  return chalk.red(`${GLYPHS.error} ${message}`);
}

function formatWarning(message: string): string {
  return chalk.yellow(`${GLYPHS.warning} ${message}`);
}

function formatInfo(message: string): string {
  return chalk.blue(`${GLYPHS.info} ${message}`);
}

function formatHeader(title: string): string {
  return chalk.bold.cyan(`\n━━━ ${title} ━━━\n`);
}

// ═══════════════════════════════════════════════════════════════════
// Main Command Handler
// ═══════════════════════════════════════════════════════════════════

export async function handleSTCCommand(
  fullCommand: string,
  projectRoot: string
): Promise<void> {
  const parts = fullCommand.slice(4).trim().split(/\s+/); // Remove "/stc "
  const command = parts[0]?.toLowerCase() as STCCommand;
  const args = parts.slice(1);

  const context: STCCommandContext = {
    command: command || 'help',
    args,
    projectRoot,
    currentRepository: detectRepositoryFromPath(projectRoot),
  };

  const client = getSTCClient();

  // Check platform connectivity
  const healthy = await client.healthCheck();
  if (!healthy) {
    console.log(formatWarning('Miadi Platform not reachable at ' + client.getBaseUrl()));
    console.log(chalk.dim('Start the platform with: pnpm dev (in Miadi-18)'));
    return;
  }

  switch (context.command) {
    case 'config':
      await handleConfigCommand(context, client);
      break;
    case 'load':
      await handleLoadCommand(context, client);
      break;
    case 'status':
      await handleStatusCommand(context, client);
      break;
    case 'observe':
      await handleObserveCommand(context, client);
      break;
    case 'action':
      await handleActionCommand(context, client);
      break;
    case 'goal':
      await handleFileCommand(context, client, 'STCGOAL.md', GLYPHS.goal);
      break;
    case 'issue':
      await handleFileCommand(context, client, 'STCISSUE.md', GLYPHS.issue);
      break;
    case 'mastery':
      await handleFileCommand(context, client, 'STCMASTERY.md', GLYPHS.mastery);
      break;
    case 'sync':
      await handleSyncCommand(context, client);
      break;
    case 'commit':
      await handleCommitCommand(context, client);
      break;
    case 'charts':
      await handleChartsCommand(context);
      break;
    case 'help':
    default:
      printSTCHelp();
      break;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Config Commands
// ═══════════════════════════════════════════════════════════════════

async function handleConfigCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const subCommand = context.args[0]?.toLowerCase();

  switch (subCommand) {
    case 'list':
      await listWorkspaces(client);
      break;
    case 'add':
      await addWorkspace(context.args.slice(1), client);
      break;
    case 'remove':
      await removeWorkspace(context.args.slice(1), client);
      break;
    default:
      console.log(formatHeader('STC Config Commands'));
      console.log(chalk.dim('/stc config list                    - List all workspace mappings'));
      console.log(chalk.dim('/stc config add <owner/repo> <path> - Add a workspace mapping'));
      console.log(chalk.dim('/stc config remove <owner/repo>     - Remove a workspace mapping'));
      break;
  }
}

async function listWorkspaces(client: STCWorkspaceClient): Promise<void> {
  const result = await client.listWorkspaces();

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to list workspaces'));
    return;
  }

  const workspaces = result.data?.workspaces || [];

  console.log(formatHeader(`${GLYPHS.config} Configured Workspaces`));

  if (workspaces.length === 0) {
    console.log(chalk.dim('No workspaces configured.'));
    console.log(chalk.dim('Add one with: /stc config add <owner/repo> <localPath>'));
    return;
  }

  for (const ws of workspaces) {
    const stcFiles = ws.stcFiles;
    const fileStatus = [
      stcFiles?.stc ? chalk.green('STC') : chalk.dim('STC'),
      stcFiles?.stcgoal ? chalk.green('GOAL') : chalk.dim('GOAL'),
      stcFiles?.stcissue ? chalk.green('ISSUE') : chalk.dim('ISSUE'),
      stcFiles?.stcmastery ? chalk.green('MASTERY') : chalk.dim('MASTERY'),
    ].join(' ');

    console.log(chalk.bold(`${GLYPHS.folder} ${ws.repository}`));
    console.log(chalk.dim(`   Path: ${ws.localPath}`));
    console.log(chalk.dim(`   Files: ${fileStatus}`));
    if (ws.chartId) {
      console.log(chalk.dim(`   Chart: ${ws.chartId}`));
    }
    console.log('');
  }
}

async function addWorkspace(args: string[], client: STCWorkspaceClient): Promise<void> {
  if (args.length < 2) {
    console.log(formatError('Usage: /stc config add <owner/repo> <localPath>'));
    console.log(chalk.dim('Example: /stc config add jgwill/jgtsrc /b/trading'));
    return;
  }

  const [repository, localPath] = args;

  if (!repository.includes('/')) {
    console.log(formatError('Repository must be in owner/repo format'));
    return;
  }

  const result = await client.addWorkspace({ repository, localPath });

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to add workspace'));
    return;
  }

  console.log(formatSuccess(`Workspace added: ${repository} → ${localPath}`));

  // Show file status
  const ws = result.data;
  if (ws?.stcFiles) {
    const existing = Object.entries(ws.stcFiles)
      .filter(([_, exists]) => exists)
      .map(([name]) => name.toUpperCase());

    if (existing.length > 0) {
      console.log(chalk.dim(`STC files found: ${existing.join(', ')}`));
    } else {
      console.log(chalk.dim('No STC files found in workspace'));
    }
  }
}

async function removeWorkspace(args: string[], client: STCWorkspaceClient): Promise<void> {
  if (args.length < 1) {
    console.log(formatError('Usage: /stc config remove <owner/repo>'));
    return;
  }

  const [repository] = args;

  const result = await client.removeWorkspace(repository);

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to remove workspace'));
    return;
  }

  console.log(formatSuccess(`Workspace removed: ${repository}`));
}

// ═══════════════════════════════════════════════════════════════════
// Load Command
// ═══════════════════════════════════════════════════════════════════

async function handleLoadCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const repository = context.args[0] || context.currentRepository;

  if (!repository) {
    console.log(formatError('No repository specified and could not detect from current path'));
    console.log(chalk.dim('Usage: /stc load <owner/repo>'));
    return;
  }

  console.log(chalk.dim(`Loading STC files for ${repository}...`));

  const result = await client.getSTCFiles(repository);

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to load STC files'));
    return;
  }

  const bundle = result.data!;
  console.log(formatHeader(`${GLYPHS.folder} ${repository}`));
  console.log(chalk.dim(`Local path: ${bundle.localPath || 'Not configured'}`));
  console.log('');

  for (const file of bundle.files) {
    if (file.exists) {
      const glyph = getFileGlyph(file.filename);
      console.log(chalk.green(`${glyph} ${file.filename}`));
      
      // Show first 5 lines of content
      const lines = file.content.split('\n').slice(0, 5);
      for (const line of lines) {
        console.log(chalk.dim(`   ${line.substring(0, 80)}`));
      }
      if (file.content.split('\n').length > 5) {
        console.log(chalk.dim('   ...'));
      }
      console.log('');
    } else {
      console.log(chalk.dim(`${GLYPHS.file} ${file.filename} (not found)`));
    }
  }
}

// ═══════════════════════════════════════════════════════════════════
// Status Command
// ═══════════════════════════════════════════════════════════════════

async function handleStatusCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const repository = context.args[0] || context.currentRepository;

  if (!repository) {
    // Show all workspaces status
    await listWorkspaces(client);
    return;
  }

  const wsResult = await client.getWorkspace(repository);

  if (!wsResult.success || !wsResult.data?.exists) {
    console.log(formatWarning(`Workspace not configured for ${repository}`));
    console.log(chalk.dim(`Add with: /stc config add ${repository} <localPath>`));
    return;
  }

  const ws = wsResult.data.workspace!;
  console.log(formatHeader(`${GLYPHS.chart} Status: ${repository}`));
  console.log(chalk.dim(`Local path: ${ws.localPath}`));

  // Show chart info
  const chartsResult = await client.listCharts(repository);
  if (chartsResult.success && chartsResult.data?.charts?.length) {
    const chart = chartsResult.data.charts[0];
    console.log('');
    console.log(chalk.cyan('Structural Tension Chart:'));
    console.log(chalk.dim(`  Desired Outcome: ${chart.desiredOutcome?.substring(0, 60)}...`));
    console.log(chalk.dim(`  Current Reality: ${chart.currentReality?.length || 0} observations`));
    console.log(chalk.dim(`  Action Steps: ${chart.actionSteps?.length || 0}`));
    console.log(chalk.dim(`  Progress: ${Math.round((chart.progress || 0) * 100)}%`));
  } else {
    console.log(chalk.dim('\nNo chart initialized. Run /stc sync to create one.'));
  }
}

// ═══════════════════════════════════════════════════════════════════
// Observe Command
// ═══════════════════════════════════════════════════════════════════

async function handleObserveCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const observation = context.args.join(' ');

  if (!observation) {
    console.log(formatError('Usage: /stc observe "<observation>"'));
    console.log(chalk.dim('Example: /stc observe "Completed chart API integration"'));
    return;
  }

  const repository = context.currentRepository;

  if (!repository) {
    console.log(formatError('Could not detect repository. Specify with --repo=owner/repo'));
    return;
  }

  const result = await client.addObservation({
    repository,
    observation,
    autoCommit: true,
  });

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to add observation'));
    return;
  }

  console.log(formatSuccess('Observation added to current reality'));
  if (result.data?.committed) {
    console.log(chalk.dim('Changes committed to repository'));
  }
}

// ═══════════════════════════════════════════════════════════════════
// Action Command
// ═══════════════════════════════════════════════════════════════════

async function handleActionCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const subCommand = context.args[0]?.toLowerCase();
  const actionArgs = context.args.slice(1);

  switch (subCommand) {
    case 'add': {
      const description = actionArgs.join(' ');
      if (!description) {
        console.log(formatError('Usage: /stc action add "<description>" [due:YYYY-MM-DD]'));
        return;
      }

      const repository = context.currentRepository;
      if (!repository) {
        console.log(formatError('Could not detect repository'));
        return;
      }

      // Extract due date if present
      const dueMatch = description.match(/due:(\d{4}-\d{2}-\d{2})/);
      const cleanDescription = description.replace(/\s*due:\d{4}-\d{2}-\d{2}/, '').trim();
      const dueDate = dueMatch ? dueMatch[1] : undefined;

      const result = await client.addAction({
        repository,
        actionDescription: cleanDescription,
        dueDate,
        autoCommit: true,
      });

      if (!result.success) {
        console.log(formatError(result.error || 'Failed to add action step'));
        return;
      }

      console.log(formatSuccess(`Action step added: ${cleanDescription}`));
      break;
    }

    case 'complete': {
      const actionName = actionArgs.join(' ');
      if (!actionName) {
        console.log(formatError('Usage: /stc action complete "<action name>"'));
        return;
      }

      const repository = context.currentRepository;
      if (!repository) {
        console.log(formatError('Could not detect repository'));
        return;
      }

      const result = await client.completeAction(repository, actionName);

      if (!result.success) {
        console.log(formatError(result.error || 'Failed to complete action'));
        return;
      }

      console.log(formatSuccess(`Action completed: ${actionName}`));
      break;
    }

    default:
      console.log(formatHeader('STC Action Commands'));
      console.log(chalk.dim('/stc action add "<description>"    - Add a new action step'));
      console.log(chalk.dim('/stc action complete "<name>"      - Mark action as complete'));
      break;
  }
}

// ═══════════════════════════════════════════════════════════════════
// File Display Command
// ═══════════════════════════════════════════════════════════════════

async function handleFileCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient,
  filename: STCFileName,
  glyph: string
): Promise<void> {
  const repository = context.args[0] || context.currentRepository;

  if (!repository) {
    console.log(formatError('Could not detect repository. Specify as argument.'));
    return;
  }

  const [owner, repo] = repository.split('/');
  const result = await client.getSTCFile(owner, repo, filename);

  if (!result.success || !result.data?.exists) {
    console.log(formatWarning(`${filename} not found in ${repository}`));
    return;
  }

  console.log(formatHeader(`${glyph} ${filename}`));
  console.log(result.data.content);
}

// ═══════════════════════════════════════════════════════════════════
// Sync & Commit Commands
// ═══════════════════════════════════════════════════════════════════

async function handleSyncCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const repository = context.args[0] || context.currentRepository;

  if (!repository) {
    console.log(formatError('Could not detect repository'));
    return;
  }

  console.log(chalk.dim(`Syncing STC files to chart for ${repository}...`));

  const result = await client.syncChartWithFiles(repository);

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to sync'));
    return;
  }

  console.log(formatSuccess('STC files synced to chart'));
}

async function handleCommitCommand(
  context: STCCommandContext,
  client: STCWorkspaceClient
): Promise<void> {
  const repository = context.args[0] || context.currentRepository;

  if (!repository) {
    console.log(formatError('Could not detect repository'));
    return;
  }

  console.log(chalk.dim(`Committing chart changes for ${repository}...`));

  const result = await client.commitChartChanges(repository);

  if (!result.success) {
    console.log(formatError(result.error || 'Failed to commit'));
    return;
  }

  console.log(formatSuccess('Chart changes committed and pushed'));
}

// ═══════════════════════════════════════════════════════════════════
// Charts Read Command (offline, file-based)
// ═══════════════════════════════════════════════════════════════════

async function handleChartsCommand(
  context: STCCommandContext
): Promise<void> {
  const subCommand = context.args[0]?.toLowerCase();

  if (subCommand !== 'read' || !context.args[1]) {
    console.log(formatHeader(`${GLYPHS.chart} STC Charts Commands`));
    console.log(chalk.dim('/stc charts read <path>   Read charts from a JSONL file'));
    return;
  }

  const filePath = context.args[1];
  const { existsSync } = await import('fs');

  if (!existsSync(filePath)) {
    console.log(formatError(`File not found: ${filePath}`));
    return;
  }

  const client = new FileChartClient({ memoryPath: filePath });
  const charts = await client.listActiveCharts();

  if (charts.length === 0) {
    console.log(chalk.dim('No charts found in ' + filePath));
    return;
  }

  console.log(formatHeader(`${GLYPHS.chart} Charts (${charts.length})`));

  for (const chart of charts) {
    const total = chart.actionSteps?.length || 0;
    const done = chart.actionSteps?.filter((s: any) => s.completionStatus).length || 0;
    const ratio = total > 0 ? done / total : 0;
    const filled = Math.round(ratio * 10);
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);

    console.log(chalk.bold(`  ${chart.chartId}`));
    console.log(chalk.dim(`    ${chart.desiredOutcome?.substring(0, 70)}`));
    console.log(chalk.dim(`    Progress: [${bar}] ${done}/${total} (${Math.round(ratio * 100)}%)`));
    console.log('');
  }
}

// ═══════════════════════════════════════════════════════════════════
// Help
// ═══════════════════════════════════════════════════════════════════

function printSTCHelp(): void {
  console.log(formatHeader(`${GLYPHS.chart} STC Commands`));
  console.log(chalk.bold('Workspace Configuration:'));
  console.log(chalk.dim('  /stc config list                    List configured workspaces'));
  console.log(chalk.dim('  /stc config add <repo> <path>       Add workspace mapping'));
  console.log(chalk.dim('  /stc config remove <repo>           Remove workspace'));
  console.log('');
  console.log(chalk.bold('STC File Operations:'));
  console.log(chalk.dim('  /stc load [repo]                    Load STC files'));
  console.log(chalk.dim('  /stc goal [repo]                    Show STCGOAL.md'));
  console.log(chalk.dim('  /stc issue [repo]                   Show STCISSUE.md'));
  console.log(chalk.dim('  /stc mastery [repo]                 Show STCMASTERY.md'));
  console.log('');
  console.log(chalk.bold('Chart Operations:'));
  console.log(chalk.dim('  /stc status [repo]                  Show workspace status'));
  console.log(chalk.dim('  /stc observe "<text>"               Add observation'));
  console.log(chalk.dim('  /stc action add "<text>"            Add action step'));
  console.log(chalk.dim('  /stc action complete "<name>"       Complete action'));
  console.log(chalk.dim('  /stc charts read <path>             Read charts from JSONL file'));
  console.log(chalk.dim('  /stc sync                           Sync files to chart'));
  console.log(chalk.dim('  /stc commit                         Commit chart changes'));
  console.log('');
  console.log(chalk.dim('Repository is auto-detected from git or can be specified.'));
}

// ═══════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════

function detectRepositoryFromPath(projectRoot: string): string | undefined {
  // Try to detect from git remote
  try {
    const { execSync } = require('child_process');
    const remote = execSync('git remote get-url origin', {
      cwd: projectRoot,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    // Parse GitHub URL
    const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+)/);
    if (match) {
      return match[1].replace(/\.git$/, '');
    }
  } catch {
    // Not a git repo or no remote
  }

  return undefined;
}

function getFileGlyph(filename: STCFileName): string {
  switch (filename) {
    case 'STCGOAL.md':
      return GLYPHS.goal;
    case 'STCISSUE.md':
      return GLYPHS.issue;
    case 'STCMASTERY.md':
      return GLYPHS.mastery;
    case 'STC.md':
      return GLYPHS.chart;
    default:
      return GLYPHS.file;
  }
}
