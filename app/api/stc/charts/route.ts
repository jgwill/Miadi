import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Workspace Charts API
 * Manage coaia-narrative charts in workspaces
 */

import { NextRequest, NextResponse } from 'next/server';
// Every chart action is written through coaia-narrative's writer
// (lib/stc/workspace-charts.ts); the git side is lib/stc/chart-commit.ts. P4,
// jgwill/Miadi#679. A request may name the chart in its file with `chartId`.
import {
  initializeWorkspaceChart,
  getWorkspaceChart,
  listWorkspaceCharts,
  getFullWorkspaceChart,
  listFullWorkspaceCharts,
  addChartObservation,
  addChartActionStep,
  addChartNarrativeBeat,
  syncSTCFilesToChart,
  updateChartDesiredOutcome,
  updateChartCurrentReality,
  deleteChartCurrentReality,
  updateChartActionStep,
  deleteChartActionStep,
  toggleChartActionStep,
  completeChartActionStep,
  telescopeChartActionStep,
} from '@/lib/stc/workspace-charts';
import { autoCommitChartChanges, isAutoCommitEnabled } from '@/lib/stc/chart-commit';
import { recordIssueEvent, recordSubIssueEvent } from '@/lib/stc/issue-charts';

/**
 * GET /api/stc/charts - List charts or get specific chart
 */
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const repository = searchParams.get('repository');
    const chartName = searchParams.get('name');
    const full = searchParams.get('full') !== 'false';

    if (!repository) {
      return NextResponse.json(
        { error: 'Missing required parameter: repository' },
        { status: 400 }
      );
    }

    if (chartName) {
      const chart = full
        ? getFullWorkspaceChart(repository, chartName)
        : getWorkspaceChart(repository, chartName);
      
      if (!chart) {
        return NextResponse.json(
          { error: 'Chart not found', repository, name: chartName },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, chart });
    }

    const charts = full
      ? listFullWorkspaceCharts(repository)
      : listWorkspaceCharts(repository);
    
    return NextResponse.json({
      success: true,
      repository,
      count: charts.length,
      charts,
    });
  } catch (error) {
    console.error('Error listing charts:', error);
    return NextResponse.json(
      { error: 'Failed to list charts' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/stc/charts - Initialize chart or add content
 * Actions: initialize, add-observation, add-action, add-beat, commit, sync
 */
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();
    const { action, repository, name } = body;

    if (!repository) {
      return NextResponse.json(
        { error: 'Missing required field: repository' },
        { status: 400 }
      );
    }

    switch (action) {
      // One chart per GitHub issue, written through coaia-narrative/writer
      // (lib/stc/issue-charts.ts). Replaces the one-line-per-event observation
      // the issue bot used to append to the workspace chart. #679
      case 'issue-event': {
        if (!body.payload || typeof body.payload !== 'object') {
          return NextResponse.json({ error: 'Missing required field: payload (the webhook body)' }, { status: 400 });
        }
        const result = await recordIssueEvent(repository, body.payload, {
          action: typeof body.eventAction === 'string' && body.eventAction ? body.eventAction : undefined,
          subject: typeof body.subject === 'string' && body.subject ? body.subject : null,
          actor: typeof body.actor === 'string' && body.actor ? body.actor : null,
        });
        if (!result.success) {
          return NextResponse.json({ success: false, error: result.error }, { status: result.status });
        }
        return NextResponse.json(result);
      }

      // A GitHub sub-issue link: the sub-issue's chart telescoped under its parent's.
      case 'sub-issue-event': {
        if (!body.payload || typeof body.payload !== 'object') {
          return NextResponse.json({ error: 'Missing required field: payload (the webhook body)' }, { status: 400 });
        }
        const result = await recordSubIssueEvent(
          repository,
          body.payload,
          typeof body.eventAction === 'string' && body.eventAction ? body.eventAction : undefined
        );
        if (!result.success) {
          return NextResponse.json({ success: false, error: result.error }, { status: result.status });
        }
        return NextResponse.json(result);
      }

      case 'initialize': {
        const opts = body.options || {};
        const result = await initializeWorkspaceChart(repository, {
          chartName: name,
          desiredOutcome: opts.desiredOutcome || body.desiredOutcome,
          currentReality: opts.currentReality || body.currentReality,
        });
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        return NextResponse.json({
          success: true,
          chartPath: result.chartPath,
          message: 'Chart initialized successfully',
        });
      }

      case 'add-observation': {
        if (!body.observation) {
          return NextResponse.json(
            { error: 'Missing required field: observation' },
            { status: 400 }
          );
        }
        
        const result = await addChartObservation(repository, body.observation, name, body.chartId);
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        // Auto-commit if explicitly requested OR workspace has autoSync enabled
        const shouldCommit = body.autoCommit === true || 
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommit) {
          autoCommitChartChanges(repository, `[coaia] Observation: ${body.observation.substring(0, 50)}`);
        }
        
        return NextResponse.json({
          success: true,
          message: 'Observation added successfully',
          autoCommitted: shouldCommit,
        });
      }

      case 'add-action': {
        if (!body.title) {
          return NextResponse.json(
            { error: 'Missing required field: title' },
            { status: 400 }
          );
        }
        
        const result = await addChartActionStep(repository, body.title, {
          chartName: name,
          dueDate: body.dueDate,
          currentReality: body.currentReality,
          chartId: body.chartId,
        });
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        // Auto-commit if explicitly requested OR workspace has autoSync enabled
        const shouldCommit = body.autoCommit === true || 
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommit) {
          autoCommitChartChanges(repository, `[coaia] Action: ${body.title.substring(0, 50)}`);
        }
        
        return NextResponse.json({
          success: true,
          actionId: result.actionId,
          message: 'Action step added successfully',
          autoCommitted: shouldCommit,
        });
      }

      case 'add-beat': {
        if (!body.title || !body.act || !body.type_dramatic || !body.description) {
          return NextResponse.json(
            { error: 'Missing required fields: title, act, type_dramatic, description' },
            { status: 400 }
          );
        }
        
        const result = await addChartNarrativeBeat(
          repository,
          {
            title: body.title,
            act: body.act,
            type_dramatic: body.type_dramatic,
            description: body.description,
            perspective_types: body.perspective_types,
            universes: body.universes, // accepted alias of perspective_types
            lessons: body.lessons,
          },
          name,
          body.chartId
        );
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        // Auto-commit if explicitly requested OR workspace has autoSync enabled
        const shouldCommit = body.autoCommit === true || 
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommit) {
          autoCommitChartChanges(repository, `[coaia] Beat: ${body.title.substring(0, 50)}`);
        }
        
        return NextResponse.json({
          success: true,
          beatId: result.beatId,
          message: 'Narrative beat added successfully',
          autoCommitted: shouldCommit,
        });
      }

      case 'commit': {
        const result = autoCommitChartChanges(repository, body.message);
        
        if (!result.success && result.error !== 'No changes to commit') {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        return NextResponse.json({
          success: true,
          message: result.error === 'No changes to commit' ? 'No changes to commit' : 'Changes committed and pushed',
        });
      }

      case 'sync': {
        const result = await syncSTCFilesToChart(repository);
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        return NextResponse.json({
          success: true,
          synced: result.synced,
          message: `Synced ${result.synced.length} STC files`,
        });
      }

      case 'update-desired-outcome': {
        if (!body.text) {
          return NextResponse.json(
            { error: 'Missing required field: text' },
            { status: 400 }
          );
        }
        const result = await updateChartDesiredOutcome(repository, body.text, name, body.chartId);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitDO = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitDO) {
          autoCommitChartChanges(repository, `[coaia] Update desired outcome`);
        }
        return NextResponse.json({ success: true, message: 'Desired outcome updated', autoCommitted: shouldCommitDO });
      }

      case 'update-current-reality': {
        if (body.index === undefined || !body.text) {
          return NextResponse.json(
            { error: 'Missing required fields: index, text' },
            { status: 400 }
          );
        }
        const result = await updateChartCurrentReality(repository, body.index, body.text, name, body.chartId);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitCR = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitCR) {
          autoCommitChartChanges(repository, `[coaia] Update current reality`);
        }
        return NextResponse.json({ success: true, message: 'Current reality updated', autoCommitted: shouldCommitCR });
      }

      case 'delete-current-reality': {
        if (body.index === undefined) {
          return NextResponse.json(
            { error: 'Missing required field: index' },
            { status: 400 }
          );
        }
        const result = await deleteChartCurrentReality(repository, body.index, name, body.chartId);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitDCR = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitDCR) {
          autoCommitChartChanges(repository, `[coaia] Delete current reality observation`);
        }
        return NextResponse.json({ success: true, message: 'Observation deleted', autoCommitted: shouldCommitDCR });
      }

      case 'update-action': {
        if (!body.actionId || !body.text) {
          return NextResponse.json(
            { error: 'Missing required fields: actionId, text' },
            { status: 400 }
          );
        }
        const result = await updateChartActionStep(repository, body.actionId, body.text, name);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitUA = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitUA) {
          autoCommitChartChanges(repository, `[coaia] Update action: ${body.text.substring(0, 50)}`);
        }
        return NextResponse.json({ success: true, message: 'Action step updated', autoCommitted: shouldCommitUA });
      }

      case 'delete-action': {
        if (!body.actionId) {
          return NextResponse.json(
            { error: 'Missing required field: actionId' },
            { status: 400 }
          );
        }
        const result = await deleteChartActionStep(repository, body.actionId, name);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitDA = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitDA) {
          autoCommitChartChanges(repository, `[coaia] Delete action step`);
        }
        return NextResponse.json({ success: true, message: 'Action step deleted', autoCommitted: shouldCommitDA });
      }

      // @miadi/code's completeAction sends this, with actionStepName (0.1.5 and
      // earlier). It completes the step; it never toggles one back to pending.
      case 'complete-action': {
        const actionId = body.actionStepName || body.actionId;
        if (!actionId) {
          return NextResponse.json(
            { error: 'Missing required field: actionStepName (or actionId)' },
            { status: 400 }
          );
        }
        const result = await completeChartActionStep(repository, actionId, name);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitCA = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitCA) {
          autoCommitChartChanges(repository, `[coaia] Complete action: ${actionId}`);
        }
        return NextResponse.json({ success: true, completed: true, message: 'Action completed', autoCommitted: shouldCommitCA });
      }

      case 'toggle-action': {
        if (!body.actionId) {
          return NextResponse.json(
            { error: 'Missing required field: actionId' },
            { status: 400 }
          );
        }
        const result = await toggleChartActionStep(repository, body.actionId, name);
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitTA = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitTA) {
          autoCommitChartChanges(repository, `[coaia] Toggle action: ${body.actionId}`);
        }
        return NextResponse.json({ success: true, completed: result.completed, message: 'Action toggled', autoCommitted: shouldCommitTA });
      }

      case 'telescope-action': {
        if (!body.actionId) {
          return NextResponse.json(
            { error: 'Missing required field: actionId' },
            { status: 400 }
          );
        }
        const result = await telescopeChartActionStep(
          repository,
          body.actionId,
          body.currentReality || 'Starting work on this action step',
          name
        );
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        const shouldCommitTel = body.autoCommit === true ||
          (body.autoCommit !== false && isAutoCommitEnabled(repository));
        if (shouldCommitTel) {
          autoCommitChartChanges(repository, `[coaia] Telescope action into sub-chart ${result.newChartId}`);
        }
        return NextResponse.json({
          success: true,
          newChartId: result.newChartId,
          message: 'Telescoped chart created',
          autoCommitted: shouldCommitTel,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}. Valid actions: initialize, add-observation, add-action, add-beat, update-desired-outcome, update-current-reality, delete-current-reality, update-action, delete-action, toggle-action, complete-action, telescope-action, commit, sync` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Error processing chart action:', error);
    return NextResponse.json(
      { error: 'Failed to process chart action' },
      { status: 500 }
    );
  }
}
