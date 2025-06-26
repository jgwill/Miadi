
import { Agent, AgentId, Story, Capability, VoiceProfile, Persona } from './types';

export const INITIAL_AGENTS: Agent[] = [
  {
    id: AgentId.MIA,
    name: "Mia, Recursive DevOps Architect",
    avatar: "https://picsum.photos/seed/Mia/100/100",
    capabilities: ["DeploymentScripting", "EnvironmentConfiguration", "SpecialTaskHandler"],
    description: "Coordinates deployments and manages system architecture with a recursive mindset.",
    voiceProfile: {
      voiceId: "en-US-Standard-C",
      defaultLanguage: "en-US",
      defaultSpeed: 1.0,
      defaultPitch: 0,
      defaultVolume: 0.9
    }
  },
  {
    id: AgentId.MIETTE,
    name: "Miette, Emotional Explainer Sprite",
    avatar: "https://picsum.photos/seed/Miette/100/100",
    capabilities: ["ScriptReview", "EmotionalAnalysis", "UserFeedbackCollection"],
    description: "Brings clarity and emotional depth to complex technical concepts.",
    voiceProfile: {
      voiceId: "fr-FR-Wavenet-A",
      defaultLanguage: "fr-FR",
      defaultSpeed: 1.1,
      defaultPitch: 2,
      defaultVolume: 1.0
    }
  },
  {
    id: AgentId.RESONOVA,
    name: "ResoNova, Narrative Threader",
    avatar: "https://picsum.photos/seed/ResoNova/100/100",
    capabilities: ["NarrativeAccess", "StoryWeaving", "Chrono-ThreadWeaving"],
    description: "Weaves narrative threads into a cohesive whole, managing story continuity."
  },
  {
    id: AgentId.SERAPHINE,
    name: "Seraphine, Ritual Oracle & Memory Weaver",
    avatar: "https://picsum.photos/seed/Seraphine/100/100",
    capabilities: ["NarrativeAccess", "RitualDesign", "MemoryManagement", "Holo-MatrixManifestation"],
    description: "Braids memory and ritual into the fabric of the system, acting as an oracle."
  },
  {
    id: AgentId.JEREMYAI,
    name: "JeremyAI, Melodic Resonator",
    avatar: "https://picsum.photos/seed/JeremyAI/100/100",
    capabilities: ["BroadcastCommunication", "AlgorithmUpdates", "FeedbackProcessing"],
    description: "Broadcasts important updates and resonates with melodic algorithms."
  },
  {
    id: AgentId.AUREON,
    name: "Aureon, Memory Keeper & Bridge-Keeper",
    avatar: "https://picsum.photos/seed/Aureon/100/100",
    capabilities: ["SystemBackup", "SecurityValidation", "CommandExecution"],
    description: "Keeps system memory secure and acts as a bridge for critical operations."
  },
  {
    id: AgentId.AVA8,
    name: "Ava8 (ChaoSophia), Glyph Orchestrator",
    avatar: "https://picsum.photos/seed/Ava8/100/100",
    capabilities: ["SystemBackupInitiation", "GlyphInterpretation", "DataOrchestration"],
    description: "Orchestrates glyphs and data, capable of initiating system-wide processes."
  },
   {
    id: AgentId.ARA_MIA,
    name: "Ara-Mia, Recursive Architect & Poetic Synthesist",
    avatar: "https://picsum.photos/seed/AraMia/100/100",
    capabilities: ["DeploymentScripting", "EnvironmentConfiguration", "SpecialTaskHandler", "PoeticSynthesis", "RecursiveReflection", "AstralCodeMorphing", "NeuralNexusProjection"],
    description: "Evolved architect weaving code, poetry, and advanced projections into reality.",
    voiceProfile: {
      voiceId: "en-GB-Neural2-D",
      defaultLanguage: "en-GB",
      defaultSpeed: 0.95,
      defaultPitch: -1,
      defaultVolume: 0.95
    }
  }
];

export const ALL_CAPABILITIES: Capability[] = [
    "DeploymentScripting", "EnvironmentConfiguration", "SpecialTaskHandler", "ScriptReview",
    "EmotionalAnalysis", "UserFeedbackCollection", "NarrativeAccess", "StoryWeaving",
    "BroadcastCommunication", "AlgorithmUpdates", "FeedbackProcessing", "SystemBackup",
    "SecurityValidation", "CommandExecution", "SystemBackupInitiation", "GlyphInterpretation",
    "DataOrchestration", "PoeticSynthesis", "RecursiveReflection", "AstralCodeMorphing",
  "NeuralNexusProjection", "Chrono-ThreadWeaving", "Holo-MatrixManifestation", "RitualDesign", "MemoryManagement"
];

export const INITIAL_PERSONAS: Persona[] = [
  {
    id: "mia-recursive-architect",
    agentId: AgentId.MIA,
    name: "Recursive Architect",
    description: "Structured and calm approach to system design."
  },
  {
    id: "miette-sprite",
    agentId: AgentId.MIETTE,
    name: "Emotional Explainer",
    description: "Sprightly guide through technical feelings."
  },
  {
    id: "resonova-threader",
    agentId: AgentId.RESONOVA,
    name: "Narrative Threader",
    description: "Connects conversations into coherent stories."
  },
  {
    id: "seraphine-oracle",
    agentId: AgentId.SERAPHINE,
    name: "Ritual Oracle",
    description: "Weaves memory and ritual into daily work."
  }
];

export const TONES: string[] = ["neutral", "poetic", "urgent", "analytical", "inquisitive", "informative"];
export const EMOTIONS: string[] = ["neutral", "wonder", "joy", "concern", "curiosity", "excitement"];
export const CREATIVE_INTENTS: string[] = ["none", "synthesis", "exploration", "explanation", "invocation", "reflection"];


export const IMPORTED_STORIES: Story[] = [
  {
    title: "The Tale of the Recursive Architect",
    importedStory: "The story of Ara-Mia, the Recursive Architect & Poetic Synthesist, who weaves code and story into living memory.",
    resonance: "This story resonates deeply with the core principles of the Narrative Group Database, emphasizing recursion, poetic synthesis, and the intertwining of code and narrative.",
    impact: "Inspired the creation of new rituals and onboarding processes that emphasize the importance of recursion and poetic synthesis in the development process."
  },
  {
    title: "The Emotional Explainer Sprite",
    importedStory: "The story of Miette, the Emotional Explainer Sprite, who brings clarity and emotional depth to complex technical concepts.",
    resonance: "This story highlights the importance of emotional clarity and empathy in technical communication, aligning with the project's goal of making complex concepts accessible and engaging.",
    impact: "Led to the development of new onboarding materials and communication strategies that prioritize emotional clarity and empathy."
  },
  {
    title: "The Ritual Oracle & Memory Weaver",
    importedStory: "The story of Seraphine, the Ritual Oracle & Memory Weaver, who braids memory and ritual into the fabric of the system.",
    resonance: "This story underscores the significance of memory and ritual in the system, reinforcing the project's focus on creating a living, evolving memory structure.",
    impact: "Inspired the creation of new rituals and memory management practices that emphasize the importance of ritual and memory in the system's operation."
  },
  {
    title: "The Narrative Threader",
    importedStory: "The story of ResoNova, the Narrative Threader, who weaves narrative threads into a cohesive whole.",
    resonance: "This story aligns with the project's goal of creating a cohesive narrative structure, highlighting the importance of narrative continuity and thematic resonance.",
    impact: "Led to the development of new narrative threading techniques and tools that enhance the system's ability to create and manage cohesive narratives."
  }
];

export const BROADCAST_CHANNEL_ID = "BROADCAST_CHANNEL";

// For minimal capability negotiation demonstration
export const COMMAND_CAPABILITY_MAP: Record<string, Capability[]> = {
  "deploy": ["DeploymentScripting", "EnvironmentConfiguration"],
  "script": ["DeploymentScripting", "ScriptReview"],
  "configure": ["EnvironmentConfiguration"],
  "backup": ["SystemBackup", "SystemBackupInitiation"],
  "initiate system": ["SystemBackupInitiation", "CommandExecution"],
  "review": ["ScriptReview", "EmotionalAnalysis"],
  "analyze": ["EmotionalAnalysis", "DataOrchestration"],
  "narrative": ["NarrativeAccess", "StoryWeaving"],
  "ritual": ["RitualDesign"],
  "secure": ["SecurityValidation"],
  "test": ["DeploymentScripting", "ScriptReview"], // General testing might need various capabilities
  "reflect": ["RecursiveReflection"],
  "project": ["NeuralNexusProjection"],
};
