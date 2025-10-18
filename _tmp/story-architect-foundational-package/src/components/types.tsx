// Persona/Agent Types
export enum PersonaType {
  Mia = "mia",
  Miette = "miette",
  Haiku = "haiku",
}

// Chat and Communication Types
export interface ChatMessage {
  id: string
  content: string
  sender: PersonaType | "user"
  timestamp: Date
  type?: "text" | "system" | "error"
  metadata?: Record<string, any>
}

export interface StoryComponent {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

export interface StoryAct {
  id:string;
  title: string;
  description: string;
  components: StoryComponent[];
}

export type StoryStructure = StoryAct[];

export type StoryContent = Record<string, string>;

export type AppView = 'writing' | 'editor' | 'characters' | 'world' | 'dialogue';

// Character Management Types
export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  description: string;
  background: string;
  personality: string[];
  motivations: string[];
  relationships: Record<string, string>;
  notes: string;
  concept: string;
  createdAt: Date;
  updatedAt: Date;
}

// World Building Types
export interface WorldElement {
    id: string;
    name: string;
    type: 'location' | 'concept' | 'culture' | 'technology' | 'magic' | 'history' | 'other';
    description: string;
    significance?: string;
    connections?: string[];
    details?: Record<string, any>;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface Subplot {
  id: string;
  title: string;
  description: string;
  linkedComponentIds: string[];
}

export type ActiveElement = {
  type: 'component' | 'subplot';
  id: string;
} | null;

// Additional supporting types that might be needed
export interface GenerationRequest {
  type: "character" | "world" | "dialogue" | "story"
  prompt: string
  context?: string
  persona?: PersonaType
}

export interface GenerationResponse {
  id: string
  content: string
  type: string
  persona: PersonaType
  timestamp: Date
}
