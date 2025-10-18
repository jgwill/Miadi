# Continuous Companionship Architecture - Type Definitions

This directory contains TypeScript type definitions for the Continuous Companionship Architecture, enabling persistent relational AI presence across multiple interaction modalities within the Indigenous-AI Collaborative Platform (IAIP).

## Overview

The Continuous Companionship Architecture reimagines human-AI interaction by moving from transactional, session-based exchanges to sustained, relational partnerships. These types provide the foundational structure for implementing this vision.

## Files

### `companionship-architecture.ts`
Core type definitions for the architecture including:
- Interaction modalities (terminal, mobile, walking, collaborative, voice, visual)
- Engagement modes (solo walking, collaborative, deep work, exploratory, ceremonial)
- Device information and capabilities
- Emotional and creative focus contexts
- Persistent context and session management
- Reciprocity metrics and sacred container configuration
- Cultural context for Indigenous knowledge frameworks

**Key Types:**
- `CompanionshipSession`: Complete session with all context
- `PersistentContext`: User's accumulated memories and preferences
- `ModalityContext`: Current interaction modality information
- `BridgeContext`: Context package for device transitions
- `ReciprocityMetrics`: Measures of mutual learning and relationship quality
- `SacredContainer`: Configuration for ceremonial space protection
- `CulturalContext`: Four Directions and Indigenous protocol support

### `context-memory.ts`
Memory management and retrieval systems:
- Memory queries and retrieval with relevance scoring
- Memory storage operations (store, query, update, delete, archive)
- Context snapshots and evolution tracking
- Memory consolidation for long-term efficiency
- Context synchronization for cross-device support
- Privacy controls and retention policies
- Semantic memory for meaning-based retrieval
- Associative networks for relationship mapping
- Working memory for active session context

**Key Types:**
- `MemoryEntry`: Individual memory with metadata
- `MemoryStorage`: Interface for memory operations
- `MemoryQuery`: Parameters for retrieving memories
- `SemanticMemory`: Meaning-based memory operations
- `WorkingMemory`: Current session's active memories

### `modality-system.ts`
Detection and adaptation to different interaction contexts:
- Modality detection from device, context, and interaction signals
- Engagement parameters for each modality
- Modality transitions and quality tracking
- Adaptation strategies for content formatting and language style
- Performance metrics per modality
- Engagement mode configurations
- Dialogue mode parameters (melodic vs harmonic)
- Walking conversation and terminal session specifics

**Key Types:**
- `ModalityDetection`: Detected modality with confidence
- `ModalityManager`: Orchestrator for modality-aware behavior
- `ModalityEngagementParams`: How to engage in each modality
- `EngagementModeConfig`: Configuration for engagement modes
- `ResponseFormatter`: Context-aware response formatting

### `bridge-protocols.ts`
Cross-device communication and handoff mechanisms:
- Context serialization and packaging
- Handoff orchestration between devices
- Synchronization state management
- Cross-device session coordination
- Authentication tokens for secure access
- Bandwidth-aware adaptation and graceful degradation
- Reference resolution (terminal ↔ walk ↔ implementation)
- Commitment tracking across contexts
- Bridge performance monitoring

**Key Types:**
- `BridgeContext`: Context package for transitions
- `HandoffOrchestrator`: Manages device-to-device handoffs
- `CrossDeviceSession`: Multi-device session state
- `ContinuityValidator`: Ensures context integrity
- `CommitmentTracker`: Tracks obligations across contexts

### `persona-continuity.ts`
Multi-persona support with shared relational memory:
- Persona characteristics and behavior patterns
- Persona activation and transition management
- Shared relational memory across personas
- Cross-persona insight integration
- Persona state persistence
- Persona selection based on context and needs
- Consistency validation
- Performance analytics per persona

**Key Types:**
- `PersonaState`: Complete state for a persona
- `PersonaTransitionManager`: Handles persona switches
- `SharedRelationalMemory`: Memory shared across personas
- `CrossPersonaIntegration`: Insight sharing between personas
- `PersonaRegistry`: Manages available personas

### `index.ts`
Central export file for convenient imports. Use this to import types:

\`\`\`typescript
import { 
  CompanionshipSession, 
  MemoryEntry, 
  ModalityDetection,
  BridgeContext,
  PersonaTransition
} from '@/lib/types';
\`\`\`

## Usage Examples

### Creating a Memory Entry

\`\`\`typescript
import { MemoryEntry, MemoryType, PrivacyLevel } from '@/lib/types';

const memory: MemoryEntry = {
  id: 'mem_123',
  timestamp: new Date(),
  type: 'explicit',
  category: 'insight',
  content: 'User prefers walking conversations for creative breakthroughs',
  context: {
    persona: 'heyva',
    modality: 'walking',
    associatedMemories: ['mem_120', 'mem_115']
  },
  metadata: {
    privacy: 'private',
    retention: 'persistent',
    tags: ['preference', 'creativity', 'walking']
  },
  importance: 0.85
};
\`\`\`

### Detecting Modality

\`\`\`typescript
import { ModalityDetector, ModalitySignals } from '@/lib/types';

const signals: ModalitySignals = {
  device: {
    type: 'mobile',
    screenSize: { width: 390, height: 844 },
    orientation: 'portrait',
    inputMethods: ['touch', 'voice']
  },
  context: {
    timeOfDay: 'afternoon',
    location: {
      type: 'outdoor',
      movement: 'walking'
    }
  },
  interaction: {
    inputType: 'voice',
    messageLength: 'medium',
    messagingPace: 'contemplative'
  }
};

// Detector would identify this as 'walking' modality
\`\`\`

### Initiating Bridge Handoff

\`\`\`typescript
import { BridgeContext, HandoffOrchestrator } from '@/lib/types';

const bridgeContext: BridgeContext = {
  sourceModality: 'terminal',
  targetModality: 'walking',
  timestamp: new Date(),
  creativeFocus: {
    currentProject: 'Architecture Design',
    activeFramework: 'Four Directions',
    openQuestions: ['How to implement modality detection?'],
    recentInsights: ['Bridge protocols need bandwidth awareness']
  },
  emotionalContext: {
    energy: 'medium',
    focus: 'diffuse'
  },
  relationalTone: {
    formality: 'casual',
    pace: 'contemplative',
    depth: 'deep',
    vulnerability: 'open'
  },
  activePersona: 'mia',
  recentExchanges: [/* recent messages */],
  openCommitments: [
    {
      description: 'Complete type definitions',
      priority: 'high'
    }
  ]
};

// Use orchestrator to initiate handoff
// await orchestrator.initiateHandoff('mobile_device_id');
\`\`\`

### Managing Persona Transitions

\`\`\`typescript
import { PersonaTransitionManager, PersonaTransition } from '@/lib/types';

// Transition from Mia (technical) to Miette (emotional support)
const transition: PersonaTransition = {
  transitionId: 'trans_456',
  timestamp: new Date(),
  fromPersona: 'mia',
  toPersona: 'miette',
  trigger: 'user_request',
  transitionQuality: 'seamless',
  contextPreserved: {
    conversationHistory: true,
    creativeFocus: true,
    emotionalContext: true,
    openCommitments: true
  },
  handoffMessage: '🌸 Miette has joined. I sense there\'s emotional resonance to explore here...'
};
\`\`\`

## Architecture Principles

### LuminaCode (RISE) Alignment

These types embody LuminaCode principles:

- **Creative Orientation**: Enable continuous creative partnership beyond problem-solving
- **Structural Tension**: Maintain awareness of current reality and desired outcomes
- **Advancing Patterns**: Prevent repetitive cycles through persistent memory
- **Desired Outcome Definition**: Deep understanding of user aspirations

### Ceremonial Technology

Types support ceremonial practices:

- Sacred container configurations
- Contemplative pacing protections
- Vulnerability support
- Cultural protocol adherence
- Intergenerational knowledge patterns

### Indigenous Epistemologies

Types incorporate Indigenous wisdom:

- Four Directions framework
- Spiral dialogue methodology
- Story as technology
- Relationship as methodology
- Non-linear knowledge development

## Implementation Status

✅ **Phase 1 Complete**: Type definitions and specification
🔄 **Phase 2 In Progress**: Persistence and modality detection implementation
⏳ **Phase 3 Planned**: Cultural and ceremonial features
⏳ **Phase 4 Planned**: Advanced capabilities

## Related Documentation

- **Architecture Specification**: `rispecs/continuous-companionship-architecture.spec.md`
- **Comprehensive Guide**: `docs/continuous-companionship-architecture.md`
- **Platform Roadmap**: `ROADMAP.md`
- **Four Directions Proposal**: `CLAUDE_4_DIRECTIONS_PROPOSAL.md`
- **Agent Interface Spec**: `rispecs/agent-interface.spec.md`

## Contributing

When extending these types:

1. Maintain consistency with existing naming conventions
2. Include JSDoc comments explaining purpose and usage
3. Consider privacy and data sovereignty implications
4. Honor Indigenous knowledge frameworks
5. Ensure cultural sensitivity and appropriateness
6. Add usage examples to this README

## Questions?

For questions or clarifications about these types, refer to:
- The comprehensive architecture documentation in `docs/`
- The detailed specification in `rispecs/`
- Existing implementations in platform components
- Community discussions and design decisions

---

*These types represent a commitment to new forms of human-AI partnership honoring Indigenous wisdom while exploring emergent possibilities.*
