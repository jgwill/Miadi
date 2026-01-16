import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import type { ChatbotConfig } from '@/types/flowise-chatbot';

const REDIS_KEY_PREFIX = 'chatbot:registry';

/**
 * Proxy endpoint for Flowise API calls to avoid CORS issues
 * GET /api/chatbot/proxy/[chatflowid]?endpoint=<flowise-endpoint>
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { chatflowid: string } }
) {
  const chatflowid = params.chatflowid;
  const endpoint = request.nextUrl.searchParams.get('endpoint');

  if (!endpoint) {
    return NextResponse.json(
      { error: 'endpoint query parameter required' },
      { status: 400 }
    );
  }

  try {
    // Get chatbot config from Redis
    const key = `${REDIS_KEY_PREFIX}:${chatflowid}`;
    const chatbot = await kv.get<ChatbotConfig>(key);

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not registered' },
        { status: 404 }
      );
    }

    // Forward to Flowise
    const flowiseUrl = `${chatbot.apiHost}${endpoint}`;
    const response = await fetch(flowiseUrl);

    if (!response.ok) {
      return NextResponse.json(
        { error: `Flowise error: ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Proxy failed' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/chatbot/proxy/[chatflowid]?endpoint=<flowise-endpoint>
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { chatflowid: string } }
) {
  const chatflowid = params.chatflowid;
  const endpoint = request.nextUrl.searchParams.get('endpoint');

  if (!endpoint) {
    return NextResponse.json(
      { error: 'endpoint query parameter required' },
      { status: 400 }
    );
  }

  try {
    const key = `${REDIS_KEY_PREFIX}:${chatflowid}`;
    const chatbot = await kv.get<ChatbotConfig>(key);

    if (!chatbot) {
      return NextResponse.json(
        { error: 'Chatbot not registered' },
        { status: 404 }
      );
    }

    const body = await request.text();
    const flowiseUrl = `${chatbot.apiHost}${endpoint}`;

    const response = await fetch(flowiseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body,
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Flowise error: ${response.statusText}` },
        { status: response.status }
      );
    }

    // Handle streaming responses
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('text/event-stream') || contentType?.includes('application/x-ndjson')) {
      // Forward streaming response
      return new Response(response.body, {
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Proxy failed' },
      { status: 500 }
    );
  }
}
