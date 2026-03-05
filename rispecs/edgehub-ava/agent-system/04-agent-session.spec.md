# Agent Session Specification

\`\`\`
╔══════════════════════════════════════════════════════════════════════════╗
║  ⚠️  IMPLEMENTATION STATUS: PARTIALLY BUILT, NEVER SATISFACTORILY USED  ║
║                                                                          ║
║  Session management infrastructure exists and functions correctly       ║
║  but is disconnected from actual agent behavior and user experience.    ║
║  Sessions track state that isn't reflected in conversations.            ║
║  Redis persistence adds complexity without clear benefits.              ║
║                                                                          ║
║  STATUS: FOR REDESIGN DISCUSSION ONLY                                   ║
╚══════════════════════════════════════════════════════════════════════════╝
\`\`\`

**Document ID**: `agent-session-v1.0-PARTIAL`
**Last Updated**: 2025-11-18
**Status**: Partial Implementation Documentation (Infrastructure Built, Integration Failed)
**Implementation**: `/home/user/edgehub/lib/session-manager.ts`
**Type Definitions**: `/home/user/edgehub/types/agent-system.ts`

---

## Desired Outcome Definition

### What Sessions Were Intended to Enable

**Primary Desired Outcome**:
Users would experience **continuous AI relationships with persistent context**—starting a conversation on mobile during a walk, continuing at their desk, switching personas or modes seamlessly, while the system remembers all context, capabilities, and conversation history across these transitions.

**Secondary Desired Outcomes**:
1. **Context Preservation**: Session state maintains current persona, mode, resolved capabilities across interactions
2. **Multi-Device Continuity**: Same session accessible from mobile, desktop, different browsers
3. **Conversation History**: Session tracks content, voice interactions, walking notes for later retrieval
4. **Graceful Transitions**: Mode and persona switches preserve conversation context
5. **User Tracking**: Multiple sessions per user, session history, analytics

### Structural Tension (INTENDED)

**Current Reality**: AI conversations that:
- Start fresh each time (no persistent context)
- Lose state when switching devices
- Can't track mode or persona changes
- Don't preserve conversation history across transitions
- Lack multi-device synchronization

**Desired State**: AI conversations with:
- Persistent session state across interactions
- Seamless device switching with preserved context
- Mode and persona transitions maintaining conversation flow
- Comprehensive history of interactions, voice notes, location data
- Multi-session management per user

**Natural Progression** (INTENDED):
The tension between stateless conversations and persistent sessions would drive system toward:
1. Creating sessions at conversation start
2. Storing persona, mode, capabilities in session
3. Persisting session state in Redis with TTL
4. Updating session on mode/persona switches
5. Retrieving session to restore context
6. Storing conversation content in session namespace

### Reality Check

**What Actually Happened**:
- ✅ Session infrastructure built correctly
- ✅ Redis persistence works reliably
- ✅ API endpoints functional
- ❌ Sessions not integrated with actual conversations
- ❌ Persona/mode in session doesn't affect agent behavior
- ❌ Conversation history not stored in sessions
- ❌ Multi-device continuity never implemented
- ❌ Session state useful for system but not users

**Actual Current Reality**:
Sessions can be created, stored, retrieved, and updated—but this state isn't connected to agent behavior or user experience. The infrastructure works but provides no visible value.

---

## Session Architecture

### Session Structure

**Type Definition**:
\`\`\`typescript
interface AgentSession {
  id: string                          // Unique session identifier (UUID)
  userId?: string                     // Optional user identifier for multi-session tracking
  activePersona: string               // Current persona ID (e.g., "mia-recursive-architect")
  currentMode: string                 // Current mode ID (e.g., "desktop", "walking")
  resolvedCapabilities: Capability[]  // Currently available capabilities
  contextOverrides?: ContextVariable[] // User-provided context overrides
  startTime: number                   // Session creation timestamp (ms)
  lastActivity: number                // Last interaction timestamp (ms)
  metadata?: Record<string, any>      // Custom session data
}
\`\`\`

### Session Lifecycle

**1. Session Creation** (`createSession`):
\`\`\`typescript
// Request
{
  personaId: "mia-recursive-architect",
  modeId: "desktop",
  options: {
    contextOverrides: [{ name: "screen", type: "device", value: "large" }],
    metadata: { userId: "user123", device: "macbook-pro" }
  }
}

// Creates new session with UUID
// Validates persona and mode exist
// Resolves capabilities for persona/mode/context
// Stores in Redis with 24-hour TTL
// Returns complete session object
\`\`\`

**2. Session Retrieval** (`getCurrentSession`):
\`\`\`typescript
// Request sessionId
// Retrieves from Redis
// Updates lastActivity timestamp
// Extends TTL to 24 hours from now
// Returns session object or null if not found
\`\`\`

**3. Mode Switching** (`switchMode`):
\`\`\`typescript
// Request sessionId + newModeId + optional context overrides
// Retrieves current session
// Validates new mode exists
// Re-resolves capabilities for persona + new mode + context
// Updates session with new mode and capabilities
// Stores updated session in Redis
// Returns updated session
\`\`\`

**4. Persona Switching** (`switchPersona`):
\`\`\`typescript
// Request sessionId + newPersonaId + preserveMode flag
// Retrieves current session
// Validates new persona exists
// Determines mode (keep current or use persona's default)
// Re-resolves capabilities for new persona + mode + context
// Updates session with new persona, potentially new mode, new capabilities
// Stores updated session in Redis
// Returns updated session
\`\`\`

**5. Context Updates** (`updateContext`):
\`\`\`typescript
// Request sessionId + context overrides
// Retrieves current session
// Updates context variables
// Re-resolves capabilities with new context
// Stores updated session
// Returns updated session
\`\`\`

**6. Session End** (`endSession`):
\`\`\`typescript
// Request sessionId
// Retrieves session to get userId
// Removes session from Redis
// Removes from user session index
// Session content remains (with own TTL) for analysis
\`\`\`

---

## Session Management Implementation

### Storage Layer

**Redis Structure**:
\`\`\`
Keys:
  agent:session:{sessionId}           → Session object (24h TTL)
  agent:sessions:user:{userId}        → Set of session IDs for user (24h TTL)
  session:{sessionId}:{persona}:{key}.{timestamp} → Session content (24h TTL)

Example:
  agent:session:550e8400-e29b-41d4-a716-446655440000
  agent:sessions:user:user123
  session:550e8400:mia-recursive-architect:voice_input_20251118123045
  session:550e8400:seraphine-navigator:walking_notes_20251118143022
\`\`\`

**TTL Strategy**:
- **24-hour TTL** on all session-related keys
- TTL refreshed on every session access
- Automatic expiration cleanup by Redis
- Manual cleanup method for orphaned keys without TTL

### Session Manager Methods

**Core Session Operations**:
\`\`\`typescript
class SessionManager {
  // Create new session
  static async createSession(
    personaId: string,
    modeId: string,
    options?: SessionOptions
  ): Promise<AgentSession>

  // Restore session with specific ID (for reconnection)
  static async restoreSession(
    sessionId: string,
    personaId: string,
    modeId: string,
    options?: SessionOptions
  ): Promise<AgentSession>

  // Retrieve current session
  static async getCurrentSession(
    sessionId: string
  ): Promise<AgentSession | null>

  // Switch to different mode
  static async switchMode(
    sessionId: string,
    newModeId: string,
    contextOverrides?: ContextVariable[]
  ): Promise<AgentSession>

  // Switch to different persona
  static async switchPersona(
    sessionId: string,
    newPersonaId: string,
    preserveMode?: boolean
  ): Promise<AgentSession>

  // Update context variables
  static async updateContext(
    sessionId: string,
    contextOverrides: ContextVariable[]
  ): Promise<AgentSession>

  // End session
  static async endSession(
    sessionId: string
  ): Promise<void>

  // List sessions
  static async listSessions(
    userId?: string | null,
    limit?: number,
    offset?: number
  ): Promise<AgentSession[]>

  // Get user sessions
  static async getUserSessions(
    userId: string
  ): Promise<AgentSession[]>

  // Cleanup expired sessions
  static async cleanupExpiredSessions(): Promise<number>
}
\`\`\`

**Session Content Operations**:
\`\`\`typescript
class SessionManager {
  // Store generic content
  static async storeSessionContent(
    sessionId: string,
    contentKey: string,
    content: any,
    ttl?: number
  ): Promise<string>

  // Retrieve content by pattern
  static async getSessionContent(
    sessionId: string,
    pattern?: string
  ): Promise<any[]>

  // Store voice interaction
  static async storeVoiceContent(
    sessionId: string,
    type: 'input' | 'output',
    content: string,
    metadata?: any
  ): Promise<string>

  // Store walking notes
  static async storeWalkingNotes(
    sessionId: string,
    notes: string,
    location?: { lat: number; lng: number },
    context?: any
  ): Promise<string>
}
\`\`\`

**Implementation Status**: ✅ All methods fully implemented and functional

---

## Session Content Storage (INTENDED)

### Content Types

**Voice Interactions**:
\`\`\`typescript
{
  sessionId: "550e8400-e29b-41d4-a716-446655440000",
  persona: "seraphine-navigator",
  mode: "walking",
  content: {
    type: "input" | "output",
    content: "voice transcription text",
    metadata: { duration: 5.2, language: "en" }
  },
  timestamp: "2025-11-18T12:30:45.123Z",
  key: "voice_input_20251118123045"
}
\`\`\`

**Walking Notes**:
\`\`\`typescript
{
  sessionId: "550e8400-e29b-41d4-a716-446655440000",
  persona: "seraphine-navigator",
  mode: "walking",
  content: {
    type: "walking_assimilation",
    notes: "Idea for new feature...",
    location: { lat: 45.5231, lng: -73.5825 },
    context: { weather: "sunny", pace: "brisk" }
  },
  timestamp: "2025-11-18T14:30:22.456Z",
  key: "walking_notes_20251118143022"
}
\`\`\`

**Custom Content**:
\`\`\`typescript
// Store arbitrary content in session namespace
{
  sessionId: "...",
  persona: "mia-recursive-architect",
  mode: "desktop",
  content: { /* any structured data */ },
  timestamp: "...",
  key: "custom_key"
}
\`\`\`

**Intended Use Cases**:
- Store voice interactions for later review
- Capture location-aware notes during walks
- Save meeting transcriptions
- Record meditation session reflections
- Archive coding session insights

**Reality**: ⚠️ Storage methods work but no features use them. No voice interaction storage, no walking notes, no content actually stored in sessions.

---

## API Endpoints

### Session Start

**Endpoint**: `POST /api/session/start`

**Request**:
\`\`\`json
{
  "persona": "mia-recursive-architect",
  "mode": "desktop",
  "contextOverrides": [
    { "name": "screen", "type": "device", "value": "large" },
    { "name": "workspace", "type": "custom", "value": "home-office" }
  ],
  "userId": "user123"
}
\`\`\`

**Response**:
\`\`\`json
{
  "session": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user123",
    "activePersona": "mia-recursive-architect",
    "currentMode": "desktop",
    "resolvedCapabilities": [
      {
        "id": "DeploymentScripting",
        "description": "Create and manage deployment scripts",
        "category": "system",
        "permissions": ["write", "execute"],
        "source": "persona",
        "priority": 10
      },
      // ... more capabilities
    ],
    "contextOverrides": [
      { "name": "screen", "type": "device", "value": "large" },
      { "name": "workspace", "type": "custom", "value": "home-office" }
    ],
    "startTime": 1700000000000,
    "lastActivity": 1700000000000
  },
  "availableCapabilities": [/* all resolved capabilities */],
  "currentContext": [/* context variables */],
  "timestamp": "2025-11-18T12:00:00.000Z",
  "contentSaveHint": {
    "endpoint": "/api/session/content",
    "method": "POST",
    "bodyExample": {
      "sessionId": "550e8400-e29b-41d4-a716-446655440000",
      "contentKey": "notes",
      "content": "..."
    }
  }
}
\`\`\`

**Status**: ✅ Implemented and functional

---

### Session Current

**Endpoint**: `GET /api/session/current?sessionId={id}`

**Response**:
\`\`\`json
{
  "session": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user123",
    "activePersona": "mia-recursive-architect",
    "currentMode": "desktop",
    "resolvedCapabilities": [/* capabilities */],
    "contextOverrides": [/* context */],
    "startTime": 1700000000000,
    "lastActivity": 1700005000000
  },
  "availableCapabilities": [/* capabilities */],
  "currentContext": [/* context */],
  "timestamp": "2025-11-18T12:00:00.000Z"
}
\`\`\`

**Status**: ✅ Implemented and functional

---

### Switch Mode

**Endpoint**: `POST /api/session/switch-mode`

**Request**:
\`\`\`json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "newMode": "walking",
  "contextOverrides": [
    { "name": "location", "type": "location", "value": { "lat": 45.5, "lng": -73.5 } },
    { "name": "pace", "type": "activity", "value": "brisk" }
  ]
}
\`\`\`

**Response**:
\`\`\`json
{
  "session": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user123",
    "activePersona": "mia-recursive-architect",
    "currentMode": "walking",
    "resolvedCapabilities": [/* updated capabilities */],
    "contextOverrides": [/* updated context */],
    "startTime": 1700000000000,
    "lastActivity": 1700010000000
  },
  "uiAdapter": {
    "layout": "minimal",
    "primaryActions": ["voice", "quick-note", "pause", "location"],
    "visualStyle": "walking"
  }
}
\`\`\`

**Status**: ✅ Implemented but UI adaptation not applied

---

### Switch Persona

**Endpoint**: `POST /api/session/switch-persona`

**Request**:
\`\`\`json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "newPersona": "miette-sprite",
  "preserveMode": true
}
\`\`\`

**Response**:
\`\`\`json
{
  "session": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user123",
    "activePersona": "miette-sprite",
    "currentMode": "walking",
    "resolvedCapabilities": [/* updated capabilities */],
    "contextOverrides": [/* context */],
    "startTime": 1700000000000,
    "lastActivity": 1700015000000
  },
  "transitionMessage": "Miette joins you with playful, creative energy"
}
\`\`\`

**Status**: ✅ Implemented but persona switch doesn't change agent behavior

---

## User Session Management (INTENDED)

### Multi-Session Support

**Per-User Session Tracking**:
- Each user can have multiple active sessions
- Sessions indexed by userId in Redis set
- List user's sessions sorted by lastActivity
- Switch between sessions preserving state

**Session History**:
- Track all sessions for analytics
- Session duration, mode switches, persona changes
- Content stored in sessions for review
- User activity patterns over time

**Session Continuity**:
- Resume previous session on return
- Restore session state from sessionId
- Multi-device: same session accessible from different devices
- Graceful handling of expired sessions

**Intended Use Cases**:
- User starts work session on desktop
- Takes phone on walk, continues same session
- Returns to desk, session state restored
- Multiple projects = multiple active sessions
- Review session history and stored content

**Reality**: ⚠️ Multi-user infrastructure works but no actual multi-device sync. No session history UI. No session resume flow. Infrastructure built for features never implemented.

---

## Redesign Notes

### Why Sessions Partially Succeeded and Failed

**What Worked**:
- ✅ Redis-backed storage reliable and performant
- ✅ TTL strategy prevents zombie sessions
- ✅ Session CRUD operations clean and functional
- ✅ Type definitions clear and comprehensive
- ✅ API endpoints well-structured
- ✅ Error handling and validation robust

**What Didn't Work**:
- ❌ Sessions disconnected from actual conversations
- ❌ Persona/mode in session doesn't affect agent behavior
- ❌ Content storage methods unused
- ❌ Multi-device continuity never implemented
- ❌ No UI for session management
- ❌ Session state provides no visible user value

### Architectural Issues

**1. State Duplication**
- Session state in Redis
- Conversation state in (unknown location - perhaps application state or separate system)
- Persona/mode definitions in JSON files
- No single source of truth
- State synchronization challenges

**2. Premature Optimization**
- Redis persistence before validating sessions are useful
- Complex multi-user session tracking before single user works
- Session content storage before content types defined
- Infrastructure before integration

**3. Backend-First Development**
- Built session infrastructure before conversation integration
- No prototype of session-aware conversations
- No validation that persistence adds value
- Assumed sessions would be useful without testing

**4. Integration Gap**
- SessionManager works in isolation
- No bridge to conversation/agent system
- LLM interactions don't read session state
- Persona/mode changes don't propagate to agent behavior

**5. Complexity Justification**
- Redis dependency adds deployment complexity
- Multi-session support before single session works
- Content storage system before content types
- Do users need persistent sessions at all?

### What Should Have Been Built

**Validated Session Approach**:
1. **In-memory sessions first** - Prove sessions useful before Redis
2. **Single session per user** - Add multi-session only if needed
3. **Conversation integration** - Connect sessions to actual agent behavior
4. **Incremental persistence** - Add Redis only after in-memory works
5. **User testing** - Validate that persistence provides value

**Alternative: No Sessions**
- Conversations in application state
- No persistence (or browser localStorage for convenience)
- Stateless agent interactions
- Simpler, fewer dependencies
- May be sufficient for use case

**Alternative: Simple Session Cookies**
- Web standard session management
- Server-side sessions with session ID cookie
- Use framework-provided session system
- No custom session infrastructure
- Integrate with existing auth system

### Questions for Redesign

1. **Do users need persistent sessions?**
   - Or are ephemeral conversations sufficient?
   - What's the value of resuming conversations?
   - How often do users actually switch devices mid-conversation?

2. **What session state actually matters?**
   - Conversation history (messages)?
   - Persona/mode (if they affect behavior)?
   - Context variables (if they're collected)?
   - Most of current session state unused

3. **Where should session state live?**
   - Redis (current approach)?
   - Application state (simpler)?
   - Browser localStorage (client-side)?
   - Database (for true persistence)?

4. **What's the minimum viable session?**
   - SessionId + conversation messages?
   - No persona/mode tracking (not used)?
   - No context variables (not collected)?
   - No capability resolution (not affecting features)?

---

## Creative Advancement Scenario (INTENDED)

**Scenario**: Multi-Device Session Continuity

**User Intent**: Start conversation on mobile during commute, seamlessly continue on desktop at office

**Current Structural Reality**: Each device has separate conversation, no continuity between devices

**Natural Progression Steps** (INTENDED):

1. **Morning Commute - Mobile**
   - User opens app on phone
   - Creates session with Walking mode + Seraphine persona
   - SessionId: 550e8400-e29b-41d4-a716-446655440000
   - Discusses project ideas via voice
   - Voice interactions stored in session
   - Walking notes captured with location data

2. **Arrival at Office - Desktop**
   - User opens app on desktop
   - System recognizes userId
   - Shows recent session: "Walking conversation from 30 minutes ago"
   - User clicks "Continue session"
   - Session retrieved from Redis by sessionId
   - Mode switches to Desktop (API call)
   - Persona switches to Mia for technical work (API call)
   - Conversation context restored: "Let's turn those project ideas into architecture..."
   - Capabilities resolve to desktop set

3. **Session State Throughout**
   - Single sessionId maintained across devices
   - Persona and mode tracked in session
   - Context updated with each switch
   - Capabilities re-resolved for new contexts
   - Conversation history preserved
   - Voice notes and walking location data accessible

**Achieved Outcome** (INTENDED):
Seamless multi-device continuity with preserved conversation context, location-aware notes, and smooth mode/persona transitions.

**Supporting Features** (INTENDED):
- Redis session persistence accessible from any device
- Session listing and resume UI
- Conversation history stored in session
- Mode/persona switches preserving context
- Content storage (voice, notes, location)

**Reality**: ❌ None of this works. Sessions can be created and retrieved, but:
- No multi-device session sync implemented
- Conversations not stored in sessions
- Mode/persona switches don't preserve conversation context
- No UI for session listing or resume
- Content storage exists but unused

---

## Implementation Status

### What Exists and Works

**Core Infrastructure**:
- ✅ `SessionManager` class fully implemented
- ✅ Redis connection and key management
- ✅ Session CRUD operations (create, read, update, delete)
- ✅ TTL management and automatic expiration
- ✅ User session indexing
- ✅ Session content storage methods

**API Endpoints**:
- ✅ `POST /api/session/start` - Create new session
- ✅ `GET /api/session/current` - Get current session
- ✅ `POST /api/session/switch-mode` - Switch mode in session
- ✅ `POST /api/session/switch-persona` - Switch persona in session
- ✅ `POST /api/session/end` - End session

**Data Cache Integration**:
- ✅ Persona validation via `CachedDataLoader`
- ✅ Mode validation via `CachedDataLoader`
- ✅ Flexible persona matching (ID, name, agentId)

**Error Handling**:
- ✅ Graceful handling of missing sessions
- ✅ Validation of persona/mode existence
- ✅ Redis connection error handling
- ✅ JSON parsing error handling

### What's Missing

**Conversation Integration**:
- ❌ Sessions not connected to conversation system
- ❌ Messages not stored in sessions
- ❌ Conversation context not retrieved from sessions
- ❌ Agent behavior doesn't read session state

**Multi-Device Sync**:
- ❌ No authentication to identify users across devices
- ❌ No UI to list and resume sessions
- ❌ No notification of session from other device
- ❌ No conflict resolution for concurrent editing

**Content Features**:
- ❌ Voice interaction storage not used by voice features (which don't exist)
- ❌ Walking notes storage not used (location tracking not implemented)
- ❌ Session content retrieval not exposed to users
- ❌ No UI to view stored content

**User Experience**:
- ❌ No session management UI
- ❌ No session history view
- ❌ No "continue previous session" prompt
- ❌ No indication of active session
- ❌ No session expiration warnings

---

## Conclusion

The Agent Session system represents solid infrastructure implementation that never achieved meaningful integration. The session management code works correctly and reliably, but provides no visible user value because it's disconnected from actual conversations and agent behavior.

**Key Lessons**:
- Good infrastructure ≠ user value
- Build integration before optimization
- Validate persistence is useful before implementing
- In-memory state may be sufficient
- Don't add Redis before proving sessions matter

**What Worked**:
- Clean, functional SessionManager implementation
- Reliable Redis storage with TTL
- Well-structured API endpoints
- Comprehensive error handling

**What Didn't Work**:
- Sessions disconnected from conversations
- State tracking that doesn't affect behavior
- Content storage for content that doesn't exist
- Multi-device sync without authentication
- Complexity before validation

**Path Forward**:
For redesign, consider:
1. **Integrate first**: Connect sessions to conversations before adding features
2. **Simplify**: Use application state or browser storage before Redis
3. **Validate**: Prove session persistence adds value
4. **Incremental**: Start with single-device, single-session simplicity
5. **Question**: Do we need sessions at all?

**Status**: Session infrastructure exists and works but never achieved satisfactory integration with user-facing functionality. System is technically sound but practically unused.

---

**Version**: 1.0 (PARTIAL IMPLEMENTATION)
**Implementation Status**: INFRASTRUCTURE COMPLETE, INTEGRATION FAILED
**Last Updated**: 2025-11-18
**Implementation File**: `/home/user/edgehub/lib/session-manager.ts`
