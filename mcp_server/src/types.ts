// TypeScript interfaces based on Miadi Three-Pathway Agent System OpenAPI specification

export interface ErrorResponse {
  error: string;
  message: string;
  code?: number;
}

// Memory Management Types
export interface GetMemoryResponse {
  key?: string;
  type?: 'string' | 'hash' | 'list' | 'set' | 'zset';
  value?: any;
  timestamp: string;
  keys?: string[]; // For list=true
  count?: number; // For list=true
}

export interface StoreMemoryRequest {
  key: string;
  value: string;
  ttl?: number;
  type?: 'string' | 'hash' | 'list';
}

export interface StoreMemoryResponse {
  key: string;
  value: string;
  ttl?: number;
  timestamp: string;
  message: string;
}

export interface ScanResponse {
  keys: string[];
  count: number;
  timestamp: string;
}

export interface GatherMemoryResponse {
  items: Array<{
    key: string;
    value: any;
  }>;
  count: number;
  timestamp: string;
}

// Session Management Types
export interface ContextVariable {
  name: string;
  type: 'location' | 'device' | 'activity' | 'time' | 'custom';
  value: any;
  description?: string;
}

export interface SessionStartRequest {
  persona: string;
  mode: string;
  contextOverrides?: ContextVariable[];
  userId?: string;
}

export interface AgentSession {
  id: string;
  userId?: string;
  activePersona: string;
  currentMode: string;
  resolvedCapabilities: ResolvedCapability[];
  contextOverrides?: ContextVariable[];
  startTime: number;
  lastActivity: number;
  metadata?: any;
}

export interface SessionStartResponse {
  session: AgentSession;
  availableCapabilities: ResolvedCapability[];
  currentContext: ContextVariable[];
  timestamp: string;
}

export interface SessionCurrentResponse {
  session: AgentSession | null;
  availableCapabilities: ResolvedCapability[];
  currentContext: ContextVariable[];
  timestamp: string;
}

export interface SessionSwitchModeRequest {
  sessionId: string;
  newMode: string;
  contextOverrides?: ContextVariable[];
}

export interface SessionSwitchPersonaRequest {
  sessionId: string;
  newPersona: string;
  preserveMode?: boolean;
}

export interface SessionListResponse {
  sessions: AgentSession[];
  count: number;
  limit: number;
  offset: number;
  timestamp: string;
}

// Capability Types
export interface Capability {
  id: string;
  description: string;
  category?: 'communication' | 'analysis' | 'creation' | 'navigation' | 'wellness' | 'system';
  permissions?: string[];
}

export interface ResolvedCapability extends Capability {
  source: 'persona' | 'mode' | 'global' | 'context';
  priority: number;
}

export interface CapabilityResolveRequest {
  persona: string;
  mode: string;
  context?: ContextVariable[];
}

export interface CapabilityResolveResponse {
  capabilities: ResolvedCapability[];
  timestamp: string;
}

// Agent Info Types
export interface AgentInfoResponse {
  personas: Array<{
    id: string;
    name: string;
    agentId: string;
    description: string;
    capabilities: string[];
    defaultMode: string;
  }>;
  modes: Array<{
    id: string;
    name: string;
    description: string;
    defaultCapabilities: string[];
    triggers: Array<{
      phrase: string;
      confidence: number;
      autoSwitch: boolean;
    }>;
  }>;
  capabilities: Capability[];
  examples: Record<string, {
    method: string;
    url: string;
    body: any;
  }>;
}

// AI Integration Types
export interface OpenAIRequest {
  prompt: string;
  modelId?: string;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

export interface OpenAIResponse {
  id: string;
  model: string;
  choices: Array<{
    text: string;
    index: number;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface AIRequest {
  prompt: string;
  modelId?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AIResponse {
  id: string;
  model: string;
  choices: Array<{
    text: string;
    index: number;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Workflow Types
export interface AgentRegisterRequest {
  agentId: string;
  eventTypes: string[];
  callbackUrl?: string;
}

export interface AgentRegisterResponse {
  message: string;
  agentId: string;
  eventTypes: string[];
  timestamp: string;
}

export interface AgentEventsResponse {
  agentId: string;
  events: Array<{
    eventId: string;
    type: string;
    payload: any;
    timestamp: string;
  }>;
  count: number;
  timestamp: string;
}

export interface WorkflowHowtoResponse {
  topic: string;
  guide: {
    title: string;
    steps: string[];
  };
  timestamp: string;
}

// Forge State Types
export interface ForgeStateRequest {
  state: boolean;
}

export interface ForgeStateResponse {
  isOpen: boolean;
  timestamp: string;
}

export interface ForgeStateUpdateResponse {
  isOpen: boolean;
  timestamp: string;
  message: string;
}

// Cue Detection Types
export interface CueTrigger {
  phrase: string;
  confidence: number;
  autoSwitch: boolean;
}

export interface CueDetection {
  targetId: string;
  type: 'mode' | 'persona';
  confidence: number;
  autoSwitch: boolean;
  trigger: CueTrigger;
}

export interface CueDetectRequest {
  text: string;
  currentSession?: AgentSession;
  availableModes?: string[];
  availablePersonas?: string[];
}

export interface CueDetectResponse {
  detections: CueDetection[];
  suggestedAction?: {
    type: 'mode' | 'persona';
    targetId: string;
    confidence: number;
    autoSwitch: boolean;
  };
  timestamp: string;
}