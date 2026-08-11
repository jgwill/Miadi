import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * STC Mentions Storage Endpoint
 * Internal endpoint for webhook handlers to store STC bot mentions
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import type { STCBotName } from '@/lib/stc-bot-detector';
import { isWriterToken } from "@/lib/api-tokens"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export interface STCMention {
  id: string;
  bot: STCBotName;
  timestamp: string;
  // 'commit' is a real surface, not a stray value: a matter can arrive on a
  // commit message exactly as it arrives on an issue. Without it here the store
  // would accept an off-contract string in silence.
  context: 'issue' | 'comment' | 'pr' | 'assignment' | 'review' | 'member' | 'commit';
  
  // GitHub event data
  event_type: string;
  event_id: string;
  repository: string;
  
  // Specific details
  issue_number?: number;
  issue_title?: string;
  pr_number?: number;
  comment_body?: string;
  assignee?: string;
  author?: string;
  
  // Linked data
  webhook_key: string;
  beat_key?: string;
  
  // Three-universe interpretation
  interpretations: {
    engineer: string;
    ceremony: string;
    story_engine: string;
  };
  
  // Processing status
  processed: boolean;
  actions_taken: string[];
}

/**
 * Retention for the mention log. Three months by default — long enough for a
 * session to become a chronicle episode, short enough that an anonymous or
 * runaway writer cannot grow the two list keys without bound.
 */
const MENTION_TTL_SECONDS = Number.parseInt(process.env.STC_MENTION_TTL || '7776000', 10);

/**
 * Writer gate. Follows the house pattern used by the other webhook-ish routes
 * (`app/api/workflow/webhook`, `app/api/notion/webhook`, `app/api/pde/webhook`):
 * enforced in production, open outside it so local development keeps working.
 * Accepts the same tokens as `lib/auth-utils.ts`.
 *
 * The only live caller is `.github-hooks/stc`, whose curl runs backgrounded with
 * output discarded — so a 401 here would be invisible. It must send the header;
 * `MIADI_API_TOKEN_WRITER` is already in the environment the hook inherits.
 *
 * Ref: jgwill/Miadi#556
 */
function isAuthorizedWriter(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
  return Boolean(
    token && (isWriterToken(token)),
  );
}

export async function POST(request: NextRequest) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  try {
    if (!isAuthorizedWriter(request)) {
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json(
          { error: 'Unauthorized', message: 'Writer token required to store a mention' },
          { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
        );
      }
      // Outside production, serve the request but make the gap audible rather
      // than silent — this is the line that tells us a caller needs the header.
      console.warn('[stc/store-mention] unauthenticated write accepted (NODE_ENV != production)');
    }

    const mention: STCMention = await request.json();

    // Validate required fields
    if (!mention.id || !mention.bot || !mention.timestamp) {
      return NextResponse.json(
        { error: 'Missing required fields: id, bot, timestamp' },
        { status: 400 }
      );
    }

    // Generate keys
    const date = new Date(mention.timestamp).toISOString().split('T')[0];
    const mentionKey = `stc:mention:${mention.id}`;
    const dailyListKey = `stc:mentions:${date}`;
    const botIndexKey = `stc:mentions:bot:${mention.bot}`;
    const statsKey = `stc:stats:${mention.bot}:${date}`;
    
    // Store mention as hash
    await redis.hset(mentionKey, {
      ...mention,
      interpretations: JSON.stringify(mention.interpretations),
      actions_taken: JSON.stringify(mention.actions_taken || []),
    });
    
    // Add to daily list (store full mention JSON)
    await redis.lpush(dailyListKey, JSON.stringify(mention));

    // Add to bot-specific index
    await redis.lpush(botIndexKey, mention.id);

    // Bound the two append-only lists. Without this they grow forever; the
    // daily list is naturally finite but the bot index is not.
    await redis.expire(dailyListKey, MENTION_TTL_SECONDS);
    await redis.expire(botIndexKey, MENTION_TTL_SECONDS);

    // Update latest pointer
    await redis.set('stc:mentions:latest', mention.id);
    
    // Update stats
    await redis.hincrby(statsKey, 'total_mentions', 1);
    await redis.hincrby(statsKey, mention.context, 1);
    
    return NextResponse.json({
      success: true,
      mention_id: mention.id,
      stored_in: {
        mention_key: mentionKey,
        daily_list: dailyListKey,
        bot_index: botIndexKey,
      },
    });
  } catch (error) {
    console.error('Error storing STC mention:', error);
    return NextResponse.json(
      { error: 'Failed to store mention' },
      { status: 500 }
    );
  }
}
