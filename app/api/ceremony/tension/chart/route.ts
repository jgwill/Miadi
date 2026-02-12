/**
 * GET /api/ceremony/tension/chart
 * 
 * Visualize collective progress toward shared vision
 */

import { NextRequest, NextResponse } from 'next/server';
import type { TensionChartData } from '@/types/ceremony';
import { structuralTensionTracker } from '@/lib/ceremonial-spiral';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const repository = searchParams.get('repository') || 'jgwill/Miadi';
    const timeframe = (searchParams.get('timeframe') || 'month') as 'week' | 'month' | 'quarter' | 'all';

    // Get chart data
    const chartData = await structuralTensionTracker.getChartData(
      repository,
      timeframe
    );

    // Get collective progress
    const collectiveProgress = await structuralTensionTracker.getCollectiveProgress(
      repository
    );

    // Calculate current completion percentage
    const currentPercentage = chartData.completionPercentages.length > 0
      ? chartData.completionPercentages[chartData.completionPercentages.length - 1]
      : 0;

    // Build response
    const response: TensionChartData = {
      repository,
      timeframe,
      structuralTension: {
        currentState: {
          completionPercentage: currentPercentage,
          description: 'Ceremony Spiral API implementation in progress',
          gaps: [
            'Additional ceremony endpoints needed',
            'Frontend components pending',
            'GitHub webhook integration pending',
          ],
        },
        desiredState: {
          vision: 'Complete Ceremony Spiral platform honoring Indigenous relational accountability',
          milestones: [
            'All ceremony API endpoints functional',
            'React dashboard with visualizations',
            'GitHub webhook processing',
            'Community consensus workflows active',
          ],
        },
        tensionGap: 100 - currentPercentage,
        progressChart: {
          dates: chartData.dates,
          completionPercentages: chartData.completionPercentages,
          ceremonies: chartData.ceremonies,
        },
        collectiveContributions: collectiveProgress,
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error getting tension chart:', error);
    return NextResponse.json(
      { error: 'Failed to get tension chart' },
      { status: 500 }
    );
  }
}
