# ⚠️ AGENT SYSTEM STATUS ⚠️

## CRITICAL DISCLAIMER

**THIS SYSTEM NEVER WORKED SATISFACTORILY**

This directory contains specifications for the intended design of the Agent System, NOT documentation of a working system. These specifications serve as reference material for future redesign discussions with LLMs in the next major development cycle.

---

## Implementation Status: UNSATISFACTORY

### What Was Attempted

The agent system was designed as a sophisticated three-pathway architecture:

1. **Persona System**: 8 distinct AI agent personalities with unique traits and capabilities
   - Mia (Recursive Architect)
   - Miette (Playful Creative)
   - Resonova (Music/Rhythm Harmonizer)
   - Seraphine (Mobile Navigator)
   - Unified (Collective Perspective)
   - Tushell (Data Diver)
   - WiseOwl (Holographic Mentor)
   - Linka (Sparkweaver)

2. **Mode System**: 7 context-aware interaction modes
   - Walking, Desktop, Meditation, Dancing, Driving, Meeting, Coding
   - Each with unique UI adapters and capability sets
   - Automatic mode switching via cue detection

3. **Capability System**: 50+ granular capabilities
   - Priority-based resolution
   - Context-aware filtering
   - Permission management
   - Category organization

### What Was Built

**Infrastructure Components**:
- ✅ Complete TypeScript type system (`types/agent-system.ts`)
- ✅ Redis-backed SessionManager with TTL (`lib/session-manager.ts`)
- ✅ CapabilityResolver with priority system (`lib/capability-resolver.ts`)
- ✅ CueDetector for text-based mode switching (`lib/cue-detector.ts`)
- ✅ Data cache layer for personas/modes/capabilities (`lib/data-cache.ts`)
- ✅ JSON data files for personas, modes, and capabilities (`data/*.json`)
- ✅ API endpoints for session management (`app/api/session/`, `app/api/capabilities/`, `app/api/cues/`)
- ⚠️ Basic spiral-agents capabilities endpoint (`app/api/spiral-agents/agents/capabilities/`)

**Integration Status**:
- ❌ No working UI implementation
- ❌ Persona switching never functionally integrated
- ❌ Mode switching never reliably worked
- ❌ Capability resolution not connected to actual agent behaviors
- ❌ Context detection remained theoretical
- ❌ UI adapters never implemented
- ❌ Voice integration incomplete
- ❌ No actual multi-agent coordination
- ❌ **NEW (Issue #103)**: MCP execution via web portal - Claude CLI subprocess hangs indefinitely (see `05-agent-mcp-execution.spec.md`)

### Why It Didn't Work

**Architectural Issues**:
1. **Overengineered Abstraction**: The three-pathway system added complexity without delivering corresponding value
2. **Context Detection Failure**: Cue triggers and context variables couldn't reliably determine user intent
3. **State Management Confusion**: Session state in Redis disconnected from actual agent behavior
4. **Capability Resolution Overhead**: Priority-based resolution added latency without clear benefits
5. **UI/Backend Mismatch**: No clear bridge between sophisticated backend architecture and user-facing functionality

**Integration Challenges**:
1. **Persona Identity Crisis**: Multiple agent personalities without distinct behaviors felt arbitrary
2. **Mode Switching Fragility**: Auto-switching based on text cues created unexpected transitions
3. **Missing Feedback Loops**: No way to verify if mode/persona switches achieved desired outcomes
4. **Capability Gap**: Defined capabilities (e.g., "MusicGeneration", "MovementGuide") without implementation
5. **Redis Dependency**: Session persistence in Redis added deployment complexity

**User Experience Problems**:
1. **Opacity**: Users couldn't understand what persona/mode they were in or why
2. **Unpredictability**: Mode auto-switching felt random rather than helpful
3. **No Clear Value**: Different personas didn't provide meaningfully different experiences
4. **Complexity**: System required explaining rather than being intuitively useful

### What Never Materialized

**Intended Features That Failed**:
- Context-aware UI adaptation (minimal/standard/immersive layouts)
- Visual styles matching modes (walking/desktop/meditation/dance)
- Smooth persona transitions with personality continuity
- Location-based capability enhancement
- Device-aware feature availability
- Time-of-day contextual adjustments
- Multi-agent collaboration workflows
- Progressive capability disclosure

**Expected Benefits That Didn't Emerge**:
- Natural conversation flow across contexts
- Seamless mobile-to-desktop transitions
- Personalized agent personalities
- Intelligent feature suggestions
- Reduced cognitive load through context awareness
- Enhanced user engagement through persona diversity

---

## Redesign: The Adequate Agent Builder (2026-03)

Previous cycle asked "what should we build?" — this cycle asks "what 6 pillars make an agent actually run?"

Informed by LangSmith Agent Builder surface analysis and honest assessment of what works vs. what doesn't.

### The 6 Pillars

#### 🔧 Pillar 1: Tool Connection (cross-interface)
**Status**: ⚠️  Foundation exists as standalone Express server | Not deployed remotely
**Current**: `mcp_server/src/index-remote.ts` — Express + StreamableHTTPServerTransport, 107 tools registered, port 3330 local only
**Reality**: `app/api/mcp/route.ts` never worked / removed. The MCP Remote lives in `mcp_server/` as a standalone Express server, NOT inside the Next.js app.
**Tension**: Server works locally but is not deployed anywhere. Cannot be consumed by Claude.ai, Cursor, or any remote MCP client.
**Desired**: Agents created here accessible in ANY interface (CLI, web, mobile, third-party)
**Target domains**:
- `https://mcp.sanctuaireagentique.com` — hosted MCP Remote for Miadi
- `https://miadi.sanctuaireagentique.com` — platform demo (funding demonstration, 1-2 months)
- `https://mcp.tushell.com` — KINSHIP: when tushellplatform gets MCP Remote working, trigger implementation here
**Assets**:
- `mcp_server/src/index-remote.ts` — 765-line Express MCP Remote (the real thing)
- `mcp_server/src/index.ts` — local stdio MCP server
- `mcp_server/scripts/start-remote.sh` — ngrok tunnel script (dev workaround)
- `miadi-code/` — CLI agent with 119 passing tests, prompt decomposition
- `mcp_server/REMOTE_MCP_TRANSFORMATION_GUIDE.md` — guide for remote deployment
**Spec needed**: `rispecs/agent-builder/06-mcp-remote-deployment.spec.md`

##### Cross-Perspective KINSHIP (Pillar 1)
- **`jgwill/StorytellingPlatformBlueprint2510`** — rispecs to refactor main workflows (TODO: connect repo)
- **`jgwill/tushellplatform`** → `https://tushell.com` (Vercel) — conceptually inspired by Blueprint, recently upgraded
- Pattern: when `mcp.tushell.com` achieves working remote MCP, trigger same implementation in Miadi
- All `miadi-action-trigger-*` packages developed here, consumed internally, published for community/sibling projects


#### ⏰ Pillar 2: Trigger Configuration
**Status**: ❌ 1 of 4 trigger types | Needs 3 new
**Current**: GitHub webhooks → Redis → hook scripts (working)
**Missing triggers**:
- `miadi-action-trigger-cronjob` — cron/schedule-based (QSTASH exists but broken)
- `miadi-action-trigger-email` — Gmail/email trigger (see `llms/imported/llms-langchain.txt` OAuth patterns)
- `miadi-action-trigger-messaging` — Slack/messaging trigger
**Assets**:
- `.github-hooks/` — working webhook ETL pipeline (pattern to replicate)
- `app/api/workflow/webhook/` — existing webhook processing
- `lib/a2a-message-broker.ts` — Redis message queue (A2A, not scheduling)
**Spec needed**: `rispecs/agent-builder/07-trigger-configuration.spec.md`

#### 🧠 Pillar 3: Memory Persistence
**Status**: ✅ Strong | Needs structured layer
**Current**: Redis KV (working), Spiral descent (working), pattern search (working)
**Tension**: All memory is key-value — no relational/structured data model
**Desired**: `miadi-data-store` — Postgres for structured/relational data, Redis for caching
**Assets**:
- `lib/memory.ts` — Redis memory operations
- `app/api/memory/` — memory API endpoints
- `rispecs/memory-spiral/Memory_Spiral_Architecture.spec.md` — spiral memory spec
- `rispecs/RAG_Vector_Store.spec.md` — vector search spec (unimplemented)
**Spec needed**: `rispecs/agent-builder/08-miadi-data-store.spec.md`

#### 📈 Pillar 4: Observability
**Status**: ⚠️ Partial — A2A tracer functional, no Langfuse backend yet
**Current**: `lib/a2a-tracer.ts` provides structured trace logging to file; no dashboard
**Desired**: Debug, monitor, audit every agent step — Langfuse-aligned
**Guidance**:
- `llms/imported/llms-langfuse.txt` — open-source LLM observability platform
- `llms/imported/llms-langchain.txt` — LangSmith deployment/listener patterns
- `lib/a2a-tracer.ts` — existing trace primitives (initializeTrace, logAgentStart, logAgentComplete)
**Key insight**: `a2a-tracer.ts` has the right primitives — needs Langfuse as the backend
**Spec needed**: `rispecs/agent-builder/09-observability.spec.md`

#### 🌐 Pillar 5: Cross-Modality Sharing
**Status**: ❌ Zero (not just workspace — modalities)
**Current**: `data/modes.json` (7 modes), `data/capabilities.json` (50+ capabilities) — all dead config
**Tension**: "Sharing" isn't just "give team access" — it's "agent works across walking/desktop/meditation/driving/meeting/coding modalities"
**Previous attempt**: Mode auto-switching via cue detection → failed (unpredictable, opaque)
**Desired**: Explicit mode selection by user, capabilities follow mode, agent persists across contexts
**Assets**:
- `data/modes.json` — 7 interaction modes with UI adapters
- `data/capabilities.json` — 50+ capabilities with ceremonial phase alignment
- `lib/session-manager.ts` — Redis-backed session (exists but disconnected)
- `lib/capability-resolver.ts` — priority resolution (exists but unused)
**Spec needed**: `rispecs/agent-builder/10-cross-modality-sharing.spec.md`

#### 🤝 Pillar 6: Team of Agents (A2A)
**Status**: ✅ Working — API routes operational, message broker + tracer functional
**Current**: Full REST API for send/receive/read/clear + health check + demo flow
**Clarification**: A2A ≠ Schedule Runner. A2A = team coordination. QSTASH = scheduling (Pillar 2).
**Assets**:
- `lib/a2a-message-broker.ts` — sendMessage, getMessages, markMessageAsRead, clearMessages
- `lib/a2a-tracer.ts` — traceId-correlated logging (init, start, complete, send, receive)
- `app/api/a2a/message/route.ts` — POST send message
- `app/api/a2a/messages/route.ts` — GET receive / PATCH mark read / DELETE clear
- `app/api/a2a/health/route.ts` — GET health check
- `app/api/a2a-test/route.ts` — POST demo flow (simulated agents)
- `app/docs/kids/agent-playground/page.tsx` — animated A2A flow visualization
- `llms/llms-miadi-a2a-llm-guide.md` — LLM agent guide for A2A usage
- `llms/llms-miadi-a2a-human-guide.md` — Developer guide for A2A setup/extension
- `A2A_QUICK_START.md` — Practical quickstart
- `ARCHITECTURE_A2A_UNIFIED_VISION.md` — Architecture vision
**Next**: Replace `simulateAgentExecution()` with real agent calls, integrate newsessionuuid handoff
**Spec needed**: `rispecs/agent-builder/11-a2a-team-of-agents.spec.md`
**Updated**: 2026-03-03 (Issue #186)

### Build Order (structural tension priority)

\`\`\`
Pillar 4 (Observability)  ──→  Without this, we can't see what any other pillar does
Pillar 2 (Triggers)       ──→  Without this, agents only respond to GitHub
Pillar 1 (Tool Portable)  ──→  Without this, agents locked to one interface
Pillar 3 (Data Store)     ──→  Foundation for structured agent state
Pillar 6 (A2A)            ──→  Multi-agent requires working single-agent first
Pillar 5 (Cross-Modality) ──→  Needs all above to be meaningful
\`\`\`

### Design Principle: Adequate, Not Aspirational

Build each pillar to "adequate" before touching the next. The previous cycle built elaborate type systems and 50+ capability definitions before a single agent could reliably respond. This cycle: one working thing per pillar, validated, before moving on.

---

## Using These Specifications

### For LLM Discussions

When working with LLMs on redesign:

1. **Start with STATUS.md** (this file) to understand what didn't work
2. **Review master spec** to understand the intended three-pathway architecture
3. **Examine individual specs** to see detailed design intentions
4. **Discuss anti-patterns** and why complexity emerged
5. **Brainstorm simplifications** that preserve useful intentions

### For Implementation Planning

**DO NOT**:
- Attempt to implement this system as specified
- Assume the architecture was fundamentally sound
- Try to "fix" the existing design with small changes

**DO**:
- Question every assumption in these specs
- Prioritize simplicity over theoretical flexibility
- Build user-visible value incrementally
- Validate each component actually works before adding complexity
- Consider whether the problem needs solving at all

---

## Documentation Structure

This directory contains:

- **STATUS.md** (this file): Overall system status and redesign guidance
- **README.md**: Overview and navigation guide with prominent warnings
- **00-agent-system-master.spec.md**: Complete system architecture specification
- **01-agent-personas.spec.md**: Persona system design and implementation
- **02-agent-modes.spec.md**: Mode system with context variables and UI adapters
- **03-agent-capabilities.spec.md**: Capability resolution and permission system
- **04-agent-session.spec.md**: Session management and state tracking
- **05-agent-mcp-execution.spec.md**: ⚠️ BLOCKED - Web portal MCP agent execution (Issue #103 - subprocess hangs)

Each specification follows RISE framework format but includes:
- Prominent "NEVER ACHIEVED SATISFACTORY IMPLEMENTATION" warnings
- Documentation of INTENDED design (not working implementation)
- "Redesign Notes" sections explaining what went wrong
- Cautionary language throughout

---

## Timeline and Context

**Development Period**: Implemented during ISSUE_46 work (November 2024)
**Code Review**: PR #79 identified performance concerns with data loading
**Current Status**: Basic infrastructure exists but provides no working user functionality
**Next Steps**: Complete redesign discussion using these specs as reference

---

## Lessons Learned

### Architectural Anti-Patterns Observed

1. **Abstraction Without Validation**: Built sophisticated architecture before validating core value
2. **Complexity Debt**: Each abstraction layer (Persona → Mode → Capability) multiplied integration challenges
3. **Backend First**: Focused on infrastructure before confirming user-facing benefits
4. **Speculative Features**: Designed for hypothetical use cases rather than validated needs
5. **State Duplication**: Session state in Redis, persona state in data files, mode state in context

### What We Should Have Done

1. **Start with one working agent**: Build reliable single-agent experience first
2. **Add complexity incrementally**: Only add persona/mode layers after basic system works
3. **User feedback loops**: Test each feature with users before building next layer
4. **Simpler state management**: Use application state before introducing Redis
5. **Implementation-first design**: Build working prototype before elaborate type system

---

**Remember**: These specifications document a sophisticated but failed attempt at multi-agent context awareness. They are most valuable as reference for what NOT to build and as starting points for simplified redesign discussions.

**Last Updated**: 2026-03-03
**Status**: FOR REDESIGN DISCUSSION ONLY (Pillar 6 A2A now operational)
