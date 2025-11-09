/**
 * GET /api/ceremony/archive/retrieve
 * 
 * Retrieve ceremony history with relational context
 */

import { NextRequest, NextResponse } from 'next/server';
import { ceremonialSpiral } from '@/lib/ceremonial-spiral';
import type { CeremonialPhase } from '@/types/ceremony';

// Validate token function
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  
  const token = authHeader.substring(7);
  return (
    token === process.env.ITERAX_TOKEN ||
    token === process.env.ITERAX_TOKEN_WRITER ||
    token === process.env.THREEWAY_TOKEN
  );
}

export async function GET(request: NextRequest) {
  try {
    // Validate authentication
    if (!validateToken(request)) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'Invalid or missing authentication token',
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const spiralPattern = searchParams.get('spiralPattern') || '*';
    const phase = searchParams.get('phase') as CeremonialPhase | null;
    const participant = searchParams.get('participant');

    // Build query options
    const options: any = {};
    if (phase) options.phase = phase;
    if (participant) options.participant = participant;

    // Retrieve ceremonies
    const ceremonies = await ceremonialSpiral.retrieveCeremonyHistory(
      spiralPattern,
      options
    );

    // Get relational connections for each ceremony
    const ceremoniesWithConnections = await Promise.all(
      ceremonies.map(async (ceremony) => {
        const connections = await ceremonialSpiral.getRelationalConnections(
          ceremony.spiralKey
        );
        return {
          spiralKey: ceremony.spiralKey,
          type: ceremony.type,
          phase: ceremony.phase,
          participants: ceremony.participants.map(p => p.name),
          decisions: [], // TODO: Extract from ceremony data
          relationshipImpacts: ceremony.relationshipImpacts,
          timestamp: ceremony.timestamp,
          relationalConnections: connections,
        };
      })
    );

    // Build relational connections summary
    const relationalConnections = ceremoniesWithConnections
      .flatMap(c => c.relationalConnections)
      .filter((conn, index, self) => 
        index === self.findIndex(c => c.from === conn.from && c.to === conn.to)
      )
      .map(conn => ({
        from: conn.from.split('.').slice(0, -1).join('.'),
        to: conn.to,
        relationship: conn.relationshipType,
      }));

    return NextResponse.json({
      ceremonies: ceremoniesWithConnections,
      relationalConnections,
    });
  } catch (error) {
    console.error('Error retrieving ceremonial archive:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve ceremonial archive' },
      { status: 500 }
    );
  }
}
