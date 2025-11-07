/**
 * POST /api/ceremony/webhook/github
 * 
 * Receive GitHub webhooks and process through ceremonial lens
 */

import { NextRequest, NextResponse } from 'next/server';
import { processGitHubEvent } from '@/lib/github-ceremony-processor';

export async function POST(request: NextRequest) {
  try {
    // Get GitHub event type from header
    const eventType = request.headers.get('x-github-event');
    if (!eventType) {
      return NextResponse.json(
        { error: 'Missing GitHub event type' },
        { status: 400 }
      );
    }

    // Parse payload
    const payload = await request.json();

    // Extract repository information
    const repository = payload.repository?.full_name || 'unknown/repository';

    // Process event through ceremonial processor
    const result = await processGitHubEvent(
      {
        type: eventType,
        payload,
      },
      repository
    );

    if (result === null) {
      return NextResponse.json({
        message: 'Event not processed ceremonially',
        eventType,
      });
    }

    // Return ceremony data
    return NextResponse.json({
      message: 'Event processed ceremonially',
      eventType,
      ceremony: Array.isArray(result) ? result : [result],
    });
  } catch (error) {
    console.error('Error processing GitHub webhook:', error);
    return NextResponse.json(
      { error: 'Failed to process GitHub webhook' },
      { status: 500 }
    );
  }
}

// Handle ping events
export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Ceremony Spiral GitHub webhook endpoint',
    status: 'active',
  });
}
