export type WorkflowPhase = "conceptualizing" | "planning" | "implementing" | "reviewing" | "documenting"

export interface WorkflowState {
  currentPhase: WorkflowPhase
  completedPhases: WorkflowPhase[]
  activeModel?: string
  activeAgent?: string
  sessionId: string
}

export interface ConceptualizationData {
  vision: string
  currentReality: string
  structuralTension: string
  keyElements: string[]
}

export interface PlanningData {
  actionItems: ActionItem[]
  timeline: string
  resources: string[]
  milestonesMap: Record<string, string>
}

export type AgentType = string // Declared AgentType

export interface ActionItem {
  id: string
  title: string
  description: string
  status: "pending" | "in-progress" | "completed"
  assignedAgent?: AgentType
  dependencies: string[]
}
