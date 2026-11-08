/**
 * Live Story Monitor - Mock Data
 * 
 * Scene variations and stream messages for demonstration.
 * Now includes real webhook event patterns based on actual ETL logs.
 */

import { StoryScene, ContextLog, PerspectiveType, WebhookEventType } from './live-story-monitor';

// ============================================================================
// Initial Logs (Based on real webhook events from logs.miadi.log)
// ============================================================================

export const INITIAL_LOGS: ContextLog[] = [
  {
    id: 'init-1',
    timestamp: '4:58 PM',
    source: 'GITHUB',
    content: '🚀 Push: jgwill/Miadi @ 110-live-story-monitor (6 commits)',
    activePerspective: 'ENGINEER',
    eventType: 'push',
    repository: 'jgwill/Miadi',
    metadata: { branch: '110-live-story-monitor', commits: 6, pusher: 'jgwill' }
  },
  {
    id: 'init-2',
    timestamp: '5:00 PM',
    source: 'SYSTEM',
    content: 'Narrative lattice initialized. Webhook stream connected.',
    activePerspective: 'STORY_ENGINE'
  },
  {
    id: 'init-3',
    timestamp: '5:05 PM',
    source: 'GITHUB',
    content: '📋 Issue #131 opened: "251216" on jgwill/Miadi',
    activePerspective: 'ENGINEER',
    eventType: 'issue',
    repository: 'jgwill/Miadi',
    metadata: { issueNumber: 131, issueTitle: '251216', action: 'opened' }
  }
];

// ============================================================================
// Stream Messages (Based on real webhook events)
// ============================================================================

export const STREAM_MESSAGES: Array<{
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  perspectiveType: PerspectiveType;
  eventType?: WebhookEventType;
  repository?: string;
  metadata?: ContextLog['metadata'];
}> = [
  // Push events
  { 
    source: 'GITHUB', 
    content: '🚀 Push: jgwill/Miadi @ 110-live-story-monitor (2 commits)', 
    perspectiveType: 'ENGINEER',
    eventType: 'push',
    repository: 'jgwill/Miadi',
    metadata: { branch: '110-live-story-monitor', commits: 2, pusher: 'jgwill' }
  },
  { 
    source: 'GITHUB', 
    content: '🚀 Push: miadisabelle/AetherialProject @ main (1 commit)', 
    perspectiveType: 'ENGINEER',
    eventType: 'push',
    repository: 'miadisabelle/AetherialProject',
    metadata: { branch: 'main', commits: 1, pusher: 'miadisabelle' }
  },
  { 
    source: 'GITHUB', 
    content: '🚀 Push: jgwill/src @ main - "sync:llms"', 
    perspectiveType: 'ENGINEER',
    eventType: 'push',
    repository: 'jgwill/src',
    metadata: { branch: 'main', commits: 1, pusher: 'jgwill' }
  },
  // Issue events
  { 
    source: 'GITHUB', 
    content: '📋 Issue #130 opened: "rispecs.prototypes" on jgwill/Miadi', 
    perspectiveType: 'CEREMONY',
    eventType: 'issue',
    repository: 'jgwill/Miadi',
    metadata: { issueNumber: 130, issueTitle: 'rispecs.prototypes', action: 'opened' }
  },
  { 
    source: 'GITHUB', 
    content: '📋 Issue #36 opened: "fork-34-narrative-weaver-mcp" on miadisabelle/AetherialProject', 
    perspectiveType: 'CEREMONY',
    eventType: 'issue',
    repository: 'miadisabelle/AetherialProject',
    metadata: { issueNumber: 36, issueTitle: 'fork-34-narrative-weaver-mcp', action: 'opened' }
  },
  { 
    source: 'GITHUB', 
    content: '📋 Issue #123 closed: "🐛 sub_issues webhook hook receiving #0"', 
    perspectiveType: 'CEREMONY',
    eventType: 'issue',
    repository: 'jgwill/Miadi',
    metadata: { issueNumber: 123, action: 'closed' }
  },
  // Issue comment events
  { 
    source: 'GITHUB', 
    content: '💬 Comment on #111 by vercel[bot]: deployment updated', 
    perspectiveType: 'ENGINEER',
    eventType: 'issue_comment',
    repository: 'jgwill/Miadi',
    metadata: { issueNumber: 111, author: 'vercel[bot]', action: 'edited' }
  },
  { 
    source: 'GITHUB', 
    content: '💬 Comment on #119 by jgwill: "@avadisabelle, next step..."', 
    perspectiveType: 'CEREMONY',
    eventType: 'issue_comment',
    repository: 'jgwill/Miadi',
    metadata: { issueNumber: 119, author: 'jgwill', action: 'created' }
  },
  // Sub-issue events
  { 
    source: 'GITHUB', 
    content: '🔗 Sub-issue: #73 added to parent #72 on miadisabelle/Etuaptmumk-RSM', 
    perspectiveType: 'STORY_ENGINE',
    eventType: 'sub_issues',
    repository: 'miadisabelle/Etuaptmumk-RSM',
    metadata: { parentIssue: 72, subIssue: 73, action: 'sub_issue_added' }
  },
  { 
    source: 'GITHUB', 
    content: '🔗 Parent #1 linked to sub-issue #2 on miadisabelle/...Chronicles-Presentation', 
    perspectiveType: 'STORY_ENGINE',
    eventType: 'sub_issues',
    repository: 'miadisabelle/97e1e1b9-ce3f-42c5-9945-e719eefb5338--002-Miadi-Chronicles-Presentation',
    metadata: { parentIssue: 1, subIssue: 2, action: 'parent_issue_added' }
  },
  // Pull request events
  { 
    source: 'GITHUB', 
    content: '🔀 PR #111 updated on jgwill/Miadi: "110-live-story-monitor"', 
    perspectiveType: 'ENGINEER',
    eventType: 'pull_request',
    repository: 'jgwill/Miadi',
    metadata: { prNumber: 111 }
  },
  // System/Langfuse events
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Story generation completed in 1.2s', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Agent persona switch from Mia to Miette', 
    perspectiveType: 'CEREMONY' 
  },
  { 
    source: 'SYSTEM', 
    content: 'ETL: webhook.queue.pushed - event stored to Redis', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Hook executed: push hook completed successfully', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Memory spiral descent to depth 3 complete.', 
    perspectiveType: 'STORY_ENGINE' 
  },
  // Reflections  
  { 
    source: 'REFLECTION', 
    content: 'Walking through the park, watching leaves fall like commits to main.', 
    perspectiveType: 'CEREMONY' 
  },
  { 
    source: 'REFLECTION', 
    content: 'The code wants to breathe. Maybe step back and listen.', 
    perspectiveType: 'CEREMONY' 
  },
  // New repository webhook events
  { 
    source: 'GITHUB', 
    content: '🌊 New repo webhook: miadisabelle/97e1e1b9...Miadi-Chronicles-Presentation', 
    perspectiveType: 'STORY_ENGINE',
    eventType: 'ping',
    repository: 'miadisabelle/97e1e1b9-ce3f-42c5-9945-e719eefb5338--002-Miadi-Chronicles-Presentation'
  }
];

// ============================================================================
// Scene Variations
// ============================================================================

export const SCENE_VARIATIONS: Record<PerspectiveType, StoryScene[]> = {
  ENGINEER: [
    {
      id: 'eng-1',
      perspectiveType: 'ENGINEER',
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
      perspectiveType: 'ENGINEER',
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
      perspectiveType: 'CEREMONY',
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
      perspectiveType: 'CEREMONY',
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
      perspectiveType: 'STORY_ENGINE',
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
      perspectiveType: 'STORY_ENGINE',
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
