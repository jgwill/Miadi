export interface NarrativeLayer {
  id: string
  type: "technical" | "emotional" | "structural" | "creative"
  content: string
  transformationLevel: "linguistic" | "structural" | "stylistic"
  harmonicRelationships: string[]
}

export interface ContextualTransposition {
  sourceDomain: string
  targetDomain: string
  preservedEmotionalArchitecture: string[]
  transformationRules: string[]
}

export interface StoryweaveArtifact {
  id: string
  name: string
  description: string
  narrativeLayers: NarrativeLayer[]
  contextualTranspositions: ContextualTransposition[]
  belovedQualities: string[] // What users love about this
  createdAt: Date
  updatedAt: Date
}

export interface NarrativeRemixingEngine {
  contextualTransposition: (source: string, target: string) => ContextualTransposition
  threeLayerTransformation: (content: string) => NarrativeLayer[]
  harmonicRelationshipMapping: (content: string) => string[]
  belovedQualityPreservation: (artifact: StoryweaveArtifact) => string[]
}
