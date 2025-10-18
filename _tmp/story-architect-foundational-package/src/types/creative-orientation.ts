export type OrientationType = "reactive" | "creative"

export interface StructuralTension {
  currentReality: string
  desiredOutcome: string
  tensionDynamic: string
  naturalProgression: string[]
  advancingPattern: boolean
}

export interface CreativeProcess {
  phase: "germination" | "assimilation" | "completion"
  choiceHierarchy: {
    fundamental: string[] // States of being
    primary: string[] // Specific results to create
    secondary: string[] // Actions supporting primary
  }
}

export interface ConnectivityModel {
  type: "vector" | "field" | "resilient"
  vectorPath?: string // Defined path to outcome
  fieldAwareness?: string[] // Open awareness elements
  resilientIntegration?: {
    intention: string
    broadAwareness: string[]
    adaptiveCapacity: boolean
  }
}

// Creative vs Reactive Patterns
export interface PatternType {
  type: "advancing" | "oscillating"
  description: string
  structuralDynamics: string[]
  naturalResolution: boolean
}

export interface CreativeAdvancementScenario {
  name: string
  userIntent: string // Desired outcome to create
  currentStructuralReality: string
  naturalProgressionSteps: string[]
  achievedOutcome: string
  supportingFeatures: string[]
}
