// Three-Pathway Agent System Types
// Based on ISSUE_46 implementation

export type AgentId = "Mia" | "Miette" | "Resonova" | "Seraphine" | "Unified"

// Core interfaces for the three pathways
export interface Persona {
  id: string
  agentId: AgentId
  name: string
  description: string
  capabilities: string[]
  defaultMode: string
  personalityTraits?: PersonalityTrait[]
}

export interface PersonalityTrait {
  name: string
  value: number // 0-1 scale
  description?: string
}

export interface Mode {
  id: string
  name: string
  description: string
  contextVariables: ContextVariable[]
  defaultCapabilities: string[]
  uiAdapter?: UIAdapter
  triggers?: CueTrigger[]
}

export interface ContextVariable {
  name: string
  type: 'location' | 'device' | 'activity' | 'time' | 'custom'
  value?: any
  description?: string
}

export interface UIAdapter {
  layout: 'minimal' | 'standard' | 'immersive'
  primaryActions: string[]
  visualStyle?: 'walking' | 'desktop' | 'meditation' | 'dance'
}

export interface CueTrigger {
  phrase: string
  confidence: number // 0-1
  autoSwitch: boolean
}

export interface Capability {
  id: string
  description: string
  category?: 'communication' | 'analysis' | 'creation' | 'navigation' | 'wellness' | 'system'
  permissions?: string[]
}

export interface AgentSession {
  id: string
  userId?: string
  activePersona: string // persona.id
  currentMode: string // mode.id
  resolvedCapabilities: Capability[]
  contextOverrides?: ContextVariable[]
  startTime: number
  lastActivity: number
  metadata?: Record<string, any>
  honcho?: HonchoSessionLink
}

export interface HonchoSessionLink {
  sessionId: string
  userPeerId: string
}

export interface ResolvedCapability extends Capability {
  source: 'persona' | 'mode' | 'global' | 'context'
  priority: number
}

export interface CueDetection {
  targetId: string
  type: 'mode' | 'persona'
  confidence: number
  autoSwitch: boolean
  trigger: CueTrigger
}

export interface SessionOptions {
  contextOverrides?: ContextVariable[]
  metadata?: Record<string, any>
}

// API Request/Response types
export interface SessionStartRequest {
  persona: string
  mode: string
  contextOverrides?: ContextVariable[]
  userId?: string
}

export interface SessionStartResponse {
  session: AgentSession
  availableCapabilities: Capability[]
  currentContext: ContextVariable[]
  timestamp: string
  contentSaveHint?: ContentSaveHint
}

export interface SessionCurrentResponse {
  session: AgentSession | null
  availableCapabilities: Capability[]
  currentContext: ContextVariable[]
  timestamp: string
}

export interface SessionSwitchModeRequest {
  sessionId: string
  newMode: string
  contextOverrides?: ContextVariable[]
}

export interface SessionSwitchPersonaRequest {
  sessionId: string
  newPersona: string
  preserveMode?: boolean
}

export interface CapabilityResolveRequest {
  persona: string
  mode: string
  context?: ContextVariable[]
}

export interface CapabilityResolveResponse {
  capabilities: ResolvedCapability[]
  timestamp: string
}

export interface CueDetectRequest {
  text: string
  currentSession?: AgentSession
  availableModes?: string[]
  availablePersonas?: string[]
}

export interface CueDetectResponse {
  detections: CueDetection[]
  suggestedAction?: {
    type: 'mode' | 'persona'
    targetId: string
    confidence: number
    autoSwitch: boolean
  }
  timestamp: string
}

export interface ContentSaveHint {
  endpoint: string
  method: "POST"
  bodyExample: Record<string, any>
}
