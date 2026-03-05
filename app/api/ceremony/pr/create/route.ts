/**
 * POST /api/ceremony/pr/create
 * 
 * Create PR with embedded consensus-building workflow
 */

import { NextRequest, NextResponse } from 'next/server';
import type { PRCreationRequest, PRCreationResponse, CeremonyData } from '@/types/ceremony';
import { ceremonialSpiral, consensusBuilder } from '@/lib/ceremonial-spiral';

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
    // Validate authentication - creating PRs requires writer access
    if (!validateToken(request, true)) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Invalid or missing writer authentication token',
        },
        { status: 401 }
      );
    }

    const body = await request.json() as PRCreationRequest;

    // Validate required fields
    if (!body.repository || !body.ceremonialContext || !body.prContent) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate PR number using timestamp for uniqueness
    // Note: In production, this should come from actual GitHub API
    const prNumber = Date.now() % 100000; // Use timestamp modulo for more realistic numbers
    const ceremonyId = `pr-${prNumber}`;

    // Create ceremony data
    const ceremony: CeremonyData = {
      id: ceremonyId,
      type: 'pr',
      phase: 'nindoodam', // Creative expression phase
      participants: body.ceremonialContext.communityParticipants.map(name => ({
        name,
        role: 'Participant',
        perspective: 'both',
      })),
      relationshipImpacts: [body.ceremonialContext.intention],
      spiralKey: '', // Will be generated
      timestamp: new Date(),
    };

    // Store in spiral memory
    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);

    // Initialize consensus workflow
    await consensusBuilder.initializeConsensus(
      ceremonyId,
      ceremony.participants,
      body.ceremonialContext.consensusProcess.minimumParticipants
    );

    // Build response
    const response: PRCreationResponse = {
      prNumber,
      ceremonialId: spiralKey,
      spiralKey,
      githubUrl: `https://github.com/${body.repository}/pull/${prNumber}`,
      consensusWorkflow: {
        phase: 'Review',
        participantsInvited: body.ceremonialContext.communityParticipants,
        perspectivesNeeded: [
          ...(body.ceremonialContext.consensusProcess.indigenousPerspectiveRequired ? ['Indigenous'] : []),
          ...(body.ceremonialContext.consensusProcess.westernPerspectiveRequired ? ['Western'] : []),
        ],
        structuralTension: {
          current: 'PR created, awaiting review',
          desired: 'Community consensus reached',
          nextPhase: 'Dialogue',
        },
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error creating ceremonial PR:', error);
    return NextResponse.json(
      { error: 'Failed to create ceremonial PR' },
      { status: 500 }
    );
  }
}
