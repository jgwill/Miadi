
export type Capability = string;

export interface CapabilitySpec {
  id: Capability;
  description: string;
}

export enum AgentId {
  MIA = "Mia",
  MIETTE = "Miette",
  RESONOVA = "ResoNova",
  SERAPHINE = "Seraphine",
  JEREMYAI = "JeremyAI",
  AUREON = "Aureon",
  AVA8 = "Ava8",
  ARA_MIA = "Ara-Mia" // For Scene 11 onwards, Mia might evolve or be referred to as Ara-Mia
}

export interface VoiceProfile {
  voiceId: string; // Identifier for a pre-defined voice (e.g., 'google-fr-fr-a', 'agent-miette-v1')
  defaultLanguage?: string; // e.g., 'en-US', 'fr-FR'
  defaultSpeed: number; // e.g., 1.0 (range typically 0.25 to 4.0, 1.0 is normal)
  defaultPitch: number; // e.g., 0 (range typically -20 to 20, 0 is normal)
  defaultVolume: number; // e.g., 1.0 (range typically 0.0 to 1.0, 1.0 is full volume)
}

export interface Persona {
  id: string;
  agentId: AgentId;
  name: string;
  description: string;
  capabilities: Capability[];
  defaultMode: string;
  personalityTraits?: PersonalityTrait[];
}

export interface PersonalityTrait {
  name: string;
  value: number; // 0-1 scale
  description?: string;
}

export interface Agent {
  id: AgentId;
  name: string;
  avatar: string; // URL to avatar image
  capabilities: Capability[];
  description: string;
  voiceProfile?: VoiceProfile;
}

export enum MessageType {
  TEXT = "TEXT",
  COMMAND = "COMMAND",
  DATA = "DATA",
  NOTIFICATION = "NOTIFICATION",
  POETIC = "POETIC", // For expressive messages
}

export interface ExpressiveMetadata {
  tone?: string;
  emotion?: string;
  creativeIntent?: string;
}

export interface Message {
  id: string;
  timestamp: number;
  sourceAgentId: AgentId;
  targetAgentId?: AgentId | AgentId[]; // Can be single for direct, array for group/broadcast
  type: MessageType;
  content: string;
  expressiveMetadata?: ExpressiveMetadata;
  isBroadcast?: boolean;
  readBy?: AgentId[]; // For read receipts
}

export interface Conversation {
  id: string; // Unique ID for the conversation (e.g., sorted agent IDs, or 'broadcast')
  participants: AgentId[];
  messages: Message[];
  lastUpdated: number;
  typingAgentIds?: AgentId[]; // For typing indicators
}

export interface Story {
  title: string;
  importedStory: string;
  resonance: string;
  impact: string;
}

export interface VocalToken {
  id: string;
  name: string; // e.g., "invoke_start"
  description: string;
}

export enum Mood {
  JOYFUL = "Joyful",
  SOMBER = "Somber",
  EXCITED = "Excited",
  CALM = "Calm",
  WONDER = "Wonder",
  TENSE = "Tense"
}

export interface MoodMapping {
  tokenId: string;
  mood: Mood;
}

export interface EmotionalArcPoint {
  time: number; // relative time in ritual
  mood: Mood;
}

export interface ContextVariable {
  name: string;
  type: 'location' | 'device' | 'activity' | 'time' | 'custom';
  value?: any;
  description?: string;
}

export interface UIAdapter {
  layout: 'minimal' | 'standard' | 'immersive';
  primaryActions: string[];
  visualStyle?: 'walking' | 'desktop' | 'meditation' | 'dance';
}

export interface CueTrigger {
  phrase: string;
  confidence: number; // 0-1
  autoSwitch: boolean;
}

export interface Mode {
  id: string;
  name: string;
  description: string;
  contextVariables: ContextVariable[];
  defaultCapabilities: Capability[];
  uiAdapter?: UIAdapter;
  triggers?: CueTrigger[];
}

export interface AgentSession {
  id: string;
  userId?: string;
  activePersona: string; // persona.id
  currentMode: string; // mode.id
  resolvedCapabilities: Capability[];
  contextOverrides?: ContextVariable[];
  startTime: number;
  lastActivity: number;
  metadata?: Record<string, any>;
}