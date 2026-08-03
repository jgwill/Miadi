/**
 * POST /api/ceremony/pr/[prNumber]/merge
 * 
 * Ceremonial merge after community consensus
 */

import { NextRequest, NextResponse } from 'next/server';
import { ceremonialSpiral, consensusBuilder } from '@/lib/ceremonial-spiral';
import type { CeremonyData } from '@/types/ceremony';
import { isReaderToken, isWriterToken } from "@/lib/api-tokens"

// Validate token function
function validateToken(request: Request, requireWriter = false): boolean {
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  
  const token = authHeader.substring(7);
  
  if (requireWriter) {
    return isWriterToken(token);
  } else {
    return (
      isReaderToken(token)
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { prNumber: string } }
) {
  try {
    // Validate authentication - merging PRs requires writer access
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
    const body = await request.json();

    // Validate required fields
    if (!body.ceremonialClosure) {
      return NextResponse.json(
        { error: 'Missing ceremonial closure' },
        { status: 400 }
      );
    }

    const ceremonyId = `pr-${prNumber}`;

    // Check consensus status
    const consensusStatus = await consensusBuilder.getConsensusStatus(ceremonyId);
    
    if (!consensusStatus?.reached) {
      return NextResponse.json(
        { error: 'Community consensus not reached' },
        { status: 400 }
      );
    }

    // Create merge ceremony
    const mergeCeremony: CeremonyData = {
      id: `merge-${prNumber}`,
      type: 'merge',
      phase: 'migwech', // Closing phase
      participants: [
        ...body.ceremonialClosure.acknowledgments.codeContributors.map((name: string) => ({
          name,
          role: 'Code Contributor',
          perspective: 'both' as const,
        })),
        ...body.ceremonialClosure.acknowledgments.culturalGuidance.map((name: string) => ({
          name,
          role: 'Cultural Guide',
          perspective: 'indigenous' as const,
        })),
        ...body.ceremonialClosure.acknowledgments.reviewers.map((name: string) => ({
          name,
          role: 'Reviewer',
          perspective: 'both' as const,
        })),
      ],
      relationshipImpacts: [body.ceremonialClosure.relationshipImpacts],
      spiralKey: '', // Will be generated
      timestamp: new Date(),
    };

    // Store merge ceremony
    const spiralKey = await ceremonialSpiral.storeCeremony(mergeCeremony);

    // Generate merge commit hash (mock)
    const mergeCommitHash = `merge-${Math.random().toString(36).substring(2, 15)}`;

    // Build response
    const response = {
      merged: true,
      mergeCommitHash,
      spiralKey,
      ceremonialArchive: {
        allContributorsAcknowledged: true,
        relationshipImpactsDocumented: true,
        communityConsensusRecorded: true,
        sevenGenerationPreservation: true,
      },
      nextCeremony: 'Reflection and Integration',
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error merging ceremonial PR:', error);
    return NextResponse.json(
      { error: 'Failed to merge ceremonial PR' },
      { status: 500 }
    );
  }
}
