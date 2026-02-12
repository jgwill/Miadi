/**
 * POST /api/ceremony/commit/finalize
 * 
 * Finalize commit after community consensus
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export async function POST(request: NextRequest) {
  try {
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
