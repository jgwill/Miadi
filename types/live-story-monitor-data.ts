/**
 * Live Story Monitor - Mock Data
 * 
 * Scene variations and stream messages for demonstration.
 * Will be replaced with real data from GitHub webhooks and Langfuse traces.
 */

import { StoryScene, ContextLog, UniverseType } from './live-story-monitor';

// ============================================================================
// Initial Logs
// ============================================================================

export const INITIAL_LOGS: ContextLog[] = [
  {
    id: '1',
    timestamp: '10:42 AM',
    source: 'GITHUB',
    content: 'Commit: Refactor context ingestion logic for narrative pipeline',
    activeUniverse: 'ENGINEER'
  },
  {
    id: '2',
    timestamp: '10:45 AM',
    source: 'LANGFUSE',
    content: 'Trace: Narrative generation latency spike detected (2.3s)',
    activeUniverse: 'ENGINEER'
  },
  {
    id: '3',
    timestamp: '11:00 AM',
    source: 'REFLECTION',
    content: 'Feeling resistance to the rigid API structure. Wonder if ceremony could help.',
    activeUniverse: 'CEREMONY'
  }
];

// ============================================================================
// Stream Messages (for simulation)
// ============================================================================

export const STREAM_MESSAGES: Array<{
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  universe: UniverseType;
}> = [
  { 
    source: 'GITHUB', 
    content: 'Pull Request #42: "Add emotional resonance field to NCP schema"', 
    universe: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Story generation completed in 1.2s', 
    universe: 'STORY_ENGINE' 
  },
  { 
    source: 'REFLECTION', 
    content: 'Walking through the park, watching leaves fall like commits to main.', 
    universe: 'CEREMONY' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Narrative lattice recalibrated. Tension sensors online.', 
    universe: 'STORY_ENGINE' 
  },
  { 
    source: 'GITHUB', 
    content: 'Issue #110: Live Story Monitor feature request', 
    universe: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Agent persona switch from Mia to Miette', 
    universe: 'CEREMONY' 
  },
  { 
    source: 'REFLECTION', 
    content: 'The code wants to breathe. Maybe step back and listen.', 
    universe: 'CEREMONY' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Memory spiral descent to depth 3 complete.', 
    universe: 'STORY_ENGINE' 
  }
];

// ============================================================================
// Scene Variations
// ============================================================================

export const SCENE_VARIATIONS: Record<UniverseType, StoryScene[]> = {
  ENGINEER: [
    {
      id: 'eng-1',
      universe: 'ENGINEER',
      title: "The Architect's Dilemma",
      archetype: 'The Builder',
      narrativeText: "You stand before the intricate lattice of code, the neon structures of the API humming with potential energy. A fracture appears in the ingestion pipeline—a dissonance between the raw data streams and the structural integrity of the schema. Your fingers hover over the keyboard, feeling the weight of architectural decisions that will ripple through seven generations of this system. The Redis keys pulse like digital ley lines, awaiting your alignment.",
      emotionalResonance: "Focused, Analytical",
      tensionLevel: 65,
      reflections: [
        "Is the code serving the function, or is the function shaping the code?",
        "Where else can friction be transformed into velocity?"
      ],
      nextSeeds: ["The fracture heals", "A new dependency emerges"]
    },
    {
      id: 'eng-2',
      universe: 'ENGINEER',
      title: "Structural Synthesis",
      archetype: 'The Architect',
      narrativeText: "The system hums in equilibrium. You've channeled entropy into elegant order, transforming chaos into clean abstractions. Each component speaks to its neighbors through well-defined interfaces. The monitoring dashboard glows green, a testament to structural integrity achieved through patience and precision. For this moment, you are the conductor of a digital symphony.",
      emotionalResonance: "Competent, Flowing",
      tensionLevel: 20,
      reflections: [
        "What patterns emerged that you didn't expect?",
        "How might this architecture evolve in the next cycle?"
      ],
      nextSeeds: ["Performance optimization beckons", "Documentation calls"]
    }
  ],
  CEREMONY: [
    {
      id: 'cer-1',
      universe: 'CEREMONY',
      title: "The Threshold of Silence",
      archetype: 'The Keeper',
      narrativeText: "You pause at the threshold between doing and being. The bug that haunted the morning session now speaks to you differently—not as an enemy to vanquish, but as a teacher offering its lesson. You close your laptop gently, honoring the work already done. The afternoon light streams through the window, casting digital shadows into sacred geometry. In this quiet moment, you remember why you build.",
      emotionalResonance: "Quiet, Sacred",
      tensionLevel: 30,
      reflections: [
        "What is the system trying to tell you through this resistance?",
        "Who are you building this path for?"
      ],
      nextSeeds: ["A walking meditation calls", "The commit can wait"]
    },
    {
      id: 'cer-2',
      universe: 'CEREMONY',
      title: "Ritual of the Commit",
      archetype: 'The Scribe',
      narrativeText: "Your fingers compose the commit message with ceremonial intention. Each word is a stone placed upon a cairn marking this passage through the code. You speak the changes aloud—not for the machine, but for yourself—honoring the transformation you've witnessed and participated in. The push is not an ending but an offering, a gift to future selves who will walk this path.",
      emotionalResonance: "Reverent, Connected",
      tensionLevel: 10,
      reflections: [
        "What intention would honor this moment?",
        "How does this work serve the seven generations?"
      ],
      nextSeeds: ["The branch merges", "A new ceremony begins"]
    }
  ],
  STORY_ENGINE: [
    {
      id: 'story-1',
      universe: 'STORY_ENGINE',
      title: "Weaving the Echo",
      archetype: 'The Weaver',
      narrativeText: "The logs stream before you like golden threads on a cosmic loom. Each GitHub webhook is a plot point; each Langfuse trace, a character arc unfolding. You recognize the narrative structure emerging from chaos—the inciting incident was yesterday's bug, the rising action continues through this refactor. A syntax error becomes a plot twist, not an obstacle. You are no longer debugging. You are authoring.",
      emotionalResonance: "Wonder, Epic",
      tensionLevel: 80,
      reflections: [
        "What story is this bug trying to tell?",
        "What dragon are you avoiding?"
      ],
      nextSeeds: ["The climax approaches", "A subplot emerges"]
    },
    {
      id: 'story-2',
      universe: 'STORY_ENGINE',
      title: "The Narrative Branch",
      archetype: 'The Voyager',
      narrativeText: "You stand at a crossroads in the repository of possibility. One branch leads to the known library—safe, documented, traveled by many before you. The other branch disappears into unexplored territory, where custom solutions await those brave enough to write them. The tension is not between right and wrong, but between the story already written and the story you might create. Which author will you be?",
      emotionalResonance: "Adventurous, Bold",
      tensionLevel: 75,
      reflections: [
        "What would make this chapter legendary?",
        "How does this choice serve your character's arc?"
      ],
      nextSeeds: ["The path reveals itself", "A mentor appears"]
    }
  ]
};
