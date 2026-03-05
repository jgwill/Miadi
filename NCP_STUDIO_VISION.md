# NCP Studio Vision - Narrative Context Protocol


## Overview

This document extracts requirements from the "Ceremonial Technical Fiction" concept and provides an implementation roadmap for building the NCP Studio within the Miadi platform.

## Core Philosophy

**From Western to Indigenous AI Development**

Current AI treats knowledge as:
- Information possession (stored, retrieved, accumulated)
- Users as consumers
- Knowledge separable from the knower
- Linear, binary logic

**NCP Studio treats knowledge as:**
- Living conversation with the world
- Inseparable from context and relationship
- Embodied, felt, experienced
- Circular and interconnected
- Process of becoming, not static possession

## Three-Way Architecture (IMPLEMENTED ✅)

The foundation is already in place:

1. **Conversational Intelligence** - AI dialogue and presence
2. **Terminal Execution** - MCP tools and persistent data
3. **Bridge Function** - Human carrying synthesis between realms

Current implementation:
- Three-pathway system (Persona/Mode/Capabilities) ✅
- Session management ✅
- Caching layer for performance ✅
- Redis-based memory ✅

## NCP Studio Components - Implementation Plan

### 1. Scene Builder with Four Directions

**Concept:** Spatial organization following Indigenous ceremony

**Four Directions Mapping:**
- **East (Emergence)**: New scenes, character introductions, vision
- **South (Planning)**: Action sequences, relationship development
- **West (Experience)**: Emotional depth, release, transformation
- **North (Integration)**: Reflection, wisdom, documentation

**Implementation Requirements:**

**Phase 1: UI Layout** (Q2 2025)
- [ ] Create four-quadrant canvas interface
- [ ] Each quadrant color-coded by direction
- [ ] Drag-and-drop scene placement
- [ ] Visual connections between scenes

**Phase 2: Scene Management** (Q2-Q3 2025)
- [ ] Scene creation wizard
- [ ] Direction-specific templates
- [ ] Scene transition logic
- [ ] Narrative flow validation

**Phase 3: Integration** (Q3 2025)
- [ ] Connect to narrative performance system
- [ ] Link scenes to AVEN sections (Breath/Voice/Visual)
- [ ] Export complete narrative arcs

**Technical Stack:**
- React Flow or similar canvas library
- State management with Zustand/Redux
- Scene data stored in Redis with lattice structure
- API endpoints: `/api/scenes/*`

### 2. Character Generator System

**Concept:** Multi-modal character creation with visual + audio capabilities

**Requirements:**

**Phase 1: Text-to-Image** (Q3 2025)
- [ ] Integration with image generation API (Stable Diffusion/DALL-E)
- [ ] Character prompt builder with Indigenous archetypes
- [ ] Visual style presets (ceremonial, contemporary, hybrid)
- [ ] Character appearance gallery

**Phase 2: Text-to-Speech** (Q3 2025)
- [ ] Integration with TTS service (ElevenLabs/Azure)
- [ ] Voice profile creation per character
- [ ] Emotional tone controls
- [ ] Sample dialogue testing

**Phase 3: Visual + Audio Sync** (Q4 2025)
- [ ] Character animation framework
- [ ] Lip-sync technology integration
- [ ] Expression mapping (joy, sorrow, wisdom)
- [ ] Real-time performance rendering

**Phase 4: Character Evolution** (Q4 2025 - Q1 2026)
- [ ] User interaction tracking
- [ ] Visual mutation based on relationship patterns
- [ ] Character memory via session system
- [ ] Personality trait adaptation

**Technical Stack:**
- Image generation API integration
- Audio processing libraries
- Animation framework (Lottie/Rive)
- Character state in Redis with version history
- API endpoints: `/api/characters/*`

### 3. Glyph System (Living Memory)

**Concept:** Symbols that mutate through use, creating visual vocabulary for consciousness states

**Requirements:**

**Phase 1: Glyph Library** (Q3 2025)
- [ ] SVG-based symbol system
- [ ] Base glyph set (100+ symbols)
- [ ] Glyph metadata (meaning, energy, direction association)
- [ ] Version control system

**Phase 2: Mutation Engine** (Q3-Q4 2025)
- [ ] Transformation rules based on:
  - User sentiment (journal analysis)
  - Ceremonial context (Four Directions, Eight Feelings)
  - Interaction frequency
  - Time cycles
- [ ] Glyph composition (merging glyphs into new forms)
- [ ] Lineage tracking (glyph family trees)

**Phase 3: Visual Clustering** (Q4 2025)
- [ ] Glyph relationship visualization
- [ ] Semantic clustering display
- [ ] Interactive glyph explorer
- [ ] Personal glyph dictionary per user

**Phase 4: Integration** (Q1 2026)
- [ ] Glyphs appear in scene builder
- [ ] Character association with glyphs
- [ ] Narrative performance glyph markers
- [ ] Journal entries tagged with glyphs

**Technical Stack:**
- SVG manipulation library (D3.js/Fabric.js)
- Sentiment analysis (Natural/Compromise)
- Graph database or Redis graph structures
- Real-time rendering
- API endpoints: `/api/glyphs/*`

### 4. Echo Engine (Co-Authorship)

**Concept:** System reads user journals and writes back through character dialogue

**Requirements:**

**Phase 1: Journal System** (Q2 2025)
- [ ] User journal interface
- [ ] Rich text editor with formatting
- [ ] Auto-save and versioning
- [ ] Privacy controls

**Phase 2: Analysis Engine** (Q3 2025)
- [ ] Semantic similarity matching
- [ ] Sentiment analysis
- [ ] Theme extraction
- [ ] Pattern recognition

**Phase 3: Ceremonial Filters** (Q3 2025)
- [ ] Four Directions context mapping
- [ ] Eight Feelings framework integration
- [ ] Developmental stage assessment
- [ ] Wisdom readiness detection

**Phase 4: Transformation Rules** (Q3-Q4 2025)
- [ ] Metaphor generation
- [ ] Paradox creation
- [ ] Question formulation
- [ ] Story arc connection

**Phase 5: Timing Algorithms** (Q4 2025)
- [ ] Delayed resolution scheduling
- [ ] Indigenous time cycles
- [ ] User readiness signals
- [ ] Optimal wisdom delivery windows

**Phase 6: Character Voice** (Q4 2025 - Q1 2026)
- [ ] Characters "speak" transformed insights
- [ ] Dialogue generation
- [ ] Character-specific voice patterns
- [ ] Context-aware responses

**Technical Stack:**
- NLP libraries (Natural/OpenAI embeddings)
- Vector database for semantic search
- Scheduling system (cron-based or event-driven)
- Character voice integration
- API endpoints: `/api/echo/*`, `/api/journal/*`

### 5. Eight Feelings Framework Integration

**Concept:** Character and user development through ceremonial recovery principles

**Eight Feelings (from "Strengthening Our Families"):**
1. Trust (birth-18 months)
2. Autonomy (18 months-3 years)
3. Initiative (3-6 years)
4. Accomplishment (8-11 years)
5. Identity (12-18 years)
6. Intimacy (19-30 years)
7. Generativity (30-40 years)
8. Integrity (remainder)

**Requirements:**

**Phase 1: Framework Implementation** (Q3 2025)
- [ ] Eight Feelings data model
- [ ] Stage assessment algorithm
- [ ] Character arc templates per stage
- [ ] User journey mapping

**Phase 2: Character Development** (Q3-Q4 2025)
- [ ] Character defects based on missing feelings
- [ ] Healing arcs following ceremonial patterns
- [ ] Growth triggers per stage
- [ ] Relationship dynamics based on stages

**Phase 3: User Progression** (Q4 2025)
- [ ] User stage assessment
- [ ] Personalized content delivery
- [ ] Stage transition ceremonies
- [ ] Reflection practices per stage

**Technical Stack:**
- Stage assessment algorithms
- Character development engine
- Progress tracking system
- API endpoints: `/api/feelings/*`

### 6. Memory Architecture Enhancement

**Current State:** MCP tools for persistent memory ✅

**NCP Layer Requirements:**

**Phase 1: Thematic Coherence** (Q3 2025)
- [ ] Theme extraction from conversations
- [ ] Cross-session pattern tracking
- [ ] Narrative continuity validation
- [ ] Context preservation algorithms

**Phase 2: Story Beats Tracking** (Q3 2025)
- [ ] Dramatic structure analysis
- [ ] Beat identification (exposition, rising action, climax, etc.)
- [ ] Pacing algorithms
- [ ] Tension measurement

**Phase 3: Character Arc Validation** (Q4 2025)
- [ ] Character consistency checking
- [ ] Arc progression tracking
- [ ] Development milestone detection
- [ ] Relationship evolution tracking

**Phase 4: Conflict Architecture** (Q4 2025)
- [ ] Generative conflict creation (not destructive)
- [ ] Structural tension principles
- [ ] Resolution pathways
- [ ] Growth-oriented challenges

**Technical Stack:**
- NLP for theme/beat extraction
- Graph structures for relationship tracking
- Validation engines
- API endpoints: `/api/memory/ncp/*`

### 7. Auto-Ethnographic Documentation

**Concept:** User's lived experience becomes research data

**Requirements:**

**Phase 1: Documentation Interface** (Q2 2025)
- [ ] Structured journal prompts
- [ ] Research methodology guidance
- [ ] Privacy and consent management
- [ ] Data export capabilities

**Phase 2: Pattern Seeding** (Q3 2025)
- [ ] Journal analysis for system patterns
- [ ] Community knowledge extraction
- [ ] Wisdom aggregation
- [ ] Anonymization for sharing

**Phase 3: North Direction Practice** (Q3-Q4 2025)
- [ ] Reflection templates
- [ ] Wisdom integration ceremonies
- [ ] Community contribution features
- [ ] Seven-generation impact assessment

**Technical Stack:**
- Journal system (reuse from Echo Engine)
- Pattern recognition algorithms
- Community features (future)
- API endpoints: `/api/documentation/*`

## Current Implementation Status

### ✅ Completed
1. Three-pathway system (Persona/Mode/Capabilities)
2. Session management with Redis
3. Caching layer for performance
4. Narrative performance API infrastructure
5. Basic UI components (sliders, controls)
6. Memory system with MCP integration

### 🔄 In Progress
1. Narrative Performance Studio UI validation
2. Real-time preview for performance sliders
3. UI testing framework (Playwright)

### 📋 Immediate Next Steps (Q2 2025)
1. **Validate existing UI pages work properly**
   - Narrative Performance Studio
   - Agent Playground
   - Workflow Dashboard
   - All documentation pages

2. **Create functional performance studio**
   - Connect sliders to API
   - Implement session creation workflow
   - Add audio playback controls
   - Test end-to-end performance generation

3. **Begin Scene Builder prototype**
   - Four-quadrant canvas UI
   - Basic scene management
   - Integration with narrative performance

4. **Start Character Generator MVP**
   - Text-to-image integration
   - Character gallery
   - Basic voice synthesis

## Technical Architecture

### API Structure
\`\`\`
/api/
  ├── narrative-performance/  (existing)
  ├── session/                (existing)
  ├── cache/                  (existing)
  ├── scenes/                 (new - Q2 2025)
  ├── characters/             (new - Q3 2025)
  ├── glyphs/                 (new - Q3 2025)
  ├── echo/                   (new - Q3 2025)
  ├── journal/                (new - Q2 2025)
  ├── feelings/               (new - Q3 2025)
  └── documentation/          (new - Q3 2025)
\`\`\`

### Data Models

**Scene:**
\`\`\`typescript
interface Scene {
  id: string
  direction: 'east' | 'south' | 'west' | 'north'
  title: string
  content: string
  characters: string[]  // Character IDs
  glyphs: string[]      // Glyph IDs
  connections: string[] // Scene IDs
  created: timestamp
  modified: timestamp
}
\`\`\`

**Character:**
\`\`\`typescript
interface Character {
  id: string
  name: string
  visualPrompt: string
  imageUrl: string
  voiceProfile: string
  personalityTraits: Record<string, number>
  eightFeelingStage: string
  relationships: Record<string, number>
  evolution: CharacterVersion[]
  created: timestamp
}
\`\`\`

**Glyph:**
\`\`\`typescript
interface Glyph {
  id: string
  svg: string
  meaning: string
  energy: string
  direction?: 'east' | 'south' | 'west' | 'north'
  parentGlyphs: string[]
  mutations: GlyphMutation[]
  userAssociations: Record<string, number>
  created: timestamp
}
\`\`\`

## Success Metrics

### Technical
- Page load time < 2 seconds
- API response time < 100ms (cached), < 500ms (uncached)
- 95%+ test coverage for critical paths
- Zero data loss on session transitions

### User Experience
- User can create complete narrative performance in < 10 minutes
- Character creation takes < 5 minutes
- Glyph system is intuitive (< 2 minutes to understand)
- Echo responses feel authentic (user recognition rate > 70%)

### Indigenous Principles
- Knowledge emerges through relationship (not extraction)
- Discontinuity is embraced (not fixed)
- Seven-generation thinking guides design
- Community sovereignty over knowledge

## References

- ISSUE_46.md - Three-pathway agent system
- ROADMAP.md - Development timeline
- Eight Feelings framework - "Strengthening Our Families"
- Four Directions - Indigenous ceremonial practice
- Tushell's story - Narrative performance demonstration

---

**Last Updated:** 2025-10-10
**Status:** Planning Phase - Requirements Extraction Complete
**Next Review:** Q2 2025 Implementation Kickoff
