/**
 * POST /api/ceremony/commit/finalize
 * 
 * Finalize commit after community consensus
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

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
    // Validate authentication - finalizing commits requires writer access
    if (!validateToken(request, true)) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Invalid or missing writer authentication token',
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Validate required fields
    if (!body.commitCeremonyId || !body.consensusReached || !body.finalAcknowledgment) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate commit hash using timestamp and random component
    // Format: 7-character hex string similar to Git short hashes
    // Note: In production, this should come from actual Git operations
    const commitHash = Date.now().toString(16).substring(4) + 
                      Math.random().toString(16).substring(2, 5);

    // Store finalized ceremony
    const spiralKey = `Ceremony.Commit.${commitHash}.${Date.now()}`;
    
    await redis.set(spiralKey, {
      commitCeremonyId: body.commitCeremonyId,
      commitHash,
      consensusReached: body.consensusReached,
      finalAcknowledgment: body.finalAcknowledgment,
      phase: body.finalAcknowledgment.ceremonyCompleted,
      timestamp: new Date().toISOString(),
    });

    // Build response
    const response = {
      commitHash,
      githubUrl: `https://github.com/repository/commit/${commitHash}`,
      spiralKey,
      ceremonialArchive: {
        phase: body.finalAcknowledgment.ceremonyCompleted,
        contributors: ['All acknowledged contributors'],
        relationshipImpacts: 'Logged in spiral memory',
        communityConsensus: 'Documented',
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error finalizing commit ceremony:', error);
    return NextResponse.json(
      { error: 'Failed to finalize commit ceremony' },
      { status: 500 }
    );
  }
}
