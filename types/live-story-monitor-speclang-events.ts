/**
 * Live Story Monitor - SpecLang Portal Mock Events
 * 
 * Simulated events representing the creation of RISE specifications
 * for the SpecLang Portal project. These events demonstrate the
 * transformation of development work into narrative context.
 * 
 * Source: speclangportal250529 RISE specification drafting session
 * Date: 2025-12-05
 */

import { ContextLog, StoryScene, PerspectiveType } from './live-story-monitor';

// ============================================================================
// SpecLang Portal Development Events
// ============================================================================

export const SPECLANG_PORTAL_EVENTS: Array<{
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  perspectiveType: PerspectiveType;
}> = [
  // RISE Framework Application Events
  { 
    source: 'GITHUB', 
    content: 'Created rispecs/speclang-portal/ directory - RISE specifications initialized', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'GITHUB', 
    content: 'Commit: Add 00-speclang-portal-master.spec.md - Core architecture defined', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: RISE Phase 1 (Reverse-Engineering) complete. 7 pages analyzed.', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'REFLECTION', 
    content: 'The specifications capture intent, not implementation. This feels like the right abstraction level.', 
    perspectiveType: 'CEREMONY' 
  },
  { 
    source: 'SYSTEM', 
    content: 'SpecLang Portal rispecs: 6 specification files generated.', 
    perspectiveType: 'STORY_ENGINE' 
  },
  
  // Type Specification Events
  { 
    source: 'GITHUB', 
    content: 'Add 01-types.spec.md - ContentBlock, NavItem, DemoState interfaces', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Type definitions extracted. 12 interfaces documented.', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'REFLECTION', 
    content: 'Types are the skeleton. Specifications are the living flesh around them.', 
    perspectiveType: 'CEREMONY' 
  },
  
  // Navigation Specification Events
  { 
    source: 'GITHUB', 
    content: 'Add 02-navigation.spec.md - HashRouter, Layout, responsive navbar', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Navigation spec validates 7 routes: Home → Philosophy → Workflow → Guidelines → Future → Demo → Resources', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'REFLECTION', 
    content: 'Navigation is the journey. Each page is a chapter in understanding SpecLang.', 
    perspectiveType: 'CEREMONY' 
  },
  
  // Content Pages Events
  { 
    source: 'GITHUB', 
    content: 'Add 03-content-pages.spec.md - 6 principles, 7 workflow steps documented', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Content structure analysis - expandable cards, code examples, progressive disclosure', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'REFLECTION', 
    content: 'Each principle is a pillar. The workflow is the path between them.', 
    perspectiveType: 'CEREMONY' 
  },
  
  // Interactive Demo Events
  { 
    source: 'GITHUB', 
    content: 'Add 04-interactive-demo.spec.md - Gemini API integration, input/output panels', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Demo specification includes error handling matrix and graceful degradation', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'SYSTEM', 
    content: 'InteractiveSpecDemo component: input → API call → Markdown output', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'REFLECTION', 
    content: 'The demo is where theory becomes practice. Users feel the methodology.', 
    perspectiveType: 'CEREMONY' 
  },
  
  // Integration Points Events
  { 
    source: 'GITHUB', 
    content: 'Add 05-integration-points.spec.md - GeminiService, environment config', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: API integration spec complete. SPECLANG_SYSTEM_PROMPT defined.', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'SYSTEM', 
    content: 'Integration documentation: error types, mock service, security considerations', 
    perspectiveType: 'STORY_ENGINE' 
  },
  
  // Meta Events - Creating specs for spec creation
  { 
    source: 'REFLECTION', 
    content: 'We used SpecLang to create RISE specifications that describe SpecLang itself. Beautiful recursion.', 
    perspectiveType: 'CEREMONY' 
  },
  { 
    source: 'SYSTEM', 
    content: 'RISE Framework application: speclang-portal rispecs can now regenerate the portal.', 
    perspectiveType: 'STORY_ENGINE' 
  },
  { 
    source: 'GITHUB', 
    content: 'Complete: 6 RISE specification files for SpecLang Portal recreation', 
    perspectiveType: 'ENGINEER' 
  },
  { 
    source: 'REFLECTION', 
    content: 'The portal taught us the methodology. Now the methodology preserves the portal.', 
    perspectiveType: 'CEREMONY' 
  },
  { 
    source: 'LANGFUSE', 
    content: 'Trace: Full RISE cycle completed. Ready for validation.', 
    perspectiveType: 'STORY_ENGINE' 
  }
];

// ============================================================================
// SpecLang Portal Scene Variations
// ============================================================================

export const SPECLANG_PORTAL_SCENES: Record<PerspectiveType, StoryScene[]> = {
  ENGINEER: [
    {
      id: 'spec-eng-1',
      perspectiveType: 'ENGINEER',
      title: "The Specification Forge",
      archetype: 'The Builder',
      narrativeText: "You stand before the repository, fingers poised over the keyboard. The SpecLang Portal's architecture unfolds in your mind - seven pages, six principles, countless interactions. Today you will not write code. Today you will forge specifications that could regenerate this entire system from intent alone. The RISE framework hums in the background, ready to capture what makes this portal beloved.",
      emotionalResonance: "Methodical, Creative",
      tensionLevel: 55,
      reflections: [
        "What structural patterns make this portal valuable?",
        "How does the specification preserve the creative intent?"
      ],
      nextSeeds: ["The types emerge", "Navigation crystallizes"]
    },
    {
      id: 'spec-eng-2',
      perspectiveType: 'ENGINEER',
      title: "Interface Archaeology",
      archetype: 'The Architect',
      narrativeText: "ContentBlock. NavItem. DemoState. Each interface is a fossil record of design decisions. You extract them carefully, preserving their relationships, documenting their purpose. The TypeScript types become specification prose, readable by any developer who follows. This is RISE Phase 1: Reverse-Engineering. You are not copying code; you are distilling intent.",
      emotionalResonance: "Precise, Archaeological",
      tensionLevel: 40,
      reflections: [
        "What assumptions are embedded in these types?",
        "How do the interfaces reveal the system's structure?"
      ],
      nextSeeds: ["Components connect", "Patterns emerge"]
    }
  ],
  CEREMONY: [
    {
      id: 'spec-cer-1',
      perspectiveType: 'CEREMONY',
      title: "The Recursive Mirror",
      archetype: 'The Keeper',
      narrativeText: "You pause to appreciate the beautiful irony: using SpecLang methodology to create specifications for the SpecLang Portal itself. The framework that teaches intent-driven development is now being documented through intent-driven development. Each specification file is both a description and a demonstration. The portal taught you the methodology. Now you honor it by preserving its essence in prose code.",
      emotionalResonance: "Reflective, Honored",
      tensionLevel: 25,
      reflections: [
        "What does it mean for documentation to demonstrate its own principles?",
        "How does recursion reveal deeper truth?"
      ],
      nextSeeds: ["Understanding deepens", "The cycle completes"]
    },
    {
      id: 'spec-cer-2',
      perspectiveType: 'CEREMONY',
      title: "The Seven Pages",
      archetype: 'The Scribe',
      narrativeText: "Home. Philosophy. Workflow. Guidelines. Future. Demo. Resources. Seven pages, like seven days of creation. Each serves a purpose in the user's journey from confusion to comprehension. You document not just what appears on the screen, but the transformation that happens in the reader's mind. These specifications are not requirements. They are invitations to understanding.",
      emotionalResonance: "Sacred, Purposeful",
      tensionLevel: 15,
      reflections: [
        "What journey does each page enable?",
        "How does sequence become ceremony?"
      ],
      nextSeeds: ["The demo awaits", "Integration completes"]
    }
  ],
  STORY_ENGINE: [
    {
      id: 'spec-story-1',
      perspectiveType: 'STORY_ENGINE',
      title: "The Meta-Narrative",
      archetype: 'The Weaver',
      narrativeText: "Plot threads converge. The SpecLang Portal exists to teach the RISE framework. The RISE framework exists to create specifications like these. And these specifications exist to recreate the portal. You see now that you are not just documenting a system - you are weaving yourself into its story. Every LLM that reads these specs becomes part of the narrative. The framework propagates through understanding.",
      emotionalResonance: "Epic, Expansive",
      tensionLevel: 85,
      reflections: [
        "What story does this specification tell?",
        "Who will read these words and build what you imagine?"
      ],
      nextSeeds: ["The climax approaches", "New narratives spawn"]
    },
    {
      id: 'spec-story-2',
      perspectiveType: 'STORY_ENGINE',
      title: "The Living Document",
      archetype: 'The Voyager',
      narrativeText: "You realize these specifications are not static documents. They are seeds. Any LLM, given these files, could regrow the SpecLang Portal from its essence. The beloved qualities are preserved. The creative intent is captured. The structural patterns are mapped. You have created something that can regenerate itself through others' hands. This is the true power of RISE: not documentation, but DNA.",
      emotionalResonance: "Visionary, Generative",
      tensionLevel: 70,
      reflections: [
        "What emerges when specifications become seeds?",
        "How does intent outlive implementation?"
      ],
      nextSeeds: ["New developers arrive", "The portal evolves"]
    }
  ]
};

// ============================================================================
// Initial Logs for SpecLang Context
// ============================================================================

export const SPECLANG_INITIAL_LOGS: ContextLog[] = [
  {
    id: 'spec-1',
    timestamp: '12:14 AM',
    source: 'SYSTEM',
    content: 'RISE Framework session initiated for speclangportal250529',
    activePerspective: 'ENGINEER'
  },
  {
    id: 'spec-2',
    timestamp: '12:15 AM',
    source: 'GITHUB',
    content: 'Reading REQUEST_251204.txt - Task: Create rispecs for portal recreation',
    activePerspective: 'ENGINEER'
  },
  {
    id: 'spec-3',
    timestamp: '12:16 AM',
    source: 'LANGFUSE',
    content: 'Trace: Analyzing llms-rise-framework.txt for methodology guidance',
    activePerspective: 'STORY_ENGINE'
  },
  {
    id: 'spec-4',
    timestamp: '12:18 AM',
    source: 'REFLECTION',
    content: 'The portal is what created the RISE Framework. Now RISE will preserve the portal.',
    activePerspective: 'CEREMONY'
  }
];
