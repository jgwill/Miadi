import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json({
    protocolVersion: "1.0",
    capabilities: [
      "context_management",
      "session_persistence",
      "narrative_performance",
      "github_integration",
      "memory_management",
      "agent_coordination"
    ],
    description: "Model Context Protocol implementation for Narrative Group Database",
    supportedMessageTypes: [
      "capability_request",
      "context_update",
      "session_sync",
      "narrative_coordination"
    ],
    features: {
      context_management: "Create and manage agent contexts",
      session_persistence: "Maintain session state across interactions",
      narrative_performance: "Coordinate narrative performance sessions",
      github_integration: "GitHub webhook and event processing",
      memory_management: "Shared memory and data structures",
      agent_coordination: "Multi-agent coordination and communication"
    }
  })
}