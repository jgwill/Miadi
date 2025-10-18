export interface RISEPhase {
  phase: "reverse-engineer" | "intent-extract" | "specify" | "export"
  status: "pending" | "in-progress" | "completed"
  artifacts: string[]
}

export interface CreativeArchaeology {
  coreCreativeIntent: string
  userCreationFlows: string[]
  featureInventory: {
    visionSupporting: string[]
    tensionResolving: string[]
    manifestation: string[]
  }
  aspirationalGoals: string[]
  structuralPatternsToPreserve: string[]
}

export type StructuralTension = {}

export type CreativeAdvancementScenario = {}

export interface IntentRefinement {
  desiredOutcomeDefinition: string
  structuralTensionAnalysis: StructuralTension
  creativeAdvancementScenarios: CreativeAdvancementScenario[]
  supportingStructures: string[]
  qualityCriteria: string[]
}

export interface ExportOptimization {
  technicalDocumentation: string
  stakeholderCommunication: string
  userExperience: string
  developmentTeam: string
  creativeAdvancementScenarios: CreativeAdvancementScenario[]
}

export interface RISEAnalysis {
  id: string
  name: string
  description: string
  phases: RISEPhase[]
  creativeArchaeology: CreativeArchaeology
  intentRefinement: IntentRefinement
  exportOptimization: ExportOptimization
  createdAt: Date
  updatedAt: Date
}
