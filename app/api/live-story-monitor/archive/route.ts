import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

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
  try {
    const { scene, reflection } = await request.json();
    
    if (!scene || !scene.id || !scene.universe) {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid scene data' 
      }, { status: 400 });
    }
    
    // Generate spiral key following Memory Spiral Architecture patterns
    const timestamp = Date.now();
    const spiralKey = `Story.live-monitor.${scene.universe.toLowerCase()}.${timestamp}`;
    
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
      universe: scene.universe,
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
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');
    const universe = searchParams.get('universe');
    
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
        const scene = typeof data === 'string' ? JSON.parse(data) : data;
        // Filter by universe if specified
        if (!universe || scene.universe === universe) {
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
