/**
 * STC Workspace Chart Manager
 * Manages coaia-narrative charts (.coaia/*.jsonl) in workspaces
 * Integrates with STC bots for automatic chart updates
 */

import fs from 'fs';
import { execFileSync } from 'child_process';
import path from 'path';
import type { STCBotName } from '@/lib/stc-bot-detector';
import { resolveWorkspace, STCWorkspace } from './workspace-resolver';
import { trace } from '../tracer';
import { toPerspectiveValues } from '../perspective';

export interface WorkspaceChart {
  chartId: string;
  filePath: string;
  desiredOutcome?: string;
  currentReality?: string;
  actionCount: number;
  lastUpdated: string;
}

export interface ChartRecord {
  type: 'entity' | 'relation';
  name?: string;
  entityType?: string;
  observations?: string[];
  metadata?: Record<string, unknown>;
  from?: string;
  to?: string;
  relationType?: string;
}

const COAIA_DIR = '.coaia';
const STC_CHART_SUFFIX = 'stc-chart.jsonl';

/**
 * Get the .coaia directory path for a workspace
 */
export function getCoaiaDir(workspacePath: string): string {
  return path.join(workspacePath, COAIA_DIR);
}

/**
 * Get the STC chart file path for a workspace
 */
export function getSTCChartPath(workspacePath: string, chartName?: string): string {
  const coaiaDir = getCoaiaDir(workspacePath);
  const filename = chartName ? `${chartName}.jsonl` : STC_CHART_SUFFIX;
  return path.join(coaiaDir, filename);
}

/**
 * Check whether a chart record is valid for persistence.
 * Entity records must have a non-null entityType AND at least one observation.
 * Relation records are always valid (they don't carry observations).
 */
function isValidRecord(record: ChartRecord): boolean {
  if (record.type === 'relation') return true;
  // Entity records: entityType must be truthy and observations non-empty
  if (!record.entityType) return false;
  if (!record.observations || record.observations.length === 0) return false;
  return true;
}

/**
 * Write chart records to JSONL, filtering out invalid entity lines.
 * Emits a trace when bad records are skipped.
 */
function writeChartRecords(chartPath: string, records: ChartRecord[]): void {
  const clean: ChartRecord[] = [];
  let skipped = 0;

  for (const r of records) {
    if (isValidRecord(r)) {
      clean.push(r);
    } else {
      skipped++;
      trace('stc.chart.skippedInvalidRecord', {
        chartPath,
        entityType: r.entityType ?? null,
        observationsLength: r.observations?.length ?? 0,
      });
    }
  }

  if (skipped > 0) {
    trace('stc.chart.hygieneSummary', { chartPath, skipped, kept: clean.length });
  }

  fs.writeFileSync(chartPath, clean.map(r => JSON.stringify(r)).join('\n') + '\n');
}

/**
 * Initialize a coaia-narrative chart directory for a workspace
 */
export function initializeWorkspaceChart(
  repository: string,
  options?: {
    chartName?: string;
    desiredOutcome?: string;
    currentReality?: string;
  }
): { success: boolean; chartPath: string; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return {
      success: false,
      chartPath: '',
      error: `Workspace not found or doesn't exist: ${repository}`,
    };
  }

  const workspacePath = resolved.workspace.localPath;
  const coaiaDir = getCoaiaDir(workspacePath);
  const chartName = options?.chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, chartName);

  try {
    // Create .coaia directory if it doesn't exist
    if (!fs.existsSync(coaiaDir)) {
      fs.mkdirSync(coaiaDir, { recursive: true });
    }

    // Don't overwrite if chart already exists
    if (fs.existsSync(chartPath)) {
      return { success: true, chartPath, error: 'Chart already exists' };
    }

    // Create initial chart structure
    const timestamp = new Date().toISOString();
    const chartId = `chart_${Date.now()}`;
    
    const desiredOutcome = options?.desiredOutcome || 
      `Successful development and collaboration on ${repository}`;
    const currentReality = options?.currentReality ||
      `Repository initialized with STC bot integration`;

    const records: ChartRecord[] = [
      // Chart entity
      {
        type: 'entity',
        name: `${chartId}_chart`,
        entityType: 'structural_tension_chart',
        observations: [`Chart created for ${repository} on ${timestamp}`],
        metadata: {
          chartId,
          repository,
          level: 0,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      // Desired outcome
      {
        type: 'entity',
        name: `${chartId}_desired_outcome`,
        entityType: 'desired_outcome',
        observations: [desiredOutcome],
        metadata: {
          chartId,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      // Current reality
      {
        type: 'entity',
        name: `${chartId}_current_reality`,
        entityType: 'current_reality',
        observations: [currentReality],
        metadata: {
          chartId,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      // Relations
      {
        type: 'relation',
        from: `${chartId}_chart`,
        to: `${chartId}_desired_outcome`,
        relationType: 'contains',
        metadata: { createdAt: timestamp },
      },
      {
        type: 'relation',
        from: `${chartId}_chart`,
        to: `${chartId}_current_reality`,
        relationType: 'contains',
        metadata: { createdAt: timestamp },
      },
      {
        type: 'relation',
        from: `${chartId}_current_reality`,
        to: `${chartId}_desired_outcome`,
        relationType: 'creates_tension_with',
        metadata: { createdAt: timestamp },
      },
    ];

    // Write JSONL file
    writeChartRecords(chartPath, records);

    return { success: true, chartPath };
  } catch (error) {
    return {
      success: false,
      chartPath: '',
      error: `Failed to initialize chart: ${error}`,
    };
  }
}

/**
 * Draft the chart a steered mention belongs to — the chartId is born HERE, in
 * the dispatch path, before any seat reads the steering.
 *
 * One chart per (repository, bot, subject): repeat events on the same issue
 * land as observations on the same chart rather than as new charts. This is
 * the aggregation that keeps a seat's day readable — by 2026-08-04 the seat
 * store held 28 hand-made master charts because every mention had to become
 * one by hand.
 *
 * A null return means "no chart was drafted" and the caller renders that
 * honestly (the ABSENT discipline in steering.ts) — it must never fail a
 * dispatch.
 */
export function draftSteerChart(
  repository: string,
  opts: {
    bot: string;
    /** "issue-42" | "pr-7" | mention id — whatever identifies the subject. */
    discriminator: string;
    issueTitle?: string;
    commentBody?: string;
    eventType?: string;
    author?: string;
  },
): { chartId: string; chartName: string; chartPath: string; created: boolean } | null {
  const chartName = `steer-${opts.bot}-${opts.discriminator}`.replace(/[^A-Za-z0-9._-]+/g, '-');
  const stamp = new Date().toISOString();
  const observation =
    `[${stamp}] ${opts.eventType || 'event'} by ${opts.author || '(none given)'}: ` +
    `${(opts.commentBody || opts.issueTitle || '(no body)').slice(0, 300)}`;

  const existing = getWorkspaceChart(repository, chartName);
  if (existing && existing.chartId !== 'unknown') {
    const added = addChartObservation(repository, observation, chartName, existing.chartId);
    if (!added.success) return null;
    return { chartId: existing.chartId, chartName, chartPath: existing.filePath, created: false };
  }

  const init = initializeWorkspaceChart(repository, {
    chartName,
    desiredOutcome: opts.issueTitle
      ? `${opts.issueTitle} — reached as stated, with the work recorded on this chart`
      : `The steered mention ${opts.discriminator} on ${repository} reaches its stated outcome`,
    currentReality: observation,
  });
  if (!init.success) return null;

  const written = getWorkspaceChart(repository, chartName);
  if (!written || written.chartId === 'unknown') return null;
  return { chartId: written.chartId, chartName, chartPath: init.chartPath, created: true };
}

/**
 * Add an observation to a workspace chart's current reality
 */
export function addChartObservation(
  repository: string,
  observation: string,
  chartName?: string,
  /** Names WHICH chart in the file. Without it a store holding more than one
   *  chart of this kind is REFUSED rather than written to at random. */
  chartId?: string,
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    // Initialize chart if it doesn't exist
    const init = initializeWorkspaceChart(repository, { chartName: name });
    if (!init.success) {
      return { success: false, error: init.error };
    }
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    // Find current reality entity
    const crLookup = findUniqueEntityIndex(records, 'current_reality', chartId);
    if ('error' in crLookup) return { success: false, error: crLookup.error };
    const currentRealityIndex = crLookup.idx;

    // Add observation
    const timestamp = new Date().toISOString();
    const currentReality = records[currentRealityIndex];
    if (!currentReality.observations) {
      currentReality.observations = [];
    }
    currentReality.observations.push(`[${timestamp}] ${observation}`);
    if (currentReality.metadata) {
      currentReality.metadata.updatedAt = timestamp;
    }

    // Write back
    writeChartRecords(chartPath, records);

    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to add observation: ${error}` };
  }
}

/**
 * Add an action step to a workspace chart
 */
export function addChartActionStep(
  repository: string,
  actionTitle: string,
  options?: {
    chartName?: string;
    dueDate?: string;
    currentReality?: string;
  }
): { success: boolean; actionId?: string; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = options?.chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    const init = initializeWorkspaceChart(repository, { chartName: name });
    if (!init.success) {
      return { success: false, error: init.error };
    }
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    // Find chart entity to get chartId
    const chartEntity = records.find(
      r => r.type === 'entity' && r.entityType === 'structural_tension_chart'
    );
    const chartId = chartEntity?.metadata?.chartId || `chart_${Date.now()}`;

    // Count existing actions
    const actionCount = records.filter(
      r => r.type === 'entity' && r.entityType === 'action_step'
    ).length;

    const timestamp = new Date().toISOString();
    const actionId = `${chartId}_action_${actionCount + 1}`;

    // Create action step entity
    const actionEntity: ChartRecord = {
      type: 'entity',
      name: actionId,
      entityType: 'action_step',
      observations: [actionTitle],
      metadata: {
        chartId,
        dueDate: options?.dueDate,
        completionStatus: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    };

    // Create relation
    const actionRelation: ChartRecord = {
      type: 'relation',
      from: `${chartId}_chart`,
      to: actionId,
      relationType: 'contains',
      metadata: { createdAt: timestamp },
    };

    const advanceRelation: ChartRecord = {
      type: 'relation',
      from: actionId,
      to: `${chartId}_desired_outcome`,
      relationType: 'advances_toward',
      metadata: { createdAt: timestamp },
    };

    records.push(actionEntity, actionRelation, advanceRelation);

    writeChartRecords(chartPath, records);

    return { success: true, actionId };
  } catch (error) {
    return { success: false, error: `Failed to add action step: ${error}` };
  }
}

/**
 * Add a narrative beat to a workspace chart
 */
export function addChartNarrativeBeat(
  repository: string,
  beatData: {
    title: string;
    act: number;
    type_dramatic: string;
    description: string;
    /** Perspectives that read this beat: engineer, ceremony, story_engine. */
    perspective_types?: string[];
    /** @deprecated accepted alias of perspective_types (jgwill/Miadi#676) */
    universes?: string[];
    lessons?: string[];
  },
  chartName?: string
): { success: boolean; beatId?: string; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    const init = initializeWorkspaceChart(repository, { chartName: name });
    if (!init.success) {
      return { success: false, error: init.error };
    }
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const chartEntity = records.find(
      r => r.type === 'entity' && r.entityType === 'structural_tension_chart'
    );
    const chartId = chartEntity?.metadata?.chartId || `chart_${Date.now()}`;

    const timestamp = new Date().toISOString();
    const beatId = `${chartId}_beat_${Date.now()}`;
    // Writers store bare values under perspective_types; an input sent with the
    // old `universes` key or '*-world' values is mapped (jgwill/Miadi#676).
    const requested = toPerspectiveValues(beatData.perspective_types ?? beatData.universes);
    const perspectiveTypes = requested.length > 0 ? requested : ['engineer'];

    const beatEntity: ChartRecord = {
      type: 'entity',
      name: beatId,
      entityType: 'narrative_beat',
      observations: [
        `Act ${beatData.act} ${beatData.type_dramatic}`,
        `Timestamp: ${timestamp}`,
        `Perspectives: ${perspectiveTypes.join(', ')}`,
      ],
      metadata: {
        chartId,
        act: beatData.act,
        type_dramatic: beatData.type_dramatic,
        perspective_types: perspectiveTypes,
        timestamp,
        createdAt: timestamp,
        narrative: {
          title: beatData.title,
          description: beatData.description,
          lessons: beatData.lessons || [],
        },
      },
    };

    const beatRelation: ChartRecord = {
      type: 'relation',
      from: `${chartId}_chart`,
      to: beatId,
      relationType: 'documents',
      metadata: { createdAt: timestamp },
    };

    records.push(beatEntity, beatRelation);

    writeChartRecords(chartPath, records);

    return { success: true, beatId };
  } catch (error) {
    return { success: false, error: `Failed to add narrative beat: ${error}` };
  }
}

/**
 * Get workspace chart summary
 */
export function getWorkspaceChart(
  repository: string,
  chartName?: string
): WorkspaceChart | null {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return null;
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const chartEntity = records.find(
      r => r.type === 'entity' && r.entityType === 'structural_tension_chart'
    );
    const desiredOutcome = records.find(
      r => r.type === 'entity' && r.entityType === 'desired_outcome'
    );
    const currentReality = records.find(
      r => r.type === 'entity' && r.entityType === 'current_reality'
    );
    const actions = records.filter(
      r => r.type === 'entity' && r.entityType === 'action_step'
    );

    return {
      chartId: chartEntity?.metadata?.chartId as string || 'unknown',
      filePath: chartPath,
      desiredOutcome: desiredOutcome?.observations?.[0],
      currentReality: currentReality?.observations?.slice(-1)[0],
      actionCount: actions.length,
      lastUpdated: chartEntity?.metadata?.updatedAt as string || new Date().toISOString(),
    };
  } catch (error) {
    console.error('Failed to read workspace chart:', error);
    return null;
  }
}

/**
 * List all charts in a workspace
 */
export function listWorkspaceCharts(repository: string): WorkspaceChart[] {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return [];
  }

  const coaiaDir = getCoaiaDir(resolved.workspace.localPath);
  
  if (!fs.existsSync(coaiaDir)) {
    return [];
  }

  const charts: WorkspaceChart[] = [];
  const files = fs.readdirSync(coaiaDir).filter(f => f.endsWith('.jsonl'));

  for (const file of files) {
    const chartName = file.replace('.jsonl', '');
    const chart = getWorkspaceChart(repository, chartName);
    if (chart) {
      charts.push(chart);
    }
  }

  return charts;
}

/**
 * Get full workspace chart data for UI rendering
 * Includes all entities and relations
 */
export interface FullWorkspaceChart {
  chartId: string;
  repository: string;
  chartEntity?: ChartRecord;
  desiredOutcome?: ChartRecord;
  currentReality?: ChartRecord;
  actions: ChartRecord[];
  narrativeBeats: ChartRecord[];
  relations: ChartRecord[];
}

export function getFullWorkspaceChart(
  repository: string,
  chartName?: string
): FullWorkspaceChart | null {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return null;
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));
    
    const chartEntity = records.find(
      r => r.type === 'entity' && r.entityType === 'structural_tension_chart'
    );
    const desiredOutcome = records.find(
      r => r.type === 'entity' && r.entityType === 'desired_outcome'
    );
    const currentReality = records.find(
      r => r.type === 'entity' && r.entityType === 'current_reality'
    );
    const actions = records.filter(
      r => r.type === 'entity' && r.entityType === 'action_step'
    );
    const narrativeBeats = records.filter(
      r => r.type === 'entity' && r.entityType === 'narrative_beat'
    );
    const relations = records.filter(r => r.type === 'relation');

    return {
      chartId: chartEntity?.metadata?.chartId as string || 'unknown',
      repository,
      chartEntity,
      desiredOutcome,
      currentReality,
      actions,
      narrativeBeats,
      relations,
    };
  } catch (error) {
    console.error('Failed to read full workspace chart:', error);
    return null;
  }
}

/**
 * List all charts in workspace with full data for UI
 */
export function listFullWorkspaceCharts(repository: string): FullWorkspaceChart[] {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return [];
  }

  const coaiaDir = getCoaiaDir(resolved.workspace.localPath);
  
  if (!fs.existsSync(coaiaDir)) {
    return [];
  }

  const charts: FullWorkspaceChart[] = [];
  const files = fs.readdirSync(coaiaDir).filter(f => f.endsWith('.jsonl'));
  
  for (const file of files) {
    const chartName = file.replace('.jsonl', '');
    const chart = getFullWorkspaceChart(repository, chartName);
    if (chart) {
      charts.push(chart);
    }
  }

  return charts;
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
    const { execSync } = require('child_process');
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

/**
 * Update desired outcome text for a workspace chart
 */
/**
 * Find exactly one entity of a type, or refuse.
 *
 * WHY THIS EXISTS. Four chart-level mutation sites used
 * `records.findIndex(r => r.entityType === '<type>')` with **no chart
 * discriminator**. `chartName` selects the FILE, not the chart inside it — and a
 * live store measured 2026-07-29 held **29 charts in one file**. So
 * `updateChartDesiredOutcome` overwrote an arbitrary chart's outcome, persisted
 * it, and returned `success: true`. The action-step mutations already filtered on
 * `r.name === actionId`; three of seven places had the discriminator and four did
 * not.
 *
 * The cure is not a better guess. When more than one candidate exists and no
 * `chartId` was given, this REFUSES and names the count, because writing to one
 * of twenty-nine at random is the failure mode, not the ambiguity.
 */
function findUniqueEntityIndex(
  records: ChartRecord[],
  entityType: string,
  chartId?: string,
): { idx: number } | { error: string } {
  const candidates: number[] = [];
  records.forEach((r, i) => {
    if (r.type !== 'entity' || r.entityType !== entityType) return;
    if (chartId && r.metadata?.chartId !== chartId) return;
    candidates.push(i);
  });
  if (candidates.length === 1) return { idx: candidates[0]! };
  if (candidates.length === 0) {
    return { error: chartId ? `${entityType} not found for chart ${chartId}` : `${entityType} not found` };
  }
  return {
    error:
      `refusing to write: ${candidates.length} ${entityType} entities in this store and no chartId given. ` +
      `Pass chartId to name which chart you mean — picking one silently is how an unrelated chart gets overwritten.`,
  };
}

export function updateChartDesiredOutcome(
  repository: string,
  text: string,
  chartName?: string,
  /** Names WHICH chart in the file. Without it a store holding more than one
   *  chart of this kind is REFUSED rather than written to at random. */
  chartId?: string,
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const doLookup = findUniqueEntityIndex(records, 'desired_outcome', chartId);
    if ('error' in doLookup) return { success: false, error: doLookup.error };
    const idx = doLookup.idx;

    records[idx].observations = [text];
    if (records[idx].metadata) records[idx].metadata!.updatedAt = new Date().toISOString();

    writeChartRecords(chartPath, records);
    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to update desired outcome: ${error}` };
  }
}

/**
 * Update a specific current reality observation by index
 */
export function updateChartCurrentReality(
  repository: string,
  index: number,
  text: string,
  chartName?: string,
  /** Names WHICH chart in the file. Without it a store holding more than one
   *  chart of this kind is REFUSED rather than written to at random. */
  chartId?: string,
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const crLookup = findUniqueEntityIndex(records, 'current_reality', chartId);
    if ('error' in crLookup) return { success: false, error: crLookup.error };
    const crIdx = crLookup.idx;

    const cr = records[crIdx];
    if (!cr.observations || index < 0 || index >= cr.observations.length) {
      return { success: false, error: 'Invalid observation index' };
    }

    cr.observations[index] = text;
    if (cr.metadata) cr.metadata.updatedAt = new Date().toISOString();

    writeChartRecords(chartPath, records);
    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to update current reality: ${error}` };
  }
}

/**
 * Delete a specific current reality observation by index
 */
export function deleteChartCurrentReality(
  repository: string,
  index: number,
  chartName?: string,
  /** Names WHICH chart in the file. Without it a store holding more than one
   *  chart of this kind is REFUSED rather than written to at random. */
  chartId?: string,
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const crLookup = findUniqueEntityIndex(records, 'current_reality', chartId);
    if ('error' in crLookup) return { success: false, error: crLookup.error };
    const crIdx = crLookup.idx;

    const cr = records[crIdx];
    if (!cr.observations || index < 0 || index >= cr.observations.length) {
      return { success: false, error: 'Invalid observation index' };
    }

    cr.observations.splice(index, 1);
    if (cr.metadata) cr.metadata.updatedAt = new Date().toISOString();

    writeChartRecords(chartPath, records);
    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to delete observation: ${error}` };
  }
}

/**
 * Update an action step's text
 */
export function updateChartActionStep(
  repository: string,
  actionId: string,
  text: string,
  chartName?: string
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const actionIdx = records.findIndex(
      r => r.type === 'entity' && r.entityType === 'action_step' && r.name === actionId
    );
    if (actionIdx === -1) return { success: false, error: 'Action step not found' };

    records[actionIdx].observations = [text];
    if (records[actionIdx].metadata) records[actionIdx].metadata!.updatedAt = new Date().toISOString();

    writeChartRecords(chartPath, records);
    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to update action step: ${error}` };
  }
}

/**
 * Delete an action step by ID
 */
export function deleteChartActionStep(
  repository: string,
  actionId: string,
  chartName?: string
): { success: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const filtered = records.filter(r => {
      if (r.type === 'entity' && r.name === actionId) return false;
      if (r.type === 'relation' && (r.from === actionId || r.to === actionId)) return false;
      return true;
    });

    if (filtered.length === records.length) {
      return { success: false, error: 'Action step not found' };
    }

    writeChartRecords(chartPath, filtered);
    return { success: true };
  } catch (error) {
    return { success: false, error: `Failed to delete action step: ${error}` };
  }
}

/**
 * Toggle action step completion status
 */
export function toggleChartActionStep(
  repository: string,
  actionId: string,
  chartName?: string
): { success: boolean; completed?: boolean; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const actionIdx = records.findIndex(
      r => r.type === 'entity' && r.entityType === 'action_step' && r.name === actionId
    );
    if (actionIdx === -1) return { success: false, error: 'Action step not found' };

    const action = records[actionIdx];
    if (!action.metadata) action.metadata = {};
    const newStatus = !action.metadata.completionStatus;
    action.metadata.completionStatus = newStatus;
    action.metadata.updatedAt = new Date().toISOString();
    if (newStatus) {
      action.metadata.completedAt = new Date().toISOString();
    } else {
      delete action.metadata.completedAt;
    }

    writeChartRecords(chartPath, records);
    return { success: true, completed: newStatus };
  } catch (error) {
    return { success: false, error: `Failed to toggle action: ${error}` };
  }
}

/**
 * Create a telescoped sub-chart from an action step
 */
export function telescopeChartActionStep(
  repository: string,
  actionId: string,
  currentReality: string,
  chartName?: string
): { success: boolean; newChartId?: string; error?: string } {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const name = chartName || repository.replace('/', '-');
  const chartPath = getSTCChartPath(workspacePath, name);

  if (!fs.existsSync(chartPath)) {
    return { success: false, error: 'Chart not found' };
  }

  try {
    const content = fs.readFileSync(chartPath, 'utf-8');
    const lines = content.trim().split('\n');
    const records: ChartRecord[] = lines.map(l => JSON.parse(l));

    const actionIdx = records.findIndex(
      r => r.type === 'entity' && r.entityType === 'action_step' && r.name === actionId
    );
    if (actionIdx === -1) return { success: false, error: 'Action step not found' };

    const action = records[actionIdx];
    const actionTitle = action.observations?.[0] || 'Untitled Action';

    const parentChart = records.find(
      r => r.type === 'entity' && r.entityType === 'structural_tension_chart'
    );
    const parentChartId = parentChart?.metadata?.chartId as string;
    const parentLevel = (parentChart?.metadata?.level as number) || 0;

    const timestamp = new Date().toISOString();
    const newChartId = `chart_${Date.now()}`;

    // Mark original action as telescoped
    if (!action.metadata) action.metadata = {};
    action.metadata.isTelescopedChart = true;
    action.metadata.telescopedChartId = newChartId;
    action.metadata.updatedAt = timestamp;

    // Create new sub-chart entities
    const newRecords: ChartRecord[] = [
      {
        type: 'entity',
        name: `${newChartId}_chart`,
        entityType: 'structural_tension_chart',
        observations: [`Telescoped chart for: ${actionTitle}`],
        metadata: {
          chartId: newChartId,
          level: parentLevel + 1,
          parentChart: parentChartId,
          parentActionStep: actionId,
          completionStatus: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      {
        type: 'entity',
        name: `${newChartId}_desired_outcome`,
        entityType: 'desired_outcome',
        observations: [actionTitle],
        metadata: { chartId: newChartId, createdAt: timestamp, updatedAt: timestamp },
      },
      {
        type: 'entity',
        name: `${newChartId}_current_reality`,
        entityType: 'current_reality',
        observations: [currentReality || 'Starting work on this action step'],
        metadata: { chartId: newChartId, createdAt: timestamp, updatedAt: timestamp },
      },
      {
        type: 'relation',
        from: `${newChartId}_chart`,
        to: `${newChartId}_desired_outcome`,
        relationType: 'contains',
        metadata: { createdAt: timestamp },
      },
      {
        type: 'relation',
        from: `${newChartId}_chart`,
        to: `${newChartId}_current_reality`,
        relationType: 'contains',
        metadata: { createdAt: timestamp },
      },
      {
        type: 'relation',
        from: `${newChartId}_current_reality`,
        to: `${newChartId}_desired_outcome`,
        relationType: 'creates_tension_with',
        metadata: { createdAt: timestamp },
      },
      {
        type: 'relation',
        from: `${newChartId}_chart`,
        to: `${parentChartId}_chart`,
        relationType: 'telescoped_from',
        metadata: { createdAt: timestamp },
      },
    ];

    records.push(...newRecords);
    writeChartRecords(chartPath, records);
    return { success: true, newChartId };
  } catch (error) {
    return { success: false, error: `Failed to telescope action: ${error}` };
  }
}

/**
 * Sync STC.md files with JSONL chart data
 * Parses markdown and updates chart entities
 */
export function syncSTCFilesToChart(
  repository: string
): { success: boolean; synced: string[]; error?: string } {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return { success: false, synced: [], error: 'Workspace not found' };
  }

  const workspacePath = resolved.workspace.localPath;
  const synced: string[] = [];
  const stcFiles = ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md'];
  
  for (const stcFile of stcFiles) {
    const filePath = path.join(workspacePath, stcFile);
    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        
        // Extract key sections from markdown
        const sections: Record<string, string> = {};
        const sectionRegex = /^###?\s+(.+?)\s*\n([\s\S]*?)(?=^###?\s+|\Z)/gm;
        let match;
        while ((match = sectionRegex.exec(content)) !== null) {
          sections[match[1].trim().toLowerCase()] = match[2].trim();
        }
        
        // Map to chart observations based on file type
        if (stcFile === 'STCGOAL.md' && sections['desired outcome']) {
          addChartObservation(repository, `[STCGOAL.md] ${sections['desired outcome'].substring(0, 200)}`);
        }
        if (stcFile === 'STCISSUE.md' && sections['current reality']) {
          addChartObservation(repository, `[STCISSUE.md] ${sections['current reality'].substring(0, 200)}`);
        }
        
        synced.push(stcFile);
      } catch (err) {
        console.error(`Failed to sync ${stcFile}:`, err);
      }
    }
  }
  
  return { success: true, synced };
}
