import { NextResponse } from "next/server"

const narrativeTemplates = {
  issue_opened: {
    title: "New Challenge Emerges",
    mode: "emotional_storytelling",
    agent_context: "issue_triage",
    description: "Narrative template for issue opened events"
  },
  pull_request_opened: {
    title: "Code Evolution Journey", 
    mode: "technical_epic",
    agent_context: "code_review",
    description: "Narrative template for pull request opened events"
  },
  push: {
    title: "Repository Evolution",
    mode: "technical_epic", 
    agent_context: "development_tracking",
    description: "Narrative template for push events"
  },
  release: {
    title: "Milestone Achievement",
    mode: "emotional_storytelling",
    agent_context: "milestone_celebration", 
    description: "Narrative template for release events"
  }
}

export async function GET() {
  return NextResponse.json({
    message: "GitHub narrative templates",
    templates: narrativeTemplates,
    total_templates: Object.keys(narrativeTemplates).length
  })
}
