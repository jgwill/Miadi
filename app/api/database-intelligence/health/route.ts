import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { boundedRedisKeyScan, intelligenceErrorMessage } from "@/lib/database-intelligence"
import { requireApiAccess } from "@/lib/api-access"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET(request: Request) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    // Basic health check: test Redis connectivity
    const startTime = Date.now()
    await redis.ping()
    const latencyMs = Date.now() - startTime

    // Count keys to verify data access
    const keyScan = await boundedRedisKeyScan(redis)
    const keyCount = keyScan.keys.length

    const issues: string[] = []
    const recommendations: string[] = []

    if (latencyMs > 500) {
      issues.push(`High Redis latency: ${latencyMs}ms`)
      recommendations.push("Consider checking Redis server load or network")
    }

    if (keyCount === 0) {
      issues.push("No keys found in database")
      recommendations.push("Verify data has been ingested")
    }

    if (keyScan.truncated) {
      issues.push(`Database intelligence scan reached its ${keyScan.scanLimit} key limit`)
      recommendations.push("Raise DATABASE_INTELLIGENCE_SCAN_LIMIT for broader aggregate health checks")
    }

    return NextResponse.json({
      status: issues.length === 0 ? "healthy" : "degraded",
      latencyMs,
      keyCount,
      issues,
      recommendations,
      scan: {
        scanned: keyCount,
        scanLimit: keyScan.scanLimit,
        truncated: keyScan.truncated,
        rounds: keyScan.rounds,
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error("Database health check error:", error)
    const message = intelligenceErrorMessage(error)

    return NextResponse.json({
      status: "unhealthy",
      issues: [`Redis connection failed: ${message}`],
      recommendations: ["Check Redis credentials and connectivity"],
      degraded: true,
      timestamp: new Date().toISOString(),
    }, { status: 503 })
  }
}
