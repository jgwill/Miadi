import { requireApiAccess } from "@/lib/api-access"
import { flowiseDisabled } from "@/lib/flowise-flag"
import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import type {
  ChatbotConfig,
  ChatbotRegistrationRequest,
  ChatbotRegistrationResponse,
} from '@/types/flowise-chatbot';

const REDIS_KEY_PREFIX = 'chatbot:registry';
const REDIS_INDEX_KEY = `${REDIS_KEY_PREFIX}:index`;
const DEFAULT_API_HOST = process.env.FLOWISE_API_HOST || 'http://localhost:3222';

/**
 * POST /api/chatbot/register
 * Register a new Flowise chatbot for embedding
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<ChatbotRegistrationResponse>> {
  // Writer-tier. This route sets the apiHost that /api/flowise forwards to, so it
  // is the first leg of an SSRF that would let an internet caller originate a
  // loopback request the gate admits. Found by security review 2026-07-29.
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied as never;
  const off = flowiseDisabled();
  if (off) return off as never;
  try {
    const body: ChatbotRegistrationRequest = await request.json();

    // Validate required fields
    if (!body.chatflowid) {
      return NextResponse.json(
        { success: false, error: 'chatflowid is required' },
        { status: 400 }
      );
    }

    if (!body.namespace) {
      return NextResponse.json(
        { success: false, error: 'namespace is required' },
        { status: 400 }
      );
    }

    // Build chatbot config
    const now = new Date().toISOString();
    const chatbot: ChatbotConfig = {
      chatflowid: body.chatflowid,
      namespace: body.namespace,
      apiHost: body.apiHost || DEFAULT_API_HOST,
      type: body.type || 'agentflow',
      theme: body.theme,
      chatflowConfig: body.chatflowConfig,
      observersConfig: body.observersConfig,
      createdAt: now,
      updatedAt: now,
    };

    // Store in Redis
    const key = `${REDIS_KEY_PREFIX}:${body.chatflowid}`;
    await kv.set(key, chatbot);

    // Add to index (set for uniqueness)
    await kv.sadd(REDIS_INDEX_KEY, body.chatflowid);

    return NextResponse.json({
      success: true,
      chatbot,
    });
  } catch (error) {
    console.error('Chatbot registration error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Registration failed',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/chatbot/register?chatflowid=<id>
 * Get a registered chatbot by ID
 */
export async function GET(
  request: NextRequest
): Promise<NextResponse<ChatbotRegistrationResponse>> {
  // Writer-tier. This route sets the apiHost that /api/flowise forwards to, so it
  // is the first leg of an SSRF that would let an internet caller originate a
  // loopback request the gate admits. Found by security review 2026-07-29.
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied as never;
  const off = flowiseDisabled();
  if (off) return off as never;
  try {
    const chatflowid = request.nextUrl.searchParams.get('chatflowid');

    if (!chatflowid) {
      return NextResponse.json(
        { success: false, error: 'chatflowid query parameter is required' },
        { status: 400 }
      );
    }

    const key = `${REDIS_KEY_PREFIX}:${chatflowid}`;
    const chatbot = await kv.get<ChatbotConfig>(key);

    if (!chatbot) {
      return NextResponse.json(
        { success: false, error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      chatbot,
    });
  } catch (error) {
    console.error('Chatbot retrieval error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Retrieval failed',
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/chatbot/register
 * Update an existing chatbot registration
 */
export async function PUT(
  request: NextRequest
): Promise<NextResponse<ChatbotRegistrationResponse>> {
  // Writer-tier. This route sets the apiHost that /api/flowise forwards to, so it
  // is the first leg of an SSRF that would let an internet caller originate a
  // loopback request the gate admits. Found by security review 2026-07-29.
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied as never;
  const off = flowiseDisabled();
  if (off) return off as never;
  try {
    const body: ChatbotRegistrationRequest = await request.json();

    if (!body.chatflowid) {
      return NextResponse.json(
        { success: false, error: 'chatflowid is required' },
        { status: 400 }
      );
    }

    const key = `${REDIS_KEY_PREFIX}:${body.chatflowid}`;
    const existing = await kv.get<ChatbotConfig>(key);

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Chatbot not found' },
        { status: 404 }
      );
    }

    // Merge updates
    const chatbot: ChatbotConfig = {
      ...existing,
      namespace: body.namespace || existing.namespace,
      apiHost: body.apiHost || existing.apiHost,
      type: body.type || existing.type,
      theme: body.theme || existing.theme,
      chatflowConfig: body.chatflowConfig || existing.chatflowConfig,
      observersConfig: body.observersConfig || existing.observersConfig,
      updatedAt: new Date().toISOString(),
    };

    await kv.set(key, chatbot);

    return NextResponse.json({
      success: true,
      chatbot,
    });
  } catch (error) {
    console.error('Chatbot update error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Update failed',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/chatbot/register?chatflowid=<id>
 * Remove a chatbot registration
 */
export async function DELETE(
  request: NextRequest
): Promise<NextResponse<{ success: boolean; error?: string }>> {
  // Writer-tier. This route sets the apiHost that /api/flowise forwards to, so it
  // is the first leg of an SSRF that would let an internet caller originate a
  // loopback request the gate admits. Found by security review 2026-07-29.
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied as never;
  const off = flowiseDisabled();
  if (off) return off as never;
  try {
    const chatflowid = request.nextUrl.searchParams.get('chatflowid');

    if (!chatflowid) {
      return NextResponse.json(
        { success: false, error: 'chatflowid query parameter is required' },
        { status: 400 }
      );
    }

    const key = `${REDIS_KEY_PREFIX}:${chatflowid}`;
    await kv.del(key);
    await kv.srem(REDIS_INDEX_KEY, chatflowid);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatbot deletion error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Deletion failed',
      },
      { status: 500 }
    );
  }
}
