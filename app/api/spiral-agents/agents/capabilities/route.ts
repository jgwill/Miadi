import { NextResponse } from "next/server"

const agentCapabilities = {
  Mia: {
    specialties: ['conversation', 'empathy', 'user_support'],
    voice_integration: true,
    narrative_performance: true,
    github_monitoring: true
  },
  Miette: {
    specialties: ['technical_analysis', 'code_review', 'system_architecture'],
    voice_integration: true,
    narrative_performance: true,
    github_monitoring: true
  },
  ResoNova: {
    specialties: ['research', 'analysis', 'knowledge_synthesis'],
    voice_integration: false,
    narrative_performance: true,
    github_monitoring: false
  },
  Seraphine: {
    specialties: ['creative_direction', 'artistic_vision', 'inspiration'],
    voice_integration: true,
    narrative_performance: true,
    github_monitoring: false
  }
}

export async function GET() {
  return NextResponse.json({
    message: "Spiral Agents capabilities",
    agents: agentCapabilities,
    coordination_types: ['sequential', 'parallel', 'collaborative', 'single']
  })
}
