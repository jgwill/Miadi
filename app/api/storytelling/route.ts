/**
 * Storytelling API Route
 * 
 * Provides endpoints for AI-assisted story generation with ceremonial alignment.
 * Integrates with Python storytelling package through subprocess bridge.
 * 
 * Endpoints:
 * - POST /api/storytelling - Generate full story with ceremonial flow
 * - POST /api/storytelling?action=outline - Generate story outline only
 * - POST /api/storytelling?action=begin - Begin ceremonial session
 * - POST /api/storytelling?action=close - Close ceremonial session
 * - GET /api/storytelling?context={topic} - Retrieve story context
 * 
 * @see lib/storytelling-service.ts
 * @ceremonialAlignment North Direction practices
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  generateFullStory,
  generateOutline,
  beginCeremonialSession,
  closeCeremonialSession,
  retrieveStoryContext,
  type StoryPrompt,
} from '@/lib/storytelling-service';
import { trace } from '@/lib/tracer';
import { requireApiAccess } from '@/lib/api-access';

// ============================================================================
// Type Definitions
// ============================================================================

interface StoryGenerationRequest {
  topic: string;
  intention?: string;
  context?: string;
  style?: 'narrative' | 'technical' | 'reflective' | 'ceremonial';
  length?: 'short' | 'medium' | 'long';
  participant?: string;
  agent?: string;
}

interface OutlineRequest {
  topic: string;
  intention?: string;
  context?: string;
  style?: 'narrative' | 'technical' | 'reflective' | 'ceremonial';
  participant?: string;
  agent?: string;
}

interface SessionRequest {
  intention: string;
  participant?: string;
  agent?: string;
  sessionId?: string;
  reflection?: string;
}

// ============================================================================
// POST Handler - Story Generation
// ============================================================================

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    trace('api.storytelling.req', { url: request.url });

    const url = new URL(request.url);
    const action = url.searchParams.get('action');

    const body = await request.json();

    // Route to appropriate handler based on action
    switch (action) {
      case 'outline':
        return await handleOutlineGeneration(body);
      case 'begin':
        return await handleBeginSession(body);
      case 'close':
        return await handleCloseSession(body);
      default:
        return await handleFullStoryGeneration(body);
    }
  } catch (error: any) {
    trace('api.storytelling.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Story generation failed',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

/**
 * Handles full story generation with all ceremonial phases
 */
async function handleFullStoryGeneration(
  body: StoryGenerationRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.topic) {
    return NextResponse.json(
      { error: 'Topic is required' },
      { status: 400 }
    );
  }

  const prompt: StoryPrompt = {
    topic: body.topic,
    intention: body.intention,
    context: body.context,
    style: body.style || 'narrative',
    length: body.length || 'medium',
  };

  trace('api.storytelling.generate', { prompt });

  try {
    const result = await generateFullStory(
      prompt,
      body.participant || 'user',
      body.agent || 'ava'
    );

    trace('api.storytelling.success', {
      sessionId: result.sessionId,
      wordCount: result.metadata.wordCount,
    });

    return NextResponse.json({
      success: true,
      story: result.story,
      metadata: result.metadata,
      sessionId: result.sessionId,
      relatedKeys: result.relatedKeys,
    });
  } catch (error: any) {
    trace('api.storytelling.generate.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles outline generation only (first phase)
 */
async function handleOutlineGeneration(
  body: OutlineRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.topic) {
    return NextResponse.json(
      { error: 'Topic is required' },
      { status: 400 }
    );
  }

  const prompt: StoryPrompt = {
    topic: body.topic,
    intention: body.intention,
    context: body.context,
    style: body.style || 'narrative',
  };

  trace('api.storytelling.outline', { prompt });

  try {
    const result = await generateOutline(
      prompt,
      body.participant || 'user',
      body.agent || 'ava'
    );

    trace('api.storytelling.outline.success', {
      sessionId: result.sessionId,
      wordCount: result.metadata.wordCount,
    });

    return NextResponse.json({
      success: true,
      outline: result.story,
      metadata: result.metadata,
      sessionId: result.sessionId,
      relatedKeys: result.relatedKeys,
    });
  } catch (error: any) {
    trace('api.storytelling.outline.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles beginning a ceremonial session
 */
async function handleBeginSession(
  body: SessionRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.intention) {
    return NextResponse.json(
      { error: 'Intention is required' },
      { status: 400 }
    );
  }

  trace('api.storytelling.begin', { intention: body.intention });

  try {
    const { sessionId, session } = await beginCeremonialSession(
      body.intention,
      body.participant || 'user',
      body.agent || 'ava'
    );

    trace('api.storytelling.begin.success', { sessionId });

    return NextResponse.json({
      success: true,
      sessionId,
      session,
      message: 'Ceremonial session initiated',
    });
  } catch (error: any) {
    trace('api.storytelling.begin.error', { error: error.message });
    throw error;
  }
}

/**
 * Handles closing a ceremonial session
 */
async function handleCloseSession(
  body: SessionRequest
): Promise<NextResponse> {
  // Validate required fields
  if (!body.sessionId) {
    return NextResponse.json(
      { error: 'Session ID is required' },
      { status: 400 }
    );
  }

  if (!body.reflection) {
    return NextResponse.json(
      { error: 'Reflection is required' },
      { status: 400 }
    );
  }

  trace('api.storytelling.close', { sessionId: body.sessionId });

  try {
    await closeCeremonialSession(body.sessionId, body.reflection);

    trace('api.storytelling.close.success', { sessionId: body.sessionId });

    return NextResponse.json({
      success: true,
      message: 'Ceremonial session closed',
      sessionId: body.sessionId,
    });
  } catch (error: any) {
    trace('api.storytelling.close.error', { error: error.message });
    throw error;
  }
}

// ============================================================================
// GET Handler - Context Retrieval
// ============================================================================

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    trace('api.storytelling.get.req', { url: request.url });

    const url = new URL(request.url);
    const context = url.searchParams.get('context');
    const participant = url.searchParams.get('participant');

    if (!context) {
      return NextResponse.json(
        { error: 'Context parameter is required' },
        { status: 400 }
      );
    }

    trace('api.storytelling.context', { context, participant });

    const stories = await retrieveStoryContext(
      context,
      participant || undefined
    );

    trace('api.storytelling.context.success', { count: stories.length });

    return NextResponse.json({
      success: true,
      stories: stories.map((s) => ({
        key: s.key,
        content: s.story.content || s.story.value,
        metadata: s.story.metadata,
      })),
      count: stories.length,
    });
  } catch (error: any) {
    trace('api.storytelling.get.error', { error: error.message });
    return NextResponse.json(
      {
        error: 'Failed to retrieve story context',
        message: error.message,
      },
      { status: 500 }
    );
  }
}

// ============================================================================
// OPTIONS Handler - CORS Support
// ============================================================================

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
