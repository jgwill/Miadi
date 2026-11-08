import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import {
  boundedRedisKeyScan,
  intelligenceErrorMessage,
  keyCategoryCounts,
} from "@/lib/database-intelligence"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const keyScan = await boundedRedisKeyScan(redis)
    const allKeys = keyScan.keys
    const sortedCategories = keyCategoryCounts(allKeys)

    // Sample recent keys for activity indicator
    const recentActivity = allKeys
      .filter(k => k.match(/Workspace\.|github:|session:/))
      .slice(0, 10)
      .map(k => ({ key: k }))

    return NextResponse.json({
      totalKeys: allKeys.length,
      keysByCategory: sortedCategories,
      recentActivity,
      healthMetrics: {
        availability: 1.0,
        performance: keyScan.truncated ? "sampled" : "healthy",
        dataIntegrity: true,
      },
      scan: {
        scanned: allKeys.length,
        scanLimit: keyScan.scanLimit,
        truncated: keyScan.truncated,
        rounds: keyScan.rounds,
      },
      degraded: keyScan.truncated,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Database stats error:", error)
    const message = intelligenceErrorMessage(error)

    return NextResponse.json({
      totalKeys: 0,
      keysByCategory: {},
      recentActivity: [],
      healthMetrics: {
        availability: 0,
        performance: "unavailable",
        dataIntegrity: false,
      },
      degraded: true,
      issues: [`Redis stats failed: ${message}`],
      recommendations: ["Check Redis credentials and connectivity before relying on aggregate counts"],
      timestamp: new Date().toISOString(),
    })
  }
}
