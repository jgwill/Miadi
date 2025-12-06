import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

/**
 * Live Story Monitor - Stream API (Server-Sent Events)
 * 
 * Polls Redis for recent workspace events and streams them to the client.
 * Sources: GitHub webhooks (Workspace.*), System events
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export const runtime = 'edge';

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let lastEventTimestamp = Date.now();
  
  const stream = new ReadableStream({
    async start(controller) {
      // Send initial connection event
      const connectEvent = {
        id: `system-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        source: 'SYSTEM',
        content: 'Connected to narrative lattice. Streaming workspace events...',
        activeUniverse: 'ENGINEER'
      };
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(connectEvent)}\n\n`));

      const pollInterval = setInterval(async () => {
        try {
          // Get recent workspace events from multiple repos
          const patterns = [
            'Workspace.jgwill.Miadi:*',
            'Workspace.jgwill.IAIP:*',
            'Workspace.jgwill.MiAICo:*'
          ];
          
          // Pick a random pattern to sample from
          const pattern = patterns[Math.floor(Math.random() * patterns.length)];
          
          // Get keys matching pattern
          const scanResult = await redis.scan(0, { match: pattern, count: 20 });
          const keys = scanResult[1] as string[];
          
          if (keys.length > 0) {
            // Pick a random key
            const randomKey = keys[Math.floor(Math.random() * keys.length)];
            
            // Parse event type from key
            const keyParts = randomKey.split(':');
            const eventType = keyParts[1]?.split('.')[0] || 'event'; // issue, pr, push
            const eventNumber = keyParts[1]?.split('.')[1] || '';
            
            // Determine universe based on event type
            let universe = 'ENGINEER';
            if (eventType === 'issue' && Math.random() > 0.5) {
              universe = 'CEREMONY';
            } else if (eventType === 'pr') {
              universe = Math.random() > 0.5 ? 'ENGINEER' : 'STORY_ENGINE';
            }
            
            // Format content
            let content = '';
            const repoName = keyParts[0].replace('Workspace.jgwill.', '');
            
            if (eventType === 'issue') {
              content = `Issue #${eventNumber} activity on ${repoName}`;
            } else if (eventType === 'pr') {
              content = `Pull Request #${eventNumber} update on ${repoName}`;
            } else if (eventType === 'push') {
              content = `Push event on ${repoName}`;
            } else {
              content = `Workspace event: ${randomKey.slice(-40)}`;
            }
            
            // Only send if we haven't sent recently (30% chance per poll)
            if (Math.random() > 0.7) {
              const log = {
                id: `gh-${Date.now()}`,
                timestamp: new Date().toLocaleTimeString('en-US', { 
                  hour: 'numeric', 
                  minute: '2-digit',
                  hour12: true 
                }),
                source: 'GITHUB' as const,
                content,
                activeUniverse: universe,
                key: randomKey
              };
              
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(log)}\n\n`));
            }
          }
        } catch (error) {
          console.error('Stream polling error:', error);
        }
      }, 3000);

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
