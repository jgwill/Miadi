import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { CachedDataLoader } from "@/lib/data-cache"

/**
 * Cache Management API
 * 
 * Provides endpoints to view and manage the data cache
 * for the three-pathway agent system.
 */

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action') || 'stats'

    switch (action) {
      case 'stats':
        // Get cache statistics
        const stats = CachedDataLoader.getStats()
        return NextResponse.json({
          message: "Cache statistics",
          stats,
          timestamp: new Date().toISOString()
        })

      case 'info':
        // Get cache configuration info
        const ttl = parseInt(process.env.DATA_CACHE_TTL || '300000')
        return NextResponse.json({
          message: "Cache configuration",
          config: {
            ttl: ttl,
            ttlMinutes: Math.round(ttl / 60000),
            ttlSeconds: Math.round(ttl / 1000),
            environmentVariable: 'DATA_CACHE_TTL',
            description: 'Cache TTL for static data files (personas, modes, capabilities)'
          },
          stats: CachedDataLoader.getStats(),
          timestamp: new Date().toISOString()
        })

      default:
        return NextResponse.json({
          error: "Invalid action",
          message: `Unknown action: ${action}`,
          validActions: ['stats', 'info']
        }, { status: 400 })
    }
  } catch (error) {
    console.error("Error accessing cache:", error)
    
    return NextResponse.json(
      { 
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const action = body.action

    if (!action) {
      return NextResponse.json({
        error: "Missing action",
        message: "Please provide an 'action' field in the request body",
        validActions: ['invalidate']
      }, { status: 400 })
    }

    switch (action) {
      case 'invalidate':
        // Invalidate cache
        CachedDataLoader.invalidateAll()
        return NextResponse.json({
          message: "Cache invalidated successfully",
          timestamp: new Date().toISOString()
        })

      default:
        return NextResponse.json({
          error: "Invalid action",
          message: `Unknown action: ${action}`,
          validActions: ['invalidate']
        }, { status: 400 })
    }
  } catch (error) {
    console.error("Error managing cache:", error)
    
    return NextResponse.json(
      { 
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
