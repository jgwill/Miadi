/**
 * POST /api/ceremony/webhook/github
 *
 * Receive GitHub webhooks and witness them ceremonially.
 *
 * Issue / pull-request / merge / push events are processed by
 * `@medicine-wheel/github-ceremony` `processGitHubEvent` and persisted through
 * `@medicine-wheel/storage-provider` into the one shared `.mw/store`
 * (`ceremony-events.jsonl`). `pull_request_review` events, and the consensus
 * workflow attached to consensus-labelled PRs, stay Redis-local via
 * `lib/ceremonial-spiral.ts` (per jgwill/medicine-wheel#105). Signature auth is
 * unchanged.
 */

import { NextRequest, NextResponse } from 'next/server';
import { processGitHubEvent } from '@medicine-wheel/github-ceremony';
import { getMwStore } from '@/lib/mw-store';
import { consensusBuilder } from '@/lib/ceremonial-spiral';

// Consensus persistence (Redis) + jsonl store are both Node-only; Node runtime.
export const runtime = 'nodejs';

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

/**
 * PR review submitted → update the Redis-local consensus for the ceremony.
 * Consensus building is Miadi-unique and stays local (jgwill/medicine-wheel#105);
 * it produces no new ceremony-event record.
 */
async function processPRReviewSubmitted(payload: any): Promise<void> {
  const pr = payload.pull_request;
  const review = payload.review;
  const ceremonyId = `pr-${pr.number}`;

  let agreement: 'supporting' | 'partial' | 'concerns' | 'opposing' = 'partial';
  if (review.state === 'approved') {
    agreement = 'supporting';
  } else if (review.state === 'changes_requested') {
    agreement = 'concerns';
  } else if (review.state === 'commented') {
    agreement = 'partial';
  }

  try {
    await consensusBuilder.updateConsensus(
      ceremonyId,
      review.user.login,
      'both' as any, // Default perspective, refined by the consensus workflow.
      agreement,
      review.body
    );
  } catch (error) {
    // Sanitize ceremonyId for logging to prevent format string injection.
    const sanitizedId = String(ceremonyId).replace(/[^\w-]/g, '');
    console.warn('Could not update consensus for ceremony:', sanitizedId, error);
  }
}

/**
 * On a consensus-labelled PR opening, seed the Redis-local consensus workflow.
 * Kept local alongside the ceremony-event persistence above.
 */
async function maybeInitializeConsensus(payload: any, ceremonyId: string): Promise<void> {
  const labels: string[] = (payload.pull_request?.labels || []).map((l: any) => l.name);
  if (!labels.some((name) => name.includes('consensus'))) return;

  const author = payload.pull_request?.user?.login;
  const participants = author
    ? [{ name: author, role: 'Creator', perspective: 'both' as const }]
    : [];

  try {
    await consensusBuilder.initializeConsensus(ceremonyId, participants, 2);
  } catch (error) {
    console.warn('Could not initialize consensus for ceremony:', ceremonyId, error);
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

    // PR review → Redis-local consensus, no new ceremony record.
    if (eventType === 'pull_request_review' && payload.action === 'submitted') {
      await processPRReviewSubmitted(payload);
      return NextResponse.json({
        message: 'Consensus updated',
        eventType,
      });
    }

    // Issue / PR / merge / push → witnessed ceremonially and persisted to the
    // shared store.
    const store = await getMwStore();
    const result = await processGitHubEvent(
      { type: eventType, payload },
      repository,
      store
    );

    if (result === null) {
      return NextResponse.json({
        message: 'Event not processed ceremonially',
        eventType,
      });
    }

    // On a consensus-labelled PR opening, also seed the local consensus workflow.
    if (
      eventType === 'pull_request' &&
      payload.action === 'opened' &&
      !Array.isArray(result)
    ) {
      await maybeInitializeConsensus(payload, result.id);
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
export async function GET() {
  return NextResponse.json({
    message: 'Ceremony Spiral GitHub webhook endpoint',
    status: 'active',
  });
}
