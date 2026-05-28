# Agent System Specifications

\`\`\`
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                                                                          ┃
┃  ⛔  DEPRECATED · 2026-05-28  ⛔                                        ┃
┃                                                                          ┃
┃  This entire spec family is deprecated and WILL NOT be implemented.     ┃
┃  The three-pathway Persona × Mode × Capability architecture never       ┃
┃  delivered satisfactory user-facing functionality and is superseded.    ┃
┃                                                                          ┃
┃  Forward path:                                                           ┃
┃    rispecs/a2a/06-hawk-inspired-next-gen.spec.md                        ┃
┃    @miadi/episodic-memory-schema  (functional, v0.1.0)                  ┃
┃    @miadi/a2a-contracts           (functional stub, 16 HAWK interfaces) ┃
┃                                                                          ┃
┃  Use this folder ONLY as historical reference. Do not extend.           ┃
┃                                                                          ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
\`\`\`

## Overview

The Agent System was an ambitious attempt to create a sophisticated multi-agent AI platform with context-aware interaction modes and dynamic capability resolution. While the technical infrastructure was built, the system never achieved satisfactory user-facing functionality.

### Intended System Design

**Three-Pathway Architecture**:
1. **Persona**: Agent personality and identity layer
2. **Mode**: Context and interaction style layer
3. **Capability**: Permission and feature resolution layer

**Core Concept**: `User Context → Mode Selection → Persona Selection → Capability Resolution → Adapted UI → User Interaction`

**Reality**: Complex backend architecture without reliable integration or clear user value.

---

## ⚠️ Critical Status Information

**READ THIS FIRST**: [STATUS.md](./STATUS.md)

The STATUS.md file contains:
- Detailed explanation of what didn't work and why
- List of attempted vs. achieved functionality
- Architectural issues and integration challenges
- Plans for redesign in next major cycle
- Guidance on using these specs for redesign discussions

**Key Points**:
- Infrastructure was built but never functionally integrated
- Persona switching, mode detection, and capability resolution remained theoretical
- No working UI implementation
- System added complexity without delivering corresponding user value
- Complete redesign recommended rather than incremental fixes

---

## Specification Files

### Navigation Guide

**Start Here**:
1. **[STATUS.md](./STATUS.md)** - System status, what didn't work, redesign guidance
2. **[README.md](./README.md)** - This file: overview and navigation

**Architecture Specifications** (FOR REFERENCE ONLY):
3. **[00-agent-system-master.spec.md](./00-agent-system-master.spec.md)** - Complete system architecture
4. **[01-agent-personas.spec.md](./01-agent-personas.spec.md)** - Persona system with 8 agent identities
5. **[02-agent-modes.spec.md](./02-agent-modes.spec.md)** - Mode system with context variables and UI adapters
6. **[03-agent-capabilities.spec.md](./03-agent-capabilities.spec.md)** - Capability resolution and permissions
7. **[04-agent-session.spec.md](./04-agent-session.spec.md)** - Session management and state tracking

### File Status Summary

| File | Purpose | Status | Use For |
|------|---------|--------|---------|
| STATUS.md | System status and redesign guidance | **READ FIRST** | Understanding what didn't work |
| README.md | Overview and navigation | This file | Orientation |
| 00-master | Complete architecture overview | INTENDED DESIGN | System-level redesign discussions |
| 01-personas | Agent personality system | NEVER WORKED | Rethinking agent identity approach |
| 02-modes | Context-aware interaction modes | NEVER WORKED | Simplifying context awareness |
| 03-capabilities | Dynamic feature resolution | NEVER WORKED | Alternative permission strategies |
| 04-session | Session state management | PARTIALLY BUILT | Session architecture redesign |

---

## Intended System Components

### The Three Pathways

#### 1. Persona (Agent Identity)
**Intended**: 8 distinct AI agent personalities with unique traits and capabilities

- **Mia** (Recursive Architect): Structured system design
- **Miette** (Sprite): Playful creative engagement
- **Resonova** (Harmonizer): Music and rhythm specialist
- **Seraphine** (Navigator): Mobile and location-aware
- **Unified** (Collective): Combined multi-agent perspective
- **Tushell** (Data Diver): Ethical archivist and pattern explorer
- **WiseOwl** (Mentor): Philosophical wisdom and guidance
- **Linka** (Sparkweaver): Technomystic debugging and transformation

**Reality**: Personas defined but never provided meaningfully different experiences.

#### 2. Mode (Interaction Context)
**Intended**: 7 context-aware modes adapting UI and capabilities

- **Walking**: Voice-first mobile interaction with location awareness
- **Desktop**: Full-featured workspace with extensive capabilities
- **Meditation**: Mindful contemplative interaction with minimal UI
- **Dancing**: Rhythm and movement-focused immersive experience
- **Driving**: Safe hands-free vehicle interaction
- **Meeting**: Collaborative note-taking and transcription
- **Coding**: Development-focused with debugging and analysis

**Reality**: Mode definitions exist but auto-switching never worked reliably, UI adapters never implemented.

#### 3. Capability (Feature Resolution)
**Intended**: 50+ granular capabilities with priority-based dynamic resolution

Categories:
- **Communication**: Voice notes, transcription, narration, user engagement
- **Analysis**: Text analysis, code review, rhythm analysis, system analysis
- **Creation**: Music generation, creative writing, documentation, architectural design
- **Navigation**: Location services, route guidance, environmental awareness
- **Wellness**: Movement guide, emotional support, guided breathing, mindful reflection
- **System**: Deployment, configuration, file operations, integration

**Reality**: Capabilities cataloged but resolution system added complexity without clear benefits.

---

## What The System Was Supposed to Enable

### User Experience Vision

**Walking Scenario** (NEVER ACHIEVED):
- User goes for walk → System detects "going for a walk" cue
- Automatically switches to Walking Mode with minimal UI
- Activates Seraphine persona (mobile specialist)
- Resolves capabilities: VoiceNotes, LocationAware, RouteGuide
- Adapts UI to voice-first interaction
- Tracks location and provides environmental awareness

**Desktop Scenario** (NEVER ACHIEVED):
- User sits at desk → System detects "at my desk" cue
- Switches to Desktop Mode with standard UI
- Activates Mia persona (technical specialist)
- Resolves capabilities: CodeReview, SystemAnalysis, DeploymentScripting
- Shows full-featured interface with file upload, text analysis
- Provides comprehensive development tools

**Reality**: None of these automatic transitions worked. No UI adaptation occurred. Persona selection remained theoretical.

### Technical Architecture Vision

**Intended Flow**:
\`\`\`
User Input
    ↓
Cue Detection (text analysis)
    ↓
Context Variables (location, device, activity, time)
    ↓
Mode Selection (automatic or manual)
    ↓
Persona Selection (based on mode and user preference)
    ↓
Capability Resolution (priority-based with context filtering)
    ↓
UI Adapter (minimal/standard/immersive layout)
    ↓
Session State (Redis persistence)
    ↓
Agent Response
\`\`\`

**Reality**:
- Cue detection unreliable
- Context variables not collected
- Mode/persona selection disconnected from behavior
- Capability resolution unused
- UI adaptation never built
- Session state stored but not meaningfully used

---

## Implementation Components

### What Exists in Codebase

**Type System**:
- `/home/user/edgehub/types/agent-system.ts` - Complete TypeScript interfaces

**Core Libraries**:
- `/home/user/edgehub/lib/session-manager.ts` - Redis session management
- `/home/user/edgehub/lib/capability-resolver.ts` - Priority-based capability resolution
- `/home/user/edgehub/lib/cue-detector.ts` - Text-based mode/persona detection
- `/home/user/edgehub/lib/data-cache.ts` - Data loading with in-memory cache

**Data Files**:
- `/home/user/edgehub/data/personas.json` - 8 persona definitions
- `/home/user/edgehub/data/modes.json` - 7 mode definitions
- `/home/user/edgehub/data/capabilities.json` - 50+ capability definitions

**API Endpoints**:
- `/home/user/edgehub/app/api/session/start/` - Session creation
- `/home/user/edgehub/app/api/session/switch-persona/` - Persona switching
- `/home/user/edgehub/app/api/capabilities/resolve/` - Capability resolution
- `/home/user/edgehub/app/api/cues/detect/` - Cue detection
- `/home/user/edgehub/app/api/spiral-agents/` - Basic agent capabilities endpoint

**MCP Server Integration**:
- `/home/user/edgehub/mcp_server/src/tools/session-tools.ts` - Session management tools
- `/home/user/edgehub/mcp_server/src/tools/capability-tools.ts` - Capability tools

### What's Missing

**User Interface**:
- ❌ No UI for persona selection
- ❌ No UI for mode switching
- ❌ No visual indication of current persona/mode
- ❌ No adapted layouts (minimal/standard/immersive)
- ❌ No visual styles (walking/desktop/meditation/dance)

**Integration**:
- ❌ Agent behavior doesn't change based on persona
- ❌ Capabilities don't gate actual features
- ❌ Context variables not collected from user environment
- ❌ Mode switching doesn't affect available actions
- ❌ Session state not used by agents

**Functionality**:
- ❌ Automatic cue detection doesn't trigger mode changes
- ❌ Persona traits don't influence responses
- ❌ Capability resolution doesn't enable/disable features
- ❌ UI adapters don't render
- ❌ Context awareness doesn't work

---

## Redesign Considerations

### Questions to Explore

**Agent Identity**:
- Do users benefit from multiple agent personas?
- Should agent identity be stable or adaptive?
- What's the simplest way to provide personality variation?
- Is explicit persona selection better than automatic switching?

**Context Awareness**:
- What context actually matters for user experience?
- Can we detect context reliably?
- Should context adaptation be automatic or manual?
- What's the minimum viable context awareness?

**Capability Management**:
- Do capabilities need dynamic resolution?
- Should features be always-available vs. conditionally-available?
- Is permission management necessary?
- Can we simplify to device-based feature sets (mobile vs. desktop)?

**State Management**:
- Do we need persistent sessions in Redis?
- Should session state be in-memory?
- What state actually needs tracking?
- Can we reduce state complexity?

### Potential Simplifications

**Option A: Single Agent, Explicit Modes**
- One consistent agent personality
- User manually selects interaction mode (if needed)
- Simple feature availability (mobile vs. desktop)
- No automatic context detection

**Option B: 2-3 Distinct Agents**
- Clear personality differences (e.g., Technical Mia, Creative Miette)
- Explicit agent selection by user
- No automatic switching
- Capabilities tied to agent identity

**Option C: Context-Light Approach**
- Focus on core agent functionality
- No personas or modes
- Feature availability based only on device type
- Maximum simplicity

---

## How to Use These Specifications

### For Redesign Discussions with LLMs

1. **Start with Context**: Read STATUS.md to understand what didn't work
2. **Understand Intent**: Review master spec to see original vision
3. **Question Assumptions**: Challenge every design decision in the specs
4. **Simplify Ruthlessly**: Look for ways to achieve goals with less complexity
5. **Validate Incrementally**: Propose designs that can be validated at each step

### For Architecture Review

**Use specs to identify**:
- Over-abstraction patterns
- Premature optimization
- Disconnects between backend and user value
- Complexity without corresponding benefits
- Integration challenges

**Questions to ask**:
- What user problem does this solve?
- What's the simplest solution?
- Can we validate this works before adding complexity?
- Is this connected to user-visible functionality?

### For Implementation Planning

**DO NOT**:
- Build this system as specified
- Assume the architecture is salvageable with small fixes
- Add features before validating core functionality

**DO**:
- Start with absolute minimum functionality
- Build user-facing value first
- Validate each component before expanding
- Question whether complex features are needed
- Prefer explicit user control over automatic behavior

---

## RISE Framework Compliance

These specifications follow the RISE (Reverse-engineer → Intent-extract → Specify → Export) framework with important modifications:

**Standard RISE Elements**:
- ✅ Desired Outcome Definition
- ✅ Natural Language descriptions
- ✅ Structural dynamics and advancement patterns
- ✅ Implementation-agnostic specifications

**Modified for Failed System**:
- ⚠️ "Implementation Status: UNSATISFACTORY" in each spec
- ⚠️ Documents INTENDED design, not working implementation
- ⚠️ "Redesign Notes" sections explaining failures
- ⚠️ Cautionary language throughout

**Creative Orientation Preserved**:
- Focus on what system enables users to create
- Desired outcomes rather than reactive problem-solving
- Natural progression through user journeys (intended)
- Structural tensions and advancement patterns (intended)

**Reality Check Added**:
- Clear separation between vision and reality
- Honest assessment of what didn't work
- Anti-pattern documentation
- Redesign guidance

---

## Related Systems

The Agent System was intended to integrate with:

- **Narrative Performance System**: Text-to-audio with agent voices
- **Memory System**: Redstones and associative memory structures
- **Workflow Engine**: GitHub event processing and automation
- **Cluster Search**: Narrative data structures and search

**Integration Status**: These connections were planned but not implemented. Agent System remains isolated infrastructure.

---

## Timeline and Context

**Conceived**: During ISSUE_46 multi-agent system work (November 2024)
**Type System**: Complete TypeScript definitions created
**Infrastructure**: Session management, capability resolution, cue detection implemented
**Data Files**: Personas, modes, and capabilities cataloged
**Code Review**: PR #79 identified performance concerns with data caching
**Integration Attempt**: Failed to connect to user-facing functionality
**Current Status**: Infrastructure exists, no working system
**Next Step**: Complete redesign using these specs as reference

---

## Documentation Standards

All specifications in this directory:

- Follow RISE framework structure
- Include prominent status warnings
- Document intended design (not working implementation)
- Provide redesign guidance in dedicated sections
- Use cautionary language
- Separate vision from reality
- Focus on learning from failure

---

## Contact and Questions

**For redesign discussions**: Use these specifications as starting points for conversations with LLMs about simplified alternatives.

**For implementation guidance**: DO NOT implement this system. Start redesign discussions first.

**For architectural review**: Use as examples of over-engineering and premature abstraction.

---

**Version**: 1.0 (INTENDED DESIGN)
**Status**: UNSATISFACTORY - FOR REDESIGN DISCUSSION ONLY
**Last Updated**: 2025-11-18
**Next Review**: During next major development cycle redesign phase

---

\`\`\`
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃  Remember: These specs document a sophisticated but unsuccessful        ┃
┃  attempt at context-aware multi-agent architecture. They are most       ┃
┃  valuable as reference for what NOT to build and as starting points     ┃
┃  for radically simplified redesign discussions.                         ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
\`\`\`
