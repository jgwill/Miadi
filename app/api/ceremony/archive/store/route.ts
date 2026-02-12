/**
 * POST /api/ceremony/archive/store
 * 
 * Store ceremony artifacts with seven-generation preservation
 */

import { NextRequest, NextResponse } from 'next/server';
import type {
  CeremonialArchiveRequest,
  CeremonialArchiveResponse,
  CeremonyData,
} from '@/types/ceremony';
import { ceremonialSpiral } from '@/lib/ceremonial-spiral';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as CeremonialArchiveRequest;

    // Validate required fields
    if (!body.ceremonyType || !body.ceremonyId || !body.artifacts) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create ceremony data for archival
    const ceremony: CeremonyData = {
      id: body.ceremonyId,
      type: body.ceremonyType as any,
      phase: body.artifacts.ceremonialPhases[body.artifacts.ceremonialPhases.length - 1],
      participants: body.artifacts.participants.map(name => ({
        name,
        role: 'Participant',
        perspective: 'both',
      })),
      relationshipImpacts: body.artifacts.relationshipImpacts,
      spiralKey: '', // Will be generated
      timestamp: new Date(),
    };

    // Store in spiral memory
    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);

    // Build response
    const response: CeremonialArchiveResponse = {
      spiralKey,
      archived: true,
      preservation: {
        period: body.preservationPeriod,
        sevenGenerationCommitment: true,
        accessibleTo: 'community',
        relationalLinks: await getRelationalLinks(spiralKey),
      },
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error storing ceremonial archive:', error);
    return NextResponse.json(
      { error: 'Failed to store ceremonial archive' },
      { status: 500 }
    );
  }
}

async function getRelationalLinks(spiralKey: string): Promise<string[]> {
  try {
    const connections = await ceremonialSpiral.getRelationalConnections(spiralKey);
    return connections.map(c => c.to);
  } catch (error) {
    console.error('Error getting relational links:', error);
    return [];
  }
}
