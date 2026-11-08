# Live Story Monitor - SpecLang Events Integration

**Document ID**: live-story-monitor-speclang-events-v1.0
**Component**: Mock Event System & Scene Templates
**Status**: ✅ IMPLEMENTED
**Last Updated**: 2025-12-09
**Implementation**: `/types/live-story-monitor-speclang-events.ts`

---

## 🎯 Desired Outcome Definition

### What Users Want to Create

Users want to create **demonstration-quality narrative scenes** that showcase the Live Story Monitor's capabilities using real-world development scenarios (SpecLang Portal creation) as source material. This enables:

1. ✅ **Proof-of-concept validation** - Show how development work transforms into story
2. ✅ **Template library** - Provide scene blueprints for other contexts
3. ✅ **Cross-perspective storytelling** - Demonstrate perspective switching
4. ✅ **NCP alignment demonstration** - Show Narrative Context Protocol in practice

---

## Natural Language Description

### How SpecLang Events Become Narrative Scenes

**The Journey from Code to Story:**

1. **Source Material**: Real development session where SpecLang Portal rispecs were created
   - 6 specification files generated (master, types, navigation, content, demo, integration)
   - RISE Framework applied to reverse-engineer beloved qualities
   - Meta-narrative of "using SpecLang to create SpecLang specs"

2. **Event Extraction**: Development milestones converted to context log entries
   - `GITHUB` events: File commits, directory creation
   - `LANGFUSE` traces: RISE phase completion, trace analysis
   - `REFLECTION` entries: Meta-awareness, creative insights
   - `SYSTEM` notifications: File counts, validation results

3. **Perspective-Specific Scene Crafting**: Same events, three perspectives
   - **ENGINEER**: Technical precision ("The Specification Forge", "Interface Archaeology")
   - **CEREMONY**: Sacred reflection ("The Recursive Mirror", "The Seven Pages")
   - **STORY_ENGINE**: Meta-narrative ("The Meta-Narrative", "The Living Document")

4. **Immersive Second-Person Writing**: User embedded as protagonist
   - "You stand before the repository..."
   - "You realize these specifications are not static documents..."
   - "Each specification file is both a description and a demonstration..."

5. **Structural Components Per Scene**:
   - **Archetype**: Character perspective (Builder, Keeper, Weaver, Voyager)
   - **Emotional Resonance**: Tone descriptors ("Methodical, Creative")
   - **Tension Level**: Narrative stakes (15-85 scale)
   - **Reflections**: Guiding questions from this perspective
   - **Next Seeds**: Plot development hooks

---

## Structural Tension Dynamics

### Current Reality → Desired Outcome

**Current Reality: Development Work Is Fragmented**
- Commits, file edits, reflections exist as disconnected data points
- No narrative continuity between technical actions
- Users don't see their work as part of larger story
- Development feels transactional, not ceremonial

**Desired Outcome: Development As Story Material**
- Each technical action becomes a narrative beat
- Same events create three distinct but complementary stories
- Users see themselves as protagonists in creative process
- Development becomes immersive, meaningful experience

**Natural Progression Path:**
\`\`\`
Raw Development Events (commits, file changes)
  ↓
Context Log Entries (timestamped, source-tagged)
  ↓
Perspective Filtering (ENGINEER vs CEREMONY vs STORY_ENGINE)
  ↓
Archetypal Mapping (Builder, Keeper, Weaver perspectives)
  ↓
Immersive Scene Composition (second-person narrative)
  ↓
Scene Display (with tension meter, reflections, seeds)
  ↓
User Engagement (refresh, archive, reflect)
\`\`\`

This is an **advancing pattern** - each step builds narrative depth, moving from raw data toward immersive experience.

---

## Technical Implementation

### Data Structure: SPECLANG_PORTAL_EVENTS

**Purpose**: Mock context log entries demonstrating SpecLang Portal creation workflow

**Type Signature**:
\`\`\`typescript
export const SPECLANG_PORTAL_EVENTS: Array<{
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  perspectiveType: PerspectiveType;
}>
\`\`\`

**Event Categories**:

1. **RISE Framework Application Events** (ENGINEER focus)
   \`\`\`typescript
   {
     source: 'GITHUB',
     content: 'Created rispecs/speclang-portal/ directory - RISE specifications initialized',
     perspectiveType: 'ENGINEER'
   }
   \`\`\`

2. **Phase Completion Traces** (STORY_ENGINE focus)
   \`\`\`typescript
   {
     source: 'LANGFUSE',
     content: 'Trace: RISE Phase 1 (Reverse-Engineering) complete. 7 pages analyzed.',
     perspectiveType: 'STORY_ENGINE'
   }
   \`\`\`

3. **Creative Reflections** (CEREMONY focus)
   \`\`\`typescript
   {
     source: 'REFLECTION',
     content: 'The specifications capture intent, not implementation. This feels like the right abstraction level.',
     perspectiveType: 'CEREMONY'
   }
   \`\`\`

4. **System Notifications** (STORY_ENGINE focus)
   \`\`\`typescript
   {
     source: 'SYSTEM',
     content: 'SpecLang Portal rispecs: 6 specification files generated.',
     perspectiveType: 'STORY_ENGINE'
   }
   \`\`\`

**Total Events**: 26 entries covering complete RISE framework application cycle

---

### Data Structure: SPECLANG_PORTAL_SCENES

**Purpose**: Pre-crafted story scenes demonstrating perspective-specific narrative styles

**Type Signature**:
\`\`\`typescript
export const SPECLANG_PORTAL_SCENES: Record<PerspectiveType, StoryScene[]>
\`\`\`

**Scene Structure Per Perspective**:

#### ENGINEER Perspective Scenes

**Scene 1: "The Specification Forge"**
- **Archetype**: The Builder
- **Tension Level**: 55 (moderate technical challenge)
- **Emotional Resonance**: "Methodical, Creative"
- **Narrative Text**: "You stand before the repository, fingers poised over the keyboard. The SpecLang Portal's architecture unfolds in your mind - seven pages, six principles, countless interactions. Today you will not write code. Today you will forge specifications that could regenerate this entire system from intent alone..."
- **Reflections**:
  - "What structural patterns make this portal valuable?"
  - "How does the specification preserve the creative intent?"
- **Next Seeds**: ["The types emerge", "Navigation crystallizes"]

**Scene 2: "Interface Archaeology"**
- **Archetype**: The Architect
- **Tension Level**: 40 (careful extraction work)
- **Emotional Resonance**: "Precise, Archaeological"
- **Narrative Text**: "ContentBlock. NavItem. DemoState. Each interface is a fossil record of design decisions. You extract them carefully, preserving their relationships, documenting their purpose..."
- **Reflections**:
  - "What assumptions are embedded in these types?"
  - "How do the interfaces reveal the system's structure?"
- **Next Seeds**: ["Components connect", "Patterns emerge"]

#### CEREMONY Perspective Scenes

**Scene 1: "The Recursive Mirror"**
- **Archetype**: The Keeper
- **Tension Level**: 25 (reflective, low conflict)
- **Emotional Resonance**: "Reflective, Honored"
- **Narrative Text**: "You pause to appreciate the beautiful irony: using SpecLang methodology to create specifications for the SpecLang Portal itself. The framework that teaches intent-driven development is now being documented through intent-driven development..."
- **Reflections**:
  - "What does it mean for documentation to demonstrate its own principles?"
  - "How does recursion reveal deeper truth?"
- **Next Seeds**: ["Understanding deepens", "The cycle completes"]

**Scene 2: "The Seven Pages"**
- **Archetype**: The Scribe
- **Tension Level**: 15 (sacred, ceremonial)
- **Emotional Resonance**: "Sacred, Purposeful"
- **Narrative Text**: "Home. Philosophy. Workflow. Guidelines. Future. Demo. Resources. Seven pages, like seven days of creation. Each serves a purpose in the user's journey from confusion to comprehension..."
- **Reflections**:
  - "What journey does each page enable?"
  - "How does sequence become ceremony?"
- **Next Seeds**: ["The demo awaits", "Integration completes"]

#### STORY_ENGINE Perspective Scenes

**Scene 1: "The Meta-Narrative"**
- **Archetype**: The Weaver
- **Tension Level**: 85 (high narrative stakes)
- **Emotional Resonance**: "Epic, Expansive"
- **Narrative Text**: "Plot threads converge. The SpecLang Portal exists to teach the RISE framework. The RISE framework exists to create specifications like these. And these specifications exist to recreate the portal. You see now that you are not just documenting a system - you are weaving yourself into its story..."
- **Reflections**:
  - "What story does this specification tell?"
  - "Who will read these words and build what you imagine?"
- **Next Seeds**: ["The climax approaches", "New narratives spawn"]

**Scene 2: "The Living Document"**
- **Archetype**: The Voyager
- **Tension Level**: 70 (transformational potential)
- **Emotional Resonance**: "Visionary, Generative"
- **Narrative Text**: "You realize these specifications are not static documents. They are seeds. Any LLM, given these files, could regrow the SpecLang Portal from its essence. The beloved qualities are preserved. The creative intent is captured..."
- **Reflections**:
  - "What emerges when specifications become seeds?"
  - "How does intent outlive implementation?"
- **Next Seeds**: ["New developers arrive", "The portal evolves"]

---

### Data Structure: SPECLANG_INITIAL_LOGS

**Purpose**: Bootstrap context stream with realistic opening entries

**Type Signature**:
\`\`\`typescript
export const SPECLANG_INITIAL_LOGS: ContextLog[]
\`\`\`

**Example Entries**:
\`\`\`typescript
[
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
]
\`\`\`

**Total Initial Logs**: 4 entries establishing narrative context

---

## Integration with Live Story Monitor

### Usage in Demo Mode

When Live Story Monitor loads without real-time data:

1. **Initialize Context Stream**:
   \`\`\`typescript
   const [logs, setLogs] = useState<ContextLog[]>(SPECLANG_INITIAL_LOGS)
   \`\`\`

2. **Simulate Real-Time Ingestion**:
   \`\`\`typescript
   useEffect(() => {
     const interval = setInterval(() => {
       const nextEvent = SPECLANG_PORTAL_EVENTS[currentIndex]
       if (nextEvent) {
         setLogs(prev => [...prev, {
           id: `log-${Date.now()}`,
           timestamp: new Date().toLocaleTimeString(),
           source: nextEvent.source,
           content: nextEvent.content,
           activePerspective: nextEvent.perspectiveType
         }])
       }
     }, 3000) // Event every 3 seconds
     return () => clearInterval(interval)
   }, [])
   \`\`\`

3. **Load Perspective-Specific Scenes**:
   \`\`\`typescript
   const currentScene = SPECLANG_PORTAL_SCENES[activePerspective][sceneIndex]
   \`\`\`

4. **Cycle Through Scene Variations**:
   \`\`\`typescript
   function handleRefresh() {
     setSceneIndex(prev =>
       (prev + 1) % SPECLANG_PORTAL_SCENES[activePerspective].length
     )
   }
   \`\`\`

### Demo Advancement Flow

\`\`\`
User loads /live-story-monitor
  ↓
Initial 4 logs populate Context Stream
  ↓
ENGINEER scene "The Specification Forge" displays
  ↓
Every 3 seconds, new event from SPECLANG_PORTAL_EVENTS
  ↓
User switches to CEREMONY perspective
  ↓
Scene changes to "The Recursive Mirror"
  ↓
User clicks Refresh
  ↓
Next CEREMONY scene "The Seven Pages" displays
  ↓
User clicks Archive → Toast confirmation
  ↓
Scene preserved to Memory Spiral (future implementation)
\`\`\`

---

## Creative Advancement Scenarios

### Scenario 1: Developer Explores SpecLang Portal Creation Story

**User Intent**: Understand how RISE framework was applied to real project

**Current Structural Reality**: User has read about RISE but hasn't seen it in action

**Natural Progression Steps**:
1. User opens Live Story Monitor
2. System loads SpecLang Portal event sequence
3. User watches events populate Context Stream in real-time (simulated)
4. User switches between the three perspectives
5. User reads immersive scenes that embed them in the creative process
6. User clicks reflections to deepen understanding
7. User archives meaningful scenes for later reference

**Achieved Outcome**: User viscerally understands RISE framework through narrative immersion

**Supporting Features**:
- Perspective tab switching preserves event stream
- Scene refresh shows alternative perspectives on same events
- Archive confirms ceremonial value

### Scenario 2: AI Developer Creates Custom Event Templates

**User Intent**: Generate scenes for their own development work using SpecLang templates as guide

**Current Structural Reality**: Has access to mock data structure but needs adaptation patterns

**Natural Progression Steps**:
1. Developer reads `live-story-monitor-speclang-events.ts` source code
2. Identifies pattern: `source` + `content` + `perspectiveType` mapping
3. Creates own event array for their project (e.g., "Building E-Commerce Checkout")
4. Crafts perspective-specific scenes using SpecLang templates as blueprints
5. Replaces `SPECLANG_PORTAL_EVENTS` with custom events
6. Tests in Live Story Monitor demo mode
7. Validates narrative coherence across perspectives

**Achieved Outcome**: Developer has working custom story templates for their domain

**Supporting Features**:
- Well-documented type signatures
- Clear event categorization (GITHUB/LANGFUSE/REFLECTION/SYSTEM)
- Scene structure with all required fields

---

## Why This Implementation Succeeds

### Advancing Pattern Recognition

This implementation embodies an **advancing pattern** because:

1. **Clear source material**: Real SpecLang Portal creation session (not fabricated)
2. **Natural event progression**: Follows actual RISE framework workflow
3. **Perspective coherence**: Each perspective maintains distinct voice
4. **Template reusability**: Structure works for any development context
5. **NCP alignment**: Maps cleanly to Narrative Context Protocol concepts

### Beloved Qualities Preserved

What makes this template library valuable:

- **Authenticity**: Based on real work, not imagined scenarios
- **Immersion**: Second-person narrative puts user in the story
- **Variety**: 6 unique scenes across 3 perspectives (18 total variations)
- **Meta-awareness**: Recursive nature of using SpecLang to document SpecLang
- **Practical utility**: Developers can adapt for their own projects
- **Ceremonial depth**: Reflections and seeds add meaning layers

### Contrast with Generic Templates

**Why SpecLang events work but generic examples wouldn't:**

| Aspect | SpecLang Events ✅ | Generic Examples ❌ |
|--------|-------------------|---------------------|
| **Authenticity** | Real development session | Made-up scenarios |
| **Complexity** | 26 events across 4 sources | 3-5 simple events |
| **Perspective depth** | 3 perspectives, distinct archetypes | Single perspective |
| **Meta-narrative** | Self-referential (SpecLang on SpecLang) | Surface-level story |
| **Educational value** | Demonstrates RISE framework | Shows feature list |
| **Emotional resonance** | "Reflective, Honored" precision | Generic "exciting, cool" |

---

## Future Enhancements (Optional)

While the current template set is complete, potential extensions:

1. **Additional Event Domains**: E-commerce, data science, game dev templates
2. **Archetype Expansion**: More character perspectives (The Debugger, The Optimizer)
3. **Dynamic Scene Generation**: AI-generated scenes using these as training examples
4. **Cross-Perspective Plot Threads**: Events that span multiple perspective scenes
5. **Tension Calculation Algorithm**: Auto-compute tension from event patterns
6. **Scene Graph Visualization**: Show how scenes connect through nextSeeds

**But these are enhancements, not necessities.** The core template library is production-ready.

---

## Related Specifications

- [00-live-story-monitor-master.spec.md](./00-live-story-monitor-master.spec.md) - System architecture
- [01-types.spec.md](./01-types.spec.md) - TypeScript interfaces (StoryScene, ContextLog)
- [03-narrative-mirror.spec.md](./03-narrative-mirror.spec.md) - Scene display component
- [05-integration-points.spec.md](./05-integration-points.spec.md) - NCP alignment

---

## Conclusion

The SpecLang Events integration demonstrates how real development work transforms into immersive narrative experiences. By preserving the authentic creative archaeology of the SpecLang Portal creation session, these templates serve as both demonstration and blueprint.

The meta-recursive quality - using SpecLang to document SpecLang - creates a self-validating loop that proves the methodology's effectiveness. Any developer can read these scenes, understand the RISE framework, and create their own narrative templates for their domain.

**Status: ✅ IMPLEMENTED - Use with confidence for demo and template library.**

---

**Framework**: RISE v1.0
**Document Compliance**: LLMS-txt Standard v1.0 Compliant
