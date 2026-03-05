import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL || "",
  token: process.env.KV_REST_API_TOKEN || "",
})

export async function GET() {
  try {
    // Get database keys for analysis
    const allKeys = await redis.keys("*")
    
    // Categorize keys
    const categories = {
      workspace_activity: allKeys.filter(key => key.match(/^Workspace\./)),
      github_events: allKeys.filter(key => key.match(/^github:/)),
      agent_sessions: allKeys.filter(key => key.match(/^session:|^agent:/)),
      redstones: allKeys.filter(key => key.match(/^redstones:/)),
      lattices: allKeys.filter(key => key.match(/^lattices:/)),
      forge_data: allKeys.filter(key => key.match(/^Forge:/))
    }
    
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
        system_health: totalItems > 50 ? "healthy" : "developing",
        data_diversity: Object.values(categories).filter(cat => cat.length > 0).length
      },
      recommendations: [
        {
          priority: "high",
          category: "Integration",
          title: "Enhance Cross-System Coordination",
          description: "Multiple systems actively integrated - opportunity for enhanced coordination"
        }
      ]
    }
    
    return NextResponse.json({
      message: "ThreeWays Database Change summary generated",
      summary: threeWaysSummary,
      generated_at: new Date().toISOString()
    })
    
  } catch (error) {
    console.error("Database analysis error:", error)
    return NextResponse.json(
      { error: "Failed to generate ThreeWays summary" },
      { status: 500 }
    )
  }
}
