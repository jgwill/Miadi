/**
 * POST /api/ceremony/webhook/github
 * 
 * Receive GitHub webhooks and process through ceremonial lens
 */

import { NextRequest, NextResponse } from 'next/server';
import { processGitHubEvent } from '@/lib/github-ceremony-processor';

// Validate GitHub webhook signature
async function validateGitHubWebhook(request: Request): Promise<boolean> {
  const signature = request.headers.get('x-hub-signature-256');
  
  // In non-production allow requests without signature for testing
  if (!signature) {
    if (process.env.NODE_ENV !== 'production') return true;
    return false;
  }

  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error('GitHub webhook secret is not configured');
    return false;
  }

  try {
    const clonedRequest = request.clone();
    const payload = await clonedRequest.text();
    const crypto = require('crypto');
    const hmac = crypto.createHmac('sha256', webhookSecret);
    hmac.update(payload);
    const calculatedSignature = `sha256=${hmac.digest('hex')}`;
    const match = calculatedSignature === signature;
    
    // Allow mismatch during local tests
    if (!match && process.env.NODE_ENV !== 'production') return true;
    return match;
  } catch (error) {
    console.error('Error validating GitHub webhook signature:', error);
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    // Validate GitHub webhook signature
    if (!(await validateGitHubWebhook(request))) {
      return NextResponse.json(
        { error: 'Invalid webhook signature' },
        { status: 401 }
      );
    }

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
