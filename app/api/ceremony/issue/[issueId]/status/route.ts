/**
 * GET /api/ceremony/issue/[issueId]/status
 * 
 * Get ceremonial status including community consensus
 */

import { NextRequest, NextResponse } from 'next/server';
import { ceremonialSpiral, consensusBuilder } from '@/lib/ceremonial-spiral';

export async function GET(
  request: NextRequest,
  { params }: { params: { issueId: string } }
) {
  try {
    const { issueId } = params;

    // Retrieve ceremony data
    const ceremonies = await ceremonialSpiral.retrieveCeremonyHistory(
      `issue.${issueId}`
    );

    if (ceremonies.length === 0) {
      return NextResponse.json(
        { error: 'Ceremony not found' },
        { status: 404 }
      );
    }

    const ceremony = ceremonies[0];

    // Get consensus status
    const consensusStatus = await consensusBuilder.getConsensusStatus(issueId);

    // Build response
    const response = {
      issueId,
      ceremonialPhase: ceremony.phase,
      communityConsensus: consensusStatus || {
        reached: false,
        participantCount: ceremony.participants.length,
        viewpoints: [],
      },
      structuralTension: ceremony.structuralTension || {
        progressPercentage: 0,
        currentGap: 'Initial assessment',
        nextSteps: ['Begin community dialogue'],
      },
      relationshipImpacts: {
        directlyAffected: ceremony.relationshipImpacts,
        indirectlyAffected: [],
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error getting ceremonial status:', error);
    return NextResponse.json(
      { error: 'Failed to get ceremonial status' },
      { status: 500 }
    );
  }
}
