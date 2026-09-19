import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Bot Statistics Endpoint
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import type { STCBotName } from '@/lib/stc-bot-detector';

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const bot = searchParams.get('bot');
    const period = searchParams.get('period') || 'week'; // day, week, month
    
    const endDate = new Date();
    let startDate: Date;
    
    switch (period) {
      case 'day':
        startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'week':
      default:
        startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    const stats: any = {
      period,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      bots: {} as Record<string, any>,
    };
    
    const bots: STCBotName[] = bot
      ? [bot as STCBotName]
      : ['stcgoal', 'stcissue', 'stcmastery', 'stckin'];
    
    for (const botName of bots) {
      const botStats: any = {
        total_mentions: 0,
        by_context: {},
        daily_breakdown: [],
      };
      
      const currentDate = new Date(startDate);
      while (currentDate <= endDate) {
        const dateKey = currentDate.toISOString().split('T')[0];
        const statsKey = `stc:stats:${botName}:${dateKey}`;
        
        const dayStats = await redis.hgetall(statsKey);
        if (dayStats && Object.keys(dayStats).length > 0) {
          const totalMentions = parseInt(dayStats.total_mentions as string || '0');
          botStats.total_mentions += totalMentions;
          
          botStats.daily_breakdown.push({
            date: dateKey,
            mentions: totalMentions,
            contexts: {
              issue: parseInt(dayStats.issue as string || '0'),
              comment: parseInt(dayStats.comment as string || '0'),
              pr: parseInt(dayStats.pr as string || '0'),
              assignment: parseInt(dayStats.assignment as string || '0'),
              review: parseInt(dayStats.review as string || '0'),
              member: parseInt(dayStats.member as string || '0'),
            },
          });
          
          // Aggregate by context
          for (const context of ['issue', 'comment', 'pr', 'assignment', 'review', 'member']) {
            botStats.by_context[context] = 
              (botStats.by_context[context] || 0) + 
              parseInt(dayStats[context] as string || '0');
          }
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      stats.bots[botName] = botStats;
    }
    
    // Add aggregate stats if all bots
    if (!bot) {
      stats.total_all_bots = Object.values(stats.bots).reduce(
        (sum: number, b: any) => sum + b.total_mentions,
        0
      );
    }
    
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error retrieving STC stats:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve statistics' },
      { status: 500 }
    );
  }
}
