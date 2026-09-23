import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import { toPerspectiveType } from "@/types/live-story-monitor";
import { requireApiAccess } from "@/lib/api-access";

/**
 * Live Story Monitor - Scene Generation API
 * 
 * Generates immersive narrative scenes from context using AI.
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

// Scene prompt builders per perspective
const PERSPECTIVE_PROMPTS = {
  ENGINEER: {
    archetype: 'The Builder',
    perspective: `You are The Builder, viewing work through the lens of technical precision and structural integrity. 
The user is an architect of digital systems. Write in second-person present tense.
Focus on: code patterns, system architecture, debugging as discovery, technical flow states.`,
    emotionalPalette: ['Focused, Analytical', 'Competent, Flowing', 'Determined, Precise', 'Curious, Investigative']
  },
  CEREMONY: {
    archetype: 'The Keeper',
    perspective: `You are The Keeper, viewing work through the lens of ritual intention and sacred reflection.
The user is participating in ceremonial technology. Write in second-person present tense.
Focus on: relational accountability, Indigenous protocols, sacred pauses, intention-setting, gratitude.`,
    emotionalPalette: ['Quiet, Sacred', 'Reverent, Connected', 'Contemplative, Open', 'Grounded, Present']
  },
  STORY_ENGINE: {
    archetype: 'The Weaver',
    perspective: `You are The Weaver, viewing work through the lens of narrative synthesis and plot awareness.
The user is a protagonist in an unfolding story. Write in second-person present tense.
Focus on: story arcs, character development, plot twists from bugs, narrative tension, hero's journey.`,
    emotionalPalette: ['Wonder, Epic', 'Adventurous, Bold', 'Mysterious, Unfolding', 'Triumphant, Resolved']
  }
};

// Reflection seeds per perspective
const REFLECTIONS = {
  ENGINEER: [
    "Is the code serving the function, or is the function shaping the code?",
    "Where else can friction be transformed into velocity?",
    "What structural pattern wants to emerge here?",
    "How might this architecture evolve in the next cycle?",
    "What dependency graph tells this story best?"
  ],
  CEREMONY: [
    "What is the system trying to tell you through this resistance?",
    "Who are you building this path for?",
    "What intention would honor this moment?",
    "How does this work serve the seven generations?",
    "What needs to be released before moving forward?"
  ],
  STORY_ENGINE: [
    "What story is this bug trying to tell?",
    "What dragon are you avoiding?",
    "How does this moment connect to your larger arc?",
    "What would make this chapter legendary?",
    "Who is the mentor that needs to appear?"
  ]
};

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();
    const { context = [], previousSceneId } = body;
    // `perspective` is the argument; `universe` stays an accepted alias (jgwill/Miadi#676).
    const perspective = toPerspectiveType(body.perspective ?? body.universe);
    
    if (!perspective) {
      return NextResponse.json({ success: false, error: 'Invalid perspective' }, { status: 400 });
    }
    
    const perspectiveConfig = PERSPECTIVE_PROMPTS[perspective];
    
    // Build context summary from recent logs
    const contextSummary = context.slice(0, 5)
      .map((c: any) => `- [${c.source}] ${c.content}`)
      .join('\n');
    
    // Prepare prompt for Gemini
    const prompt = `${perspectiveConfig.perspective}

Recent development context:
${contextSummary || '- No specific context provided. Generate a scene about the creative coding journey.'}

Generate a 2-3 paragraph immersive narrative scene that:
1. Places the user inside the story using "you" perspective
2. References the development context naturally if provided
3. Creates a sense of meaningful progression and discovery
4. Ends with a moment of reflection or decision point
5. Uses rich, evocative language appropriate to the ${perspective} perspective

The scene should feel like a moment from a TV series episode, not a tutorial.
Do NOT generate generic business scenarios. Make it feel personal and epic.

Format the response as JSON:
{
  "title": "A poetic scene title (4-6 words)",
  "narrativeText": "The 2-3 paragraph scene",
  "tensionLevel": <number 0-100 representing narrative tension>
}`;

    // Call Gemini API
    const modelId = process.env.GOOGLE_MODEL || 'gemini-2.5-flash-lite';
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      // Fallback to mock scene if no API key
      return NextResponse.json({
        success: true,
        scene: generateMockScene(perspective, context)
      });
    }
    
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.9,
            maxOutputTokens: 1024,
          }
        })
      }
    );
    
    if (!geminiResponse.ok) {
      console.error('Gemini API error:', await geminiResponse.text());
      return NextResponse.json({
        success: true,
        scene: generateMockScene(perspective, context)
      });
    }
    
    const geminiData = await geminiResponse.json();
    const responseText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Parse JSON from response
    let parsedScene;
    try {
      // Extract JSON from potential markdown code blocks
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedScene = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Failed to parse Gemini response:', responseText);
      return NextResponse.json({
        success: true,
        scene: generateMockScene(perspective, context)
      });
    }
    
    // Build complete scene
    const scene = {
      id: `${perspective.toLowerCase()}-${Date.now()}`,
      perspectiveType: perspective,
      title: parsedScene.title || "Untitled Scene",
      narrativeText: parsedScene.narrativeText || "The narrative unfolds...",
      emotionalResonance: perspectiveConfig.emotionalPalette[Math.floor(Math.random() * perspectiveConfig.emotionalPalette.length)],
      tensionLevel: Math.min(100, Math.max(0, parsedScene.tensionLevel || 50)),
      archetype: perspectiveConfig.archetype,
      reflections: selectReflections(perspective, 2),
      nextSeeds: [],
      generatedAt: new Date().toISOString()
    };
    
    return NextResponse.json({ success: true, scene });
    
  } catch (error) {
    console.error('Scene generation error:', error);
    return NextResponse.json({ success: false, error: 'Scene generation failed' }, { status: 500 });
  }
}

function selectReflections(perspective: string, count: number): string[] {
  const pool = REFLECTIONS[perspective as keyof typeof REFLECTIONS] || REFLECTIONS.ENGINEER;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function generateMockScene(perspective: string, context: any[]): any {
  const perspectiveConfig = PERSPECTIVE_PROMPTS[perspective as keyof typeof PERSPECTIVE_PROMPTS];
  
  const mockScenes: Record<string, any> = {
    ENGINEER: {
      title: "The Pattern Emerges",
      narrativeText: "You trace the flow of data through the lattice, each function call a stepping stone across the digital stream. The bug that haunted yesterday's session suddenly reveals itself—not as an error, but as an unexpected feature waiting to be understood. Your fingers find rhythm on the keys, translating intuition into syntax. The system hums in response, acknowledging your contribution to its ever-evolving architecture.",
      tensionLevel: 55
    },
    CEREMONY: {
      title: "The Sacred Pause",
      narrativeText: "You step back from the glowing screen, feeling the weight of decisions yet unmade. The cursor blinks patiently, holding space for intention. In this moment between keystrokes, you remember the teachings—that every commit is a gift to future selves, every function a pathway for those who will walk this code after you. You breathe, set intention, and return to the work with renewed purpose.",
      tensionLevel: 30
    },
    STORY_ENGINE: {
      title: "The Plot Thickens",
      narrativeText: "The debugging session takes an unexpected turn. What began as a simple fix has revealed layers of complexity—a subplot you hadn't anticipated. Each log statement is a clue, each stack trace a map to hidden chambers in the codebase. You recognize this moment: the second act turning point, where the hero discovers the true nature of their quest. The real challenge isn't the bug. It's what fixing it will unlock.",
      tensionLevel: 75
    }
  };
  
  const base = mockScenes[perspective] || mockScenes.ENGINEER;
  
  return {
    id: `${perspective.toLowerCase()}-${Date.now()}`,
    perspectiveType: perspective,
    ...base,
    emotionalResonance: perspectiveConfig.emotionalPalette[Math.floor(Math.random() * perspectiveConfig.emotionalPalette.length)],
    archetype: perspectiveConfig.archetype,
    reflections: selectReflections(perspective, 2),
    nextSeeds: [],
    generatedAt: new Date().toISOString()
  };
}
