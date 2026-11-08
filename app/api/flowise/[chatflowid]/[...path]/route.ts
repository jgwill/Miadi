import { requireApiAccess } from "@/lib/api-access"
import { flowiseDisabled } from "@/lib/flowise-flag"
import { NextRequest, NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import type { ChatbotConfig } from '@/types/flowise-chatbot';

const REDIS_KEY_PREFIX = 'chatbot:registry';

/**
 * Catch-all proxy for Flowise API calls
 * Forwards requests from /api/flowise/[chatflowid]/[...path] to Flowise server
 */
async function handleRequest(
  request: NextRequest,
  { params }: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  // Writer-tier, on the single chokepoint all five verbs pass through. This proxy
  // forwards to a host supplied via /api/chatbot/register, so an internet caller
  // could make the server issue a LOOPBACK request — which the gate admits without
  // a token. An ungated proxy here collapses every other gate in the app. Found by
  // security review 2026-07-29.
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  const off = flowiseDisabled();
  if (off) return off;

  const { chatflowid, path } = await params;
  const pathStr = path.join('/');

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

    // Build Flowise URL
    const flowiseUrl = `${chatbot.apiHost}/${pathStr}`;
    const url = new URL(flowiseUrl);

    // Copy query params
    request.nextUrl.searchParams.forEach((value, key) => {
      url.searchParams.set(key, value);
    });

    // Forward request to Flowise
    const fetchOptions: RequestInit = {
      method: request.method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    // Add body for POST/PUT/PATCH
    if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
      fetchOptions.body = await request.text();
    }

    const response = await fetch(url.toString(), fetchOptions);

    // Handle streaming responses
    const contentType = response.headers.get('content-type');
    if (
      contentType?.includes('text/event-stream') ||
      contentType?.includes('application/x-ndjson') ||
      contentType?.includes('text/plain')
    ) {
      return new Response(response.body, {
        status: response.status,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    // Handle JSON responses
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: {
        'Content-Type': contentType || 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('Flowise proxy error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Proxy failed' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ chatflowid: string; path: string[] }> }
) {
  return handleRequest(request, context);
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
