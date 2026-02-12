/**
 * POST /api/ceremony/commit/prepare
 * 
 * Prepare commit with ceremonial acknowledgment
 */

import { NextRequest, NextResponse } from 'next/server';
import type {
  CommitCeremonyRequest,
  CommitCeremonyResponse,
  CeremonyData,
} from '@/types/ceremony';
import { ceremonialSpiral } from '@/lib/ceremonial-spiral';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as CommitCeremonyRequest;

    // Validate required fields
    if (!body.repository || !body.branch || !body.changes || !body.ceremonialAcknowledgment) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate commit ceremony ID
    const commitCeremonyId = `ceremony-commit-${Date.now()}`;

    // Create ceremony data
    const ceremony: CeremonyData = {
      id: commitCeremonyId,
      type: 'commit',
      phase: body.ceremonialAcknowledgment.ceremonialPhase,
      participants: body.ceremonialAcknowledgment.contributors.map(c => ({
        name: c.name,
        role: c.role,
        perspective: 'both',
      })),
      relationshipImpacts: [body.ceremonialAcknowledgment.relationshipImpacts],
      spiralKey: '', // Will be generated
      timestamp: new Date(),
    };

    // Store in spiral memory (as prepared, not finalized)
    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);

    // Build response
    const response: CommitCeremonyResponse = {
      commitCeremonyId,
      prepared: true,
      acknowledgments: {
        recorded: body.ceremonialAcknowledgment.contributors.map(c => c.name),
        relationshipImpactsLogged: true,
      },
      readyForPush: false,
      requiresCommunityConsensus: body.ceremonialAcknowledgment.communityReview,
      nextSteps: body.ceremonialAcknowledgment.communityReview
        ? ['Community review', 'Consensus building', 'Ceremonial merge']
        : ['Finalize commit', 'Ceremonial closing'],
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error preparing commit ceremony:', error);
    return NextResponse.json(
      { error: 'Failed to prepare commit ceremony' },
      { status: 500 }
    );
  }
}
