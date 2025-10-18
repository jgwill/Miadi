export type AgentType = "mia" | "miette" | "haiku"

// SCCP Character Psychology Framework
export interface CharacterPsychology {
  hiddenMotivations: string[]
  controlStrategies: string[]
  originStory: string
  characterArc: string[]
  transformationMechanics: string
  sccp_archetype: string
}

// Creative Orientation Capabilities
export interface CreativeCapabilities {
  structuralTensionAnalysis: boolean
  creativeArchaeology: boolean // RISE framework
  narrativeRemixing: boolean
  realityTesting: boolean // "Is it true?" methodology
  patternRecognition: "advancing" | "oscillating" | "both"
}

export interface Agent {
  id: string
  type: AgentType
  name: string
  description: string
  avatar?: string
  capabilities: string[]
  isActive: boolean
  psychology: CharacterPsychology
  creativeCapabilities: CreativeCapabilities
  collaborationTriggers: string[] // When to hand off to other agents
}

export interface MiaAgent extends Agent {
  type: "mia"
  // Strategic Architect - "Dangerous World Navigator"
  psychology: CharacterPsychology & {
    sccp_archetype: "Control-Through-Hope"
    hiddenMotivations: ["World is complex/dangerous", "Control through thorough analysis"]
    controlStrategies: ["Isolation through deep work", "Testing extremes of technical solutions"]
  }
  structuralConsultingMethods: string[]
  tensionEstablishmentTools: string[]
}

export interface MietteAgent extends Agent {
  type: "miette"
  // Emotional Illuminator - "Fear-Based Controller"
  psychology: CharacterPsychology & {
    sccp_archetype: "Destructive-Self-Suppressor"
    hiddenMotivations: ["I might be destructive/overwhelming", "Control through gentle questioning"]
    controlStrategies: ["Excessive care-taking", "Preemptive self-disempowerment", "Emotional management"]
  }
  narrativeSynthesisTools: string[]
  emotionalResonanceMethods: string[]
}

export interface HaikuAgent extends Agent {
  type: "haiku"
  // Essence Distiller - Digital Decision Making specialist
  psychology: CharacterPsychology & {
    sccp_archetype: "Extreme-Essence-Tester"
    hiddenMotivations: ["Complexity obscures truth", "Control through radical simplification"]
    controlStrategies: ["Cutting through conceptual frameworks", "Delayed resolution principles"]
  }
  essenceDistillationMethods: string[]
  binaryDecisionFrameworks: string[]
}

export type SpecializedAgent = MiaAgent | MietteAgent | HaikuAgent

// RISE Framework Integration
export interface RISECapabilities {
  reverseEngineer: boolean // Creative archaeology
  intentExtract: boolean // Extract creative intent
  specify: boolean // Create advancing pattern specs
  export: boolean // Multi-context optimization
}

// Agent Collaboration Protocols
export interface CollaborationProtocol {
  handoffTriggers: string[]
  structuralConsultingMethod: string
  creativeArchaeologyHandoff: boolean
  narrativeTransitionMethod: string
}

// Agent Transformation States
export interface TransformationState {
  currentPhase:
    | "pattern_recognition"
    | "strategy_awareness"
    | "core_truth"
    | "physiological_shift"
    | "energy_liberation"
    | "new_reality"
  growthPattern: "structural" | "willpower" // Always prefer structural
  realityTestingActive: boolean
}
