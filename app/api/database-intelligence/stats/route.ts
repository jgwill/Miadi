import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET() {
  try {
    const allKeys = await redis.keys("*")

    // Categorize keys by prefix
    const keysByCategory: Record<string, number> = {}
    for (const key of allKeys) {
      const prefix = key.split(/[:.]/)[0] || "other"
      keysByCategory[prefix] = (keysByCategory[prefix] || 0) + 1
    }

    // Sort categories by count
    const sortedCategories = Object.fromEntries(
      Object.entries(keysByCategory).sort((a, b) => b[1] - a[1])
    )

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
        performance: "healthy",
        dataIntegrity: true,
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Database stats error:", error)
    return NextResponse.json(
      { error: "Failed to get database stats" },
      { status: 500 }
    )
  }
}
