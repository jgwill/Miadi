/**
 * POST /api/ceremony/pr/[prNumber]/consensus-update
 * 
 * Update consensus status as community reviews and dialogues
 */

import { NextRequest, NextResponse } from 'next/server';
import type { ConsensusUpdateRequest, ConsensusUpdateResponse } from '@/types/ceremony';
import { consensusBuilder } from '@/lib/ceremonial-spiral';

// Validate token function
function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  
  const token = authHeader.substring(7);
  
  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN;
  } else {
    return (
      token === process.env.ITERAX_TOKEN ||
      token === process.env.ITERAX_TOKEN_WRITER ||
      token === process.env.THREEWAY_TOKEN
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { prNumber: string } }
) {
  try {
    // Validate authentication - updating consensus requires writer access
    if (!validateToken(request, true)) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Invalid or missing writer authentication token',
        },
        { status: 401 }
      );
    }

    const { prNumber } = params;
    const body = await request.json() as ConsensusUpdateRequest;

    // Validate required fields
    if (!body.participant || !body.perspective || !body.consensusStatus) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const ceremonyId = `pr-${prNumber}`;

    // Update consensus
    const updatedStatus = await consensusBuilder.updateConsensus(
      ceremonyId,
      body.participant,
      body.perspective,
      body.consensusStatus.viewpoint.agreement,
      body.consensusStatus.viewpoint.concerns?.join(', ')
    );

    // Calculate participation rate
    const participationRate = `${Math.round((updatedStatus.viewpoints.length / updatedStatus.participantCount) * 100)}%`;

    // Collect perspectives
    const indigenousViews = updatedStatus.viewpoints
      .filter(v => v.perspective === 'indigenous')
      .map(v => v.agreement);
    
    const westernViews = updatedStatus.viewpoints
      .filter(v => v.perspective === 'western')
      .map(v => v.agreement);

    // Determine next phase
    let nextPhase = updatedStatus.phase;
    if (updatedStatus.phase === 'Review' && updatedStatus.viewpoints.length >= 2) {
      nextPhase = 'Dialogue';
    } else if (updatedStatus.phase === 'Dialogue' && updatedStatus.viewpoints.length >= 3) {
      nextPhase = 'Synthesis';
    } else if (updatedStatus.phase === 'Synthesis' && updatedStatus.reached) {
      nextPhase = 'Agreement';
    }

    const response: ConsensusUpdateResponse = {
      consensusProgress: {
        phase: nextPhase,
        participationRate,
        perspectives: {
          indigenous: indigenousViews,
          western: westernViews,
        },
        nextPhase: updatedStatus.reached ? 'Ready to Merge' : nextPhase,
        readyToMerge: updatedStatus.reached,
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error updating consensus:', error);
    return NextResponse.json(
      { error: 'Failed to update consensus' },
      { status: 500 }
    );
  }
}
