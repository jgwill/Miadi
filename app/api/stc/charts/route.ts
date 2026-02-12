/**
 * STC Workspace Charts API
 * Manage coaia-narrative charts in workspaces
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  initializeWorkspaceChart,
  getWorkspaceChart,
  listWorkspaceCharts,
  getFullWorkspaceChart,
  listFullWorkspaceCharts,
  addChartObservation,
  addChartActionStep,
  addChartNarrativeBeat,
  autoCommitChartChanges,
  syncSTCFilesToChart,
  isAutoCommitEnabled,
} from '@/lib/stc/chart-manager';

/**
 * GET /api/stc/charts - List charts or get specific chart
 */
export async function GET(request: NextRequest) {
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
      case 'initialize': {
        const result = initializeWorkspaceChart(repository, {
          chartName: name,
          desiredOutcome: body.desiredOutcome,
          currentReality: body.currentReality,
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
        
        const result = addChartObservation(repository, body.observation, name);
        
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
        
        const result = addChartActionStep(repository, body.title, {
          chartName: name,
          dueDate: body.dueDate,
          currentReality: body.currentReality,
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
        
        const result = addChartNarrativeBeat(
          repository,
          {
            title: body.title,
            act: body.act,
            type_dramatic: body.type_dramatic,
            description: body.description,
            universes: body.universes,
            lessons: body.lessons,
          },
          name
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
        const result = syncSTCFilesToChart(repository);
        
        if (!result.success) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        
        return NextResponse.json({
          success: true,
          synced: result.synced,
          message: `Synced ${result.synced.length} STC files`,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}. Valid actions: initialize, add-observation, add-action, add-beat, commit, sync` },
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
