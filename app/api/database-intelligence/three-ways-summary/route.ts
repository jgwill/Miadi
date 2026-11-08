import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import {
  boundedRedisKeyScan,
  categorizeDatabaseKeys,
  intelligenceErrorMessage,
} from "@/lib/database-intelligence"
import { requireApiAccess } from "@/lib/api-access"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET(request: Request) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    // Get database keys for analysis
    const keyScan = await boundedRedisKeyScan(redis)
    const allKeys = keyScan.keys
    
    // Categorize keys
    const categories = categorizeDatabaseKeys(allKeys)
    
    const totalItems = allKeys.length
    const integrationLevel = Math.min(
      Object.values(categories).filter(cat => cat.length > 0).length / Object.keys(categories).length,
      1.0
    )
    
    const threeWaysSummary = {
      what_changed: `Database contains ${totalItems} items with active multi-system integration`,
      how_to_contribute: [
        "Monitor agent interactions and provide feedback",
        "Contribute to GitHub repositories being tracked", 
        "Engage with narrative performance systems",
        "Help optimize data structures and workflows"
      ],
      mastery_opportunities: [
        "Database indexing and query optimization",
        "Agent coordination and workflow design",
        "GitHub integration and automation", 
        "Narrative performance enhancement"
      ],
      current_state: {
        integration_maturity: `${Math.round(integrationLevel * 100)}%`,
        system_health: keyScan.truncated ? "sampled" : totalItems > 50 ? "healthy" : "developing",
        data_diversity: Object.values(categories).filter(cat => cat.length > 0).length
      },
      recommendations: [
        {
          priority: keyScan.truncated ? "medium" : "high",
          category: "Integration",
          title: keyScan.truncated ? "Use Bounded Intelligence Sampling" : "Enhance Cross-System Coordination",
          description: keyScan.truncated
            ? `Summary is based on the first ${keyScan.scanLimit} scanned keys; raise DATABASE_INTELLIGENCE_SCAN_LIMIT for a wider view.`
            : "Multiple systems actively integrated - opportunity for enhanced coordination"
        }
      ]
    }
    
    return NextResponse.json({
      message: "ThreeWays Database Change summary generated",
      summary: threeWaysSummary,
      scan: {
        scanned: allKeys.length,
        scanLimit: keyScan.scanLimit,
        truncated: keyScan.truncated,
        rounds: keyScan.rounds,
      },
      degraded: keyScan.truncated,
      generated_at: new Date().toISOString()
    })
    
  } catch (error) {
    console.error("Database analysis error:", error)
    const message = intelligenceErrorMessage(error)

    return NextResponse.json({
      message: "ThreeWays Database Change summary generated from degraded endpoint state",
      summary: {
        what_changed: "Database intelligence could not reach Redis for live analysis",
        how_to_contribute: [
          "Check Redis credentials and network connectivity",
          "Use memory and scan MCP tools to verify whether targeted reads still work",
          "Retry after the backing API reports healthy connectivity",
        ],
        mastery_opportunities: [
          "Improve database intelligence resilience",
          "Add cached intelligence snapshots for outage windows",
        ],
        current_state: {
          integration_maturity: "unknown",
          system_health: "unavailable",
          data_diversity: 0,
        },
        recommendations: [
          {
            priority: "high",
            category: "Reliability",
            title: "Restore Redis Connectivity",
            description: "Live ThreeWays analysis is degraded because Redis access failed.",
          },
        ],
      },
      degraded: true,
      issues: [`Redis analysis failed: ${message}`],
      generated_at: new Date().toISOString(),
    })
  }
}
