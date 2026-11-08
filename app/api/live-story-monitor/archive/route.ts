import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import { normalizeStoryScene, toPerspectiveType } from "@/types/live-story-monitor";
import { requireApiAccess } from "@/lib/api-access";

/**
 * Live Story Monitor - Archive API
 * 
 * Archives scenes to Memory Spiral (Walkmemory™) using Redis.
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { scene: rawScene, reflection } = await request.json();
    // Scenes built before jgwill/Miadi#676 carry `universe`; store them with `perspectiveType`.
    const scene = rawScene ? normalizeStoryScene(rawScene) : null;
    
    if (!scene || !scene.id || !toPerspectiveType(rawScene.perspectiveType ?? rawScene.universe)) {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid scene data' 
      }, { status: 400 });
    }
    
    // Generate spiral key following Memory Spiral Architecture patterns
    const timestamp = Date.now();
    const spiralKey = `Story.live-monitor.${scene.perspectiveType.toLowerCase()}.${timestamp}`;
    
    // Build archive data with ceremonial metadata
    const archiveData = {
      ...scene,
      archivedAt: new Date().toISOString(),
      reflection: reflection || null,
      ceremonialContext: {
        phase: 'migwech', // Closing phase - honoring completion
        preservationType: 'walkmemory',
        archiver: 'live-story-monitor'
      },
      metadata: {
        spiralDepth: 1,
        relatedKeys: [],
        sevenGenerationPreservation: true
      }
    };
    
    // Store in Redis with 30-day TTL (matching Memory Spiral defaults)
    await redis.set(spiralKey, JSON.stringify(archiveData), {
      ex: 2592000 // 30 days in seconds
    });
    
    // Add to recent stories list for quick retrieval
    await redis.lpush('Story.live-monitor.recent', spiralKey);
    await redis.ltrim('Story.live-monitor.recent', 0, 99); // Keep last 100
    
    // Log the archival event
    const logKey = `Diary.live-monitor.archive.${timestamp}`;
    await redis.set(logKey, JSON.stringify({
      action: 'archive',
      sceneId: scene.id,
      perspectiveType: scene.perspectiveType,
      title: scene.title,
      reflection,
      timestamp: new Date().toISOString()
    }), {
      ex: 604800 // 7 days
    });
    
    return NextResponse.json({
      success: true,
      spiralKey,
      archivedAt: archiveData.archivedAt,
      message: 'Scene archived to Walkmemory™'
    });
    
  } catch (error) {
    console.error('Archive error:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to archive scene' 
    }, { status: 500 });
  }
}

// GET endpoint to retrieve recent archived scenes
export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');
    // `perspective` is the filter; `universe` stays an accepted alias.
    const perspective = toPerspectiveType(searchParams.get('perspective') ?? searchParams.get('universe'));
    
    // Get recent scene keys
    const recentKeys = await redis.lrange('Story.live-monitor.recent', 0, limit - 1);
    
    if (!recentKeys || recentKeys.length === 0) {
      return NextResponse.json({
        success: true,
        scenes: [],
        message: 'No archived scenes found'
      });
    }
    
    // Fetch scene data
    const scenes = [];
    for (const key of recentKeys) {
      const data = await redis.get(key as string);
      if (data) {
        const scene = normalizeStoryScene(typeof data === 'string' ? JSON.parse(data) : data);
        // Filter by perspective if specified
        if (!perspective || scene.perspectiveType === perspective) {
          scenes.push({ key, ...scene });
        }
      }
    }
    
    return NextResponse.json({
      success: true,
      scenes,
      count: scenes.length
    });
    
  } catch (error) {
    console.error('Archive retrieval error:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to retrieve archives' 
    }, { status: 500 });
  }
}
