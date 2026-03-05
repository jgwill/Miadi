import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET() {
  try {
    // Basic health check: test Redis connectivity
    const startTime = Date.now()
    await redis.ping()
    const latencyMs = Date.now() - startTime

    // Count keys to verify data access
    const allKeys = await redis.keys("*")
    const keyCount = allKeys.length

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

    if (keyCount > 10000) {
      recommendations.push("Consider implementing key expiration policies for unused data")
    }

    return NextResponse.json({
      status: issues.length === 0 ? "healthy" : "degraded",
      latencyMs,
      keyCount,
      issues,
      recommendations,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error("Database health check error:", error)
    return NextResponse.json({
      status: "unhealthy",
      issues: [`Redis connection failed: ${error.message}`],
      recommendations: ["Check Redis credentials and connectivity"],
      timestamp: new Date().toISOString(),
    }, { status: 503 })
  }
}
