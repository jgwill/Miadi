/**
 * POST /api/ceremony/issue/create
 * 
 * Create ceremonial issue synchronized with ceremonial timing
 */

import { NextRequest, NextResponse } from 'next/server';
import type {
  IssueCreationRequest,
  IssueCreationResponse,
  CeremonyData,
} from '@/types/ceremony';
import { ceremonialSpiral } from '@/lib/ceremonial-spiral';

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

export async function POST(request: NextRequest) {
  try {
    // Validate authentication - creating ceremonies requires writer access
    if (!validateToken(request, true)) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Invalid or missing writer authentication token',
        },
        { status: 401 }
      );
    }

    const body = await request.json() as IssueCreationRequest;

    // Validate required fields
    if (!body.repository || !body.ceremonialContext || !body.issueContent) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create ceremony data
    const ceremonyId = `issue-${Date.now()}`;
    const ceremony: CeremonyData = {
      id: ceremonyId,
      type: 'issue',
      phase: body.ceremonialContext.phase,
      participants: body.ceremonialContext.communityParticipants.map(name => ({
        name,
        role: 'Participant',
        perspective: 'both',
      })),
      relationshipImpacts: [body.structuralTension.gapAnalysis],
      structuralTension: {
        currentState: body.structuralTension.currentState,
        desiredState: body.structuralTension.desiredState,
        gapPercentage: 100, // Initial gap is 100%
        nextSteps: ['Community review', 'Consensus building'],
      },
      spiralKey: '', // Will be generated
      timestamp: new Date(),
    };

    // Store in spiral memory
    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);

    // Determine next phase
    const phaseSequence: Record<string, string> = {
      miigwechiwendam: 'nindokendaan',
      nindokendaan: 'ningwaab',
      ningwaab: 'nindoodam',
      nindoodam: 'migwech',
      migwech: 'miigwechiwendam',
    };

    const response: IssueCreationResponse = {
      issueId: ceremonyId,
      ceremonialId: spiralKey,
      spiralKey,
      githubUrl: `https://github.com/${body.repository}/issues/new`, // Placeholder
      nextCeremonialPhase: phaseSequence[body.ceremonialContext.phase] as any,
      communityConsensusRequired: true,
      relationshipTracking: {
        participants: body.ceremonialContext.communityParticipants,
        impacts: [body.structuralTension.gapAnalysis],
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error creating ceremonial issue:', error);
    return NextResponse.json(
      { error: 'Failed to create ceremonial issue' },
      { status: 500 }
    );
  }
}
