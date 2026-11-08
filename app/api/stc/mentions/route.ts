import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Mentions Retrieval Endpoint
 * Retrieves STC bot mentions with full data packages (mention + webhook + beat)
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import type { STCMention } from '../store-mention/route';
import type { STCBotName } from '@/lib/stc-bot-detector';

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

interface MentionsQuery {
  startDate?: string;
  endDate?: string;
  bot?: STCBotName;
  context?: string;
  repository?: string;
  limit?: number;
  offset?: number;
}

interface FullSTCMention extends STCMention {
  webhook_data?: any;
  beat_data?: any;
}

/**
 * Get full data package for a mention (mention + webhook + beat)
 */
async function getFullMentionData(mentionId: string): Promise<FullSTCMention | null> {
  try {
    // Get mention hash
    const mentionHash = await redis.hgetall(`stc:mention:${mentionId}`);
    if (!mentionHash || Object.keys(mentionHash).length === 0) {
      return null;
    }
    
    const mention: STCMention = {
      ...mentionHash,
      interpretations: JSON.parse(mentionHash.interpretations as string || '{}'),
      actions_taken: JSON.parse(mentionHash.actions_taken as string || '[]'),
      processed: mentionHash.processed === 'true' || mentionHash.processed === true,
      issue_number: mentionHash.issue_number ? parseInt(mentionHash.issue_number as string) : undefined,
      pr_number: mentionHash.pr_number ? parseInt(mentionHash.pr_number as string) : undefined,
    } as STCMention;
    
    const fullMention: FullSTCMention = { ...mention };
    
    // Get linked webhook data if available
    if (mention.webhook_key) {
      const webhookData = await redis.get(mention.webhook_key);
      if (webhookData) {
        fullMention.webhook_data = webhookData;
      }
    }
    
    // Get linked beat data if available
    if (mention.beat_key) {
      const beatData = await redis.hgetall(mention.beat_key);
      if (beatData && Object.keys(beatData).length > 0) {
        fullMention.beat_data = {
          ...beatData,
          perspectives: JSON.parse(beatData.perspectives as string || '{}'),
          tones: JSON.parse(beatData.tones as string || '[]'),
          characters: JSON.parse(beatData.characters as string || '[]'),
          metadata: JSON.parse(beatData.metadata as string || '{}'),
        };
      }
    }
    
    return fullMention;
  } catch (error) {
    console.error(`Error getting full data for mention ${mentionId}:`, error);
    return null;
  }
}

/**
 * Get mentions for a date range
 */
async function getMentionsForDateRange(
  startDate: Date,
  endDate: Date
): Promise<FullSTCMention[]> {
  const mentions: FullSTCMention[] = [];
  const currentDate = new Date(startDate);
  
  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().split('T')[0];
    const dailyListKey = `stc:mentions:${dateKey}`;
    
    try {
      // Get all mentions for this date
      const mentionJsons = await redis.lrange(dailyListKey, 0, -1);
      
      if (Array.isArray(mentionJsons)) {
        for (const mentionJson of mentionJsons) {
          try {
            const baseMention = JSON.parse(mentionJson as string) as STCMention;
            // Get full data package
            const fullMention = await getFullMentionData(baseMention.id);
            if (fullMention) {
              mentions.push(fullMention);
            }
          } catch (err) {
            console.error('Error parsing mention JSON:', err);
          }
        }
      }
    } catch (err) {
      console.error(`Error fetching mentions for ${dateKey}:`, err);
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return mentions;
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    
    // Parse query parameters
    const query: MentionsQuery = {
      startDate: searchParams.get('startDate') || undefined,
      endDate: searchParams.get('endDate') || undefined,
      bot: searchParams.get('bot') as any || undefined,
      context: searchParams.get('context') || undefined,
      repository: searchParams.get('repository') || undefined,
      limit: parseInt(searchParams.get('limit') || '50'),
      offset: parseInt(searchParams.get('offset') || '0'),
    };
    
    // Default date range: last 7 days
    const endDate = query.endDate ? new Date(query.endDate) : new Date();
    const startDate = query.startDate 
      ? new Date(query.startDate)
      : new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    // Get mentions
    let mentions = await getMentionsForDateRange(startDate, endDate);
    
    // Apply filters
    if (query.bot) {
      mentions = mentions.filter(m => m.bot === query.bot);
    }
    if (query.context) {
      mentions = mentions.filter(m => m.context === query.context);
    }
    if (query.repository) {
      mentions = mentions.filter(m => m.repository === query.repository);
    }
    
    // Sort by timestamp descending
    mentions.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    
    // Apply pagination
    const total = mentions.length;
    const paginatedMentions = mentions.slice(
      query.offset || 0,
      (query.offset || 0) + (query.limit || 50)
    );
    
    return NextResponse.json({
      mentions: paginatedMentions,
      total,
      limit: query.limit,
      offset: query.offset,
      filters: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        bot: query.bot,
        context: query.context,
        repository: query.repository,
      },
    });
  } catch (error) {
    console.error('Error retrieving STC mentions:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve mentions' },
      { status: 500 }
    );
  }
}
