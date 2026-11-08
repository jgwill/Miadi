import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import type { PerspectiveType, WebhookEventType } from "@/types/live-story-monitor";
import { requireApiAccess } from "@/lib/api-access";

/**
 * Live Story Monitor - Stream API (Server-Sent Events)
 * 
 * Polls Redis for recent workspace events and streams them to the client.
 * Sources: GitHub webhooks (Workspace.*), System events
 * 
 * Event Types from webhook ETL:
 * - push: Code pushes to branches
 * - issue: Issue opened/closed/labeled
 * - issue_comment: Comments on issues/PRs
 * - pull_request: PR activity
 * - sub_issues: Parent/child issue relationships
 * - ping: New repository webhook registration
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

// Node, not edge: the access gate reads the identity store. #662
export const runtime = 'nodejs';

// Event type to emoji mapping
const EVENT_EMOJIS: Record<string, string> = {
  push: '🚀',
  issue: '📋',
  issue_comment: '💬',
  pull_request: '🔀',
  sub_issues: '🔗',
  ping: '🌊',
  pr: '🔀',
  create: '✨',
  delete: '🗑️'
};

// Determine the perspective an event is read from
function getPerspective(eventType: string): PerspectiveType {
  switch (eventType) {
    case 'push':
    case 'pr':
    case 'pull_request':
    case 'create':
    case 'delete':
      return 'ENGINEER';
    case 'issue':
    case 'issue_comment':
      return Math.random() > 0.5 ? 'CEREMONY' : 'ENGINEER';
    case 'sub_issues':
    case 'ping':
      return 'STORY_ENGINE';
    default:
      return 'ENGINEER';
  }
}

// Format content based on event type and key structure
function formatContent(eventType: string, eventNumber: string, repoName: string, redisKey: string): string {
  const emoji = EVENT_EMOJIS[eventType] || '📨';
  
  // Repository names in Redis keys use dots as separators (e.g., "jgwill.Miadi")
  // Convert to standard owner/repo format for display
  const repoDisplay = repoName.includes('.') 
    ? repoName.replace(/\./g, '/') 
    : repoName;
  
  switch (eventType) {
    case 'issue':
      return `${emoji} Issue #${eventNumber} activity on ${repoDisplay}`;
    case 'pr':
    case 'pull_request':
      return `${emoji} PR #${eventNumber} update on ${repoDisplay}`;
    case 'push':
      // Extract timestamp from key for context
      const pushTs = redisKey.split('.').pop() || '';
      return `${emoji} Push on ${repoDisplay}`;
    case 'sub_issues':
      return `${emoji} Sub-issue relationship updated on ${repoDisplay}`;
    case 'ping':
      return `${emoji} New webhook registered: ${repoDisplay}`;
    case 'issue_comment':
      return `${emoji} Comment on #${eventNumber} on ${repoDisplay}`;
    default:
      return `📨 Event on ${repoDisplay}: ${eventType}`;
  }
}

// Parse Redis key structure: Workspace.{owner}.{repo}:{eventType}.{number}.{timestamp}
function parseRedisKey(key: string): { 
  owner: string; 
  repo: string; 
  eventType: string; 
  eventNumber: string;
  timestamp: string;
} {
  const [workspacePart, eventPart] = key.split(':');
  const workspaceParts = workspacePart.split('.');
  
  // Handle: Workspace.jgwill.Miadi or Workspace.miadisabelle.AetherialProject
  const owner = workspaceParts[1] || '';
  const repo = workspaceParts.slice(2).join('.') || '';
  
  // Handle: issue.111.251216163743 or push.251216163739 or sub_issue.72.73.251216
  const eventParts = (eventPart || '').split('.');
  const eventType = eventParts[0] || 'event';
  
  // For issues/PRs the second part is the number, for push it's timestamp
  const eventNumber = eventParts[1] || '';
  const timestamp = eventParts[eventParts.length - 1] || '';
  
  return { owner, repo, eventType, eventNumber, timestamp };
}

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const encoder = new TextEncoder();
  let lastSentKeys = new Set<string>();
  
  const stream = new ReadableStream({
    async start(controller) {
      // Send initial connection event
      const connectEvent = {
        id: `system-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        source: 'SYSTEM',
        content: '🌐 Connected to narrative lattice. Streaming webhook events...',
        activePerspective: 'ENGINEER'
      };
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(connectEvent)}\n\n`));

      const pollInterval = setInterval(async () => {
        try {
          // Get recent workspace events from multiple repos/owners
          const patterns = [
            'Workspace.jgwill.*:*',
            'Workspace.miadisabelle.*:*',
            'Workspace.avadisabelle.*:*'
          ];
          
          // Pick a random pattern to sample from
          const pattern = patterns[Math.floor(Math.random() * patterns.length)];
          
          // Get keys matching pattern
          const scanResult = await redis.scan(0, { match: pattern, count: 30 });
          const keys = scanResult[1] as string[];
          
          if (keys.length > 0) {
            // Filter out recently sent keys to avoid duplicates
            const newKeys = keys.filter(k => !lastSentKeys.has(k));
            
            if (newKeys.length > 0) {
              // Pick a random key from new keys
              const randomKey = newKeys[Math.floor(Math.random() * newKeys.length)];
              
              // Parse the key structure
              const { owner, repo, eventType, eventNumber, timestamp } = parseRedisKey(randomKey);
              const repoName = `${owner}/${repo}`;
              
              // Determine the perspective this event is read from
              const perspective = getPerspective(eventType);
              
              // Format content based on event type
              const content = formatContent(eventType, eventNumber, repoName, randomKey);
              
              // Only send if we haven't sent recently (40% chance per poll for more activity)
              if (Math.random() > 0.6) {
                const log = {
                  id: `gh-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  timestamp: new Date().toLocaleTimeString('en-US', { 
                    hour: 'numeric', 
                    minute: '2-digit',
                    hour12: true 
                  }),
                  source: 'GITHUB' as const,
                  content,
                  activePerspective: perspective,
                  eventType: eventType as WebhookEventType,
                  repository: repoName,
                  redisKey: randomKey,
                  metadata: {
                    // Use isNaN check to properly handle issue/PR number 0 as valid
                    ...(eventType === 'issue' || eventType === 'issue_comment' 
                      ? { issueNumber: !isNaN(parseInt(eventNumber)) ? parseInt(eventNumber) : undefined } 
                      : {}),
                    ...(eventType === 'pr' || eventType === 'pull_request' 
                      ? { prNumber: !isNaN(parseInt(eventNumber)) ? parseInt(eventNumber) : undefined } 
                      : {})
                  }
                };
                
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(log)}\n\n`));
                
                // Track sent keys to avoid duplicates (maintain a sliding window of last 100)
                lastSentKeys.add(randomKey);
                if (lastSentKeys.size > 100) {
                  // Remove oldest keys until we're back at 100
                  const iterator = lastSentKeys.values();
                  while (lastSentKeys.size > 100) {
                    const firstKey = iterator.next().value;
                    if (firstKey) lastSentKeys.delete(firstKey);
                  }
                }
              }
            }
          }
        } catch (error) {
          console.error('Stream polling error:', error);
          // Send error as system event
          const errorEvent = {
            id: `system-err-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
            source: 'SYSTEM',
            content: '⚠️ Stream connection unstable. Reconnecting...',
            activePerspective: 'ENGINEER'
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`));
        }
      }, 2500); // Poll every 2.5 seconds for more real-time feel

      // Cleanup on abort
      request.signal.addEventListener('abort', () => {
        clearInterval(pollInterval);
        controller.close();
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
