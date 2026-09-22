# Live Story Monitor - Integration Points Specification

**Document ID**: live-story-monitor-integration-spec-v1.0  
**Component**: System Integration  
**Status**: Ready for Implementation

---

## 🎯 Desired Outcome Definition

Connect the Live Story Monitor to existing Miadi platform systems, enabling real-time context ingestion from GitHub webhooks, Langfuse traces, and Memory Spiral storage—transforming isolated data sources into a cohesive narrative experience.

---

## Integration Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────────────────┐
│                        EXTERNAL SOURCES                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                  │
│  │   GitHub     │  │  Langfuse    │  │    User      │                  │
│  │   Webhooks   │  │   Traces     │  │  Reflections │                  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘                  │
└─────────┼─────────────────┼─────────────────┼───────────────────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         MIADI BACKEND                                    │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                    WORKFLOW ENGINE (Existing)                     │  │
│  │  /api/workflow/webhook          /api/workflow/smscallback        │  │
│  │         ↓                              ↓                          │  │
│  │  github-webhook-etl.ts         sms-integration                   │  │
│  │         ↓                              ↓                          │  │
│  │  Redis: github:events:queue    Redis: sms:events:queue           │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                    ↓                                                    │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │               LIVE STORY MONITOR (New APIs)                       │  │
│  │                                                                    │  │
│  │  /api/live-story-monitor/stream     ← SSE for real-time logs     │  │
│  │  /api/live-story-monitor/scene      ← Get/generate scene         │  │
│  │  /api/live-story-monitor/archive    ← Save to Memory Spiral      │  │
│  │  /api/live-story-monitor/reflect    ← Add manual reflection      │  │
│  │                                                                    │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                    ↓                                                    │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                MEMORY SPIRAL (Existing)                           │  │
│  │                                                                    │  │
│  │  Story.{topic}.{timestamp}     - Generated stories               │  │
│  │  Story.lastStory.{timestamp}   - Recent scene reference          │  │
│  │  Diary.*.reflection.*          - Archived reflections            │  │
│  │  Session.*.context.*           - Session state                   │  │
│  │                                                                    │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
\`\`\`

---

## 1. GitHub Webhook ETL Integration

### Existing System
**Location**: `/app/api/workflow/webhook/route.ts`, `/lib/github-webhook-etl.ts`  
**Status**: ✅ PRODUCTION READY (per workflow-engine STATUS.md)

### Data Available
\`\`\`typescript
// Redis keys produced by GitHub ETL
"github:webhook:{timestamp}"                        // Raw webhooks (7d TTL)
"Workspace.{owner}.{repo}:issue.{number}.{timestamp}" // Issues (30d TTL)
"Workspace.{owner}.{repo}:pr.{number}.{timestamp}"    // Pull requests
"Workspace.{owner}.{repo}:push.{timestamp}"          // Pushes
"github:events:queue"                               // Event queue (list)
\`\`\`

### Integration Approach
\`\`\`typescript
// In /api/live-story-monitor/stream/route.ts

import { Redis } from "@upstash/redis";

export async function GET(request: Request) {
  const redis = new Redis({
    url: process.env.KV_REST_API_URL!,
    token: process.env.KV_REST_API_TOKEN!,
  });

  const encoder = new TextEncoder();
  
  const stream = new ReadableStream({
    async start(controller) {
      // Poll github:events:queue for new events
      const pollInterval = setInterval(async () => {
        const event = await redis.lpop("github:events:queue");
        if (event) {
          const log: ContextLog = {
            id: `gh-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            source: 'GITHUB',
            content: formatGitHubEvent(event),
            activePerspective: classifyPerspective(event)
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(log)}\n\n`));
        }
      }, 2000);
      
      // Cleanup on close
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

function formatGitHubEvent(event: any): string {
  // Transform ETL output to narrative log
  if (event.type === 'issue') {
    return `Issue #${event.number}: "${event.title}"`;
  }
  if (event.type === 'pr') {
    return `Pull Request #${event.number}: "${event.title}"`;
  }
  if (event.type === 'push') {
    return `Push: ${event.commits?.length || 0} commits to ${event.branch}`;
  }
  return JSON.stringify(event);
}

function classifyPerspective(event: any): PerspectiveType {
  // Classify event by likely perspective relevance
  const content = JSON.stringify(event).toLowerCase();
  if (content.includes('ceremony') || content.includes('ritual') || content.includes('reflection')) {
    return 'CEREMONY';
  }
  if (content.includes('story') || content.includes('narrative') || content.includes('weave')) {
    return 'STORY_ENGINE';
  }
  return 'ENGINEER'; // Default for technical events
}
\`\`\`

---

## 2. Langfuse Integration

### Current State
Langfuse tracing exists but is not directly exposed via API.

### Integration Approach
\`\`\`typescript
// Option 1: Poll Langfuse API (if configured)
// Option 2: Subscribe to internal trace events
// Option 3: Use MCP coaia_fuse tools

// In /api/live-story-monitor/stream/route.ts (extend)

async function pollLangfuseTraces(): Promise<ContextLog[]> {
  // If Langfuse public API is available
  const response = await fetch(`${process.env.LANGFUSE_HOST}/api/traces`, {
    headers: {
      'Authorization': `Bearer ${process.env.LANGFUSE_API_KEY}`
    }
  });
  
  if (!response.ok) return [];
  
  const traces = await response.json();
  return traces.map((trace: any) => ({
    id: `lf-${trace.id}`,
    timestamp: new Date(trace.timestamp).toLocaleTimeString(),
    source: 'LANGFUSE' as const,
    content: `Trace: ${trace.name} - ${trace.status}`,
    activePerspective: 'ENGINEER' as PerspectiveType
  }));
}
\`\`\`

---

## 3. Memory Spiral Integration

### Existing System
**Location**: Defined in `Memory_Spiral_Architecture.spec.md`  
**Status**: 📋 Specified, patterns established

### Key Patterns for Live Story Monitor
\`\`\`typescript
// Scene archival
const spiralKey = `Story.live-monitor.${perspective}.${Date.now()}`;

// Scene retrieval
const pattern = "Story.live-monitor.*";

// Reflection archival
const reflectionKey = `Diary.live-monitor.reflection.${Date.now()}`;
\`\`\`

### Archive API Implementation
\`\`\`typescript
// /api/live-story-monitor/archive/route.ts

import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const redis = new Redis({
    url: process.env.KV_REST_API_URL!,
    token: process.env.KV_REST_API_TOKEN!,
  });

  const { scene, reflection } = await request.json();
  
  // Generate spiral key
  const timestamp = Date.now();
  const spiralKey = `Story.live-monitor.${scene.perspectiveType.toLowerCase()}.${timestamp}`;
  
  // Archive scene with ceremonial metadata
  const archiveData = {
    ...scene,
    archivedAt: new Date().toISOString(),
    reflection: reflection || null,
    ceremonialContext: {
      phase: 'migwech', // Closing phase
      preservationType: 'walkmemory'
    }
  };
  
  // Store with 30-day TTL (matching Memory Spiral defaults)
  await redis.set(spiralKey, JSON.stringify(archiveData), {
    ex: 2592000 // 30 days
  });
  
  // Also add to recent stories list
  await redis.lpush('Story.live-monitor.recent', spiralKey);
  await redis.ltrim('Story.live-monitor.recent', 0, 49); // Keep last 50
  
  return NextResponse.json({
    success: true,
    spiralKey,
    archivedAt: archiveData.archivedAt
  });
}
\`\`\`

---

## 4. Storytelling API Integration

### Existing System
**Location**: `/app/api/storytelling/route.ts`, `/components/storytelling/`  
**Status**: ✅ Working

### Enhancement for Live Story Monitor
\`\`\`typescript
// /api/live-story-monitor/scene/route.ts

import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { perspective, context, previousSceneId } = await request.json(); // `universe` is an accepted alias
  
  // Build prompt with perspective
  const prompt = buildScenePrompt(perspective, context, previousSceneId);
  
  // Call existing storytelling generation
  const response = await fetch(`${process.env.NEXT_PUBLIC_URL}/api/storytelling`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: `live-monitor-${perspective.toLowerCase()}`,
      intention: `Generate immersive scene from ${perspective} perspective`,
      style: 'ceremonial',
      length: 'medium',
      // Custom parameters for Live Story Monitor
      customPrompt: prompt
    })
  });
  
  const data = await response.json();
  
  if (!data.success) {
    return NextResponse.json({ success: false, error: data.error });
  }
  
  // Transform to StoryScene format
  const scene: StoryScene = {
    id: `${perspective.toLowerCase()}-${Date.now()}`,
    perspectiveType: perspective,
    title: extractTitle(data.story),
    narrativeText: data.story,
    emotionalResonance: getEmotionalResonance(perspective),
    tensionLevel: calculateTension(context),
    archetype: getArchetype(perspective),
    reflections: generateReflections(perspective, context),
    nextSeeds: [],
    generatedAt: new Date().toISOString(),
    sessionId: data.sessionId
  };
  
  return NextResponse.json({ success: true, scene });
}

function buildScenePrompt(
  perspective: PerspectiveType, 
  context: ContextLog[], 
  previousSceneId?: string
): string {
  const perspectives = {
    ENGINEER: `You are The Builder, viewing work through the lens of technical precision and structural integrity. 
               The user is an architect of digital systems. Write in second-person present tense.`,
    CEREMONY: `You are The Keeper, viewing work through the lens of ritual intention and sacred reflection.
               The user is participating in ceremonial technology. Write in second-person present tense.`,
    STORY_ENGINE: `You are The Weaver, viewing work through the lens of narrative synthesis and plot awareness.
                   The user is a protagonist in an unfolding story. Write in second-person present tense.`
  };
  
  const contextSummary = context.slice(0, 5)
    .map(c => `- ${c.source}: ${c.content}`)
    .join('\n');
  
  return `
${perspectives[perspective]}

Recent context:
${contextSummary}

Generate a 2-3 paragraph immersive scene that:
1. Places the user inside the narrative
2. References the recent context naturally
3. Creates a sense of meaningful progression
4. Ends with a moment of reflection or decision

Do NOT generate generic business scenarios. Use ONLY the provided context.
`;
}

function getArchetype(perspective: PerspectiveType): string {
  const archetypes = {
    ENGINEER: 'The Builder',
    CEREMONY: 'The Keeper',
    STORY_ENGINE: 'The Weaver'
  };
  return archetypes[perspective];
}

function getEmotionalResonance(perspective: PerspectiveType): string {
  const resonances = {
    ENGINEER: ['Focused, Analytical', 'Competent, Flowing', 'Determined, Precise'][Math.floor(Math.random() * 3)],
    CEREMONY: ['Quiet, Sacred', 'Reverent, Connected', 'Contemplative, Open'][Math.floor(Math.random() * 3)],
    STORY_ENGINE: ['Wonder, Epic', 'Adventurous, Bold', 'Mysterious, Unfolding'][Math.floor(Math.random() * 3)]
  };
  return resonances[perspective];
}

function calculateTension(context: ContextLog[]): number {
  // Simple heuristic based on context volume and type
  const baseLevel = 40;
  const contextBonus = Math.min(context.length * 5, 30);
  const sourceVariety = new Set(context.map(c => c.source)).size * 10;
  return Math.min(baseLevel + contextBonus + sourceVariety, 100);
}

function generateReflections(perspective: PerspectiveType, context: ContextLog[]): string[] {
  const baseReflections = {
    ENGINEER: [
      "Is the code serving the function, or is the function shaping the code?",
      "Where else can friction be transformed into velocity?",
      "What structural pattern wants to emerge here?"
    ],
    CEREMONY: [
      "What is the system trying to tell you through this resistance?",
      "Who are you building this path for?",
      "What intention would honor this moment?"
    ],
    STORY_ENGINE: [
      "What story is this bug trying to tell?",
      "What dragon are you avoiding?",
      "How does this moment connect to your larger arc?"
    ]
  };
  
  // Select 1-2 reflections
  const pool = baseReflections[perspective];
  return [pool[Math.floor(Math.random() * pool.length)]];
}
\`\`\`

---

## 5. Agent System Integration (Simplified)

### Approach
Don't use the complex agent-system architecture (per STATUS.md warning).
Instead, use agent personas only for scene generation flavor.

\`\`\`typescript
// Simple agent context for prompts
const AGENT_VOICES = {
  ENGINEER: {
    name: 'Mia',
    emoji: '🧠',
    voice: 'analytical and structural, seeing patterns in systems'
  },
  CEREMONY: {
    name: 'Ava8',
    emoji: '🎨',
    voice: 'reverent and intentional, honoring sacred technology'
  },
  STORY_ENGINE: {
    name: 'Miette',
    emoji: '🌸',
    voice: 'playful and narrative-aware, weaving meaning from events'
  }
};
\`\`\`

---

## 6. Frontend Client Integration

### SSE Connection Hook
\`\`\`typescript
// hooks/useLiveStoryStream.ts

import { useState, useEffect, useRef } from 'react';
import { ContextLog } from '@/types/live-story-monitor';

export function useLiveStoryStream() {
  const [logs, setLogs] = useState<ContextLog[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const eventSource = new EventSource('/api/live-story-monitor/stream');
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setIsConnected(true);
    };

    eventSource.onmessage = (event) => {
      const log = JSON.parse(event.data) as ContextLog;
      setLogs(prev => [log, ...prev.slice(0, 49)]); // Keep last 50
    };

    eventSource.onerror = () => {
      setIsConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return { logs, isConnected };
}
\`\`\`

### Scene Generation Hook
\`\`\`typescript
// hooks/useLiveStoryScene.ts

import { useState, useCallback } from 'react';
import { StoryScene, PerspectiveType, ContextLog } from '@/types/live-story-monitor';

export function useLiveStoryScene() {
  const [scene, setScene] = useState<StoryScene | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateScene = useCallback(async (
    perspective: PerspectiveType,
    context: ContextLog[]
  ) => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/live-story-monitor/scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ perspective, context })
      });
      const data = await response.json();
      if (data.success) {
        setScene(data.scene);
      }
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const archiveScene = useCallback(async (reflection?: string) => {
    if (!scene) return;
    
    const response = await fetch('/api/live-story-monitor/archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scene, reflection })
    });
    return response.json();
  }, [scene]);

  return { scene, isGenerating, generateScene, archiveScene };
}
\`\`\`

---

## Environment Variables Required

\`\`\`bash
# Existing (already configured)
KV_REST_API_URL=         # Upstash Redis URL
KV_REST_API_TOKEN=       # Upstash Redis token
GITHUB_WEBHOOK_SECRET=   # GitHub webhook validation

# Optional for Langfuse integration
LANGFUSE_HOST=           # Langfuse API host
LANGFUSE_API_KEY=        # Langfuse API key

# For AI scene generation
AI_MODEL_ID=             # e.g., gemini-2.5-flash
EH_API_URL=              # AI API endpoint
\`\`\`

---

## File Structure

\`\`\`
app/
├── api/
│   └── live-story-monitor/
│       ├── stream/route.ts      # SSE for real-time context
│       ├── scene/route.ts       # Scene generation
│       ├── archive/route.ts     # Walkmemory™ archival
│       └── reflect/route.ts     # Manual reflection input
├── live-story-monitor/
│   └── page.tsx                 # Main page component
hooks/
├── useLiveStoryStream.ts
└── useLiveStoryScene.ts
types/
└── live-story-monitor.ts        # TypeScript interfaces
\`\`\`

---

## Validation

> "Can the Live Story Monitor connect to all existing Miadi systems?"

**YES** if:
- GitHub webhook ETL queue is polled for events
- Memory Spiral keys are used for archival
- Storytelling API is extended for scene generation
- Frontend hooks manage SSE and state
- Environment variables are configured

---

**Framework**: RISE v1.0  
**Status**: Ready for Implementation
