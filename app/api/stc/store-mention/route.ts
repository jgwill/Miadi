/**
 * STC Mentions Storage Endpoint
 * Internal endpoint for webhook handlers to store STC bot mentions
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import type { STCBotName } from '@/lib/stc-bot-detector';

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export interface STCMention {
  id: string;
  bot: STCBotName;
  timestamp: string;
  context: 'issue' | 'comment' | 'pr' | 'assignment' | 'review' | 'member';
  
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

export async function POST(request: NextRequest) {
  try {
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
