import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import type { ChatbotConfig, ChatbotListResponse } from '@/types/flowise-chatbot';

const REDIS_KEY_PREFIX = 'chatbot:registry';
const REDIS_INDEX_KEY = `${REDIS_KEY_PREFIX}:index`;

/**
 * GET /api/chatbot/list
 * List all registered Flowise chatbots
 */
export async function GET(request: Request): Promise<NextResponse<ChatbotListResponse>> {
  const denied = await requireApiAccess(request);
  if (denied) return denied as NextResponse<ChatbotListResponse>;
  try {
    // Get all chatflow IDs from index
    const chatflowIds = await kv.smembers(REDIS_INDEX_KEY);

    if (!chatflowIds || chatflowIds.length === 0) {
      return NextResponse.json({
        success: true,
        chatbots: [],
      });
    }

    // Fetch all chatbot configs
    const chatbots: ChatbotConfig[] = [];
    for (const id of chatflowIds) {
      const key = `${REDIS_KEY_PREFIX}:${id}`;
      const chatbot = await kv.get<ChatbotConfig>(key);
      if (chatbot) {
        chatbots.push(chatbot);
      }
    }

    // Sort by namespace
    chatbots.sort((a, b) => a.namespace.localeCompare(b.namespace));

    return NextResponse.json({
      success: true,
      chatbots,
    });
  } catch (error) {
    console.error('Chatbot list error:', error);
    return NextResponse.json(
      {
        success: false,
        chatbots: [],
        error: error instanceof Error ? error.message : 'Failed to list chatbots',
      },
      { status: 500 }
    );
  }
}
