import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: "2.0",
    // Runtime mode is otherwise invisible; surface it so a dev↔prod switch
    // is verifiable via `npm run health` (jgwill/Miadi#515).
    mode: process.env.NODE_ENV ?? "unknown",
    port: process.env.PORT ?? "3335",
    features: {
      memory_api: true,
      session_management: true,
      agent_system: true,
      workflow_engine: true,
      data_structures: true,
      ai_integration: true,
      narrative_performance: true,
      github_integration: true,
      enhanced_agent_clarity: true,
      mcp_protocol: true,
      github_narrative_integration: true,
      database_intelligence: true,
      spiral_agents_coordination: true
    }
  })
}
