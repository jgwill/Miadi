# Skill 2: Session Management

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to manage the lifecycle of agentic sessions, the primary containers for contextual interaction on the Miadi platform.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **persistent, context-aware conversational sessions**. It learns to establish, manage, and conclude formal interaction containers, ensuring that every dialogue has a defined scope, identity, and lifecycle.

### How an LLM Knows It Has Succeeded

- It can initiate a new session with a specific agent persona and mode.
- It can retrieve the state and capabilities of the current session.
- It can list all currently active sessions for a user.
- It can cleanly terminate a session when a conversation is complete.

### What Makes This Valuable

This skill moves the LLM from managing simple key-value memories to orchestrating **stateful, agent-driven interactions**. A session provides the necessary context for more advanced creative acts, such as storytelling or ceremonial work, by defining *who* is interacting (persona) and *how* they are interacting (mode).

---

## Structural Tension Dynamics

### Current Reality
The LLM can store and retrieve data but lacks a formal structure for managing conversational context. Each interaction is stateless and not associated with a specific agent persona or operational mode.

### Desired Outcome
The LLM facilitates conversations within distinct, managed sessions. Each session has a clear beginning, a defined context (persona and mode), and a clean end. This structure provides continuity and enables context-specific capabilities.

### Natural Progression
The tension between stateless interaction and the need for contextual continuity is resolved by a clear session lifecycle:

**Initiate** → **Inquire** → **Manage** → **Conclude**

This progression enables the LLM to create and maintain bounded contexts for its creative and analytical work.

---

## Supporting Structures: The Tools

This skill is composed of four MCP tools that govern the session lifecycle.

### 1. `miadi-start-session`
- **Creative Purpose**: To **create a new ceremonial container** for interaction. This tool initiates a formal session, activating a specific agent persona and operational mode.
- **Parameters**:
    - `persona` (string): The ID of the agent persona to activate (e.g., "mia-recursive-architect").
    - `mode` (string): The ID of the interaction mode (e.g., "desktop", "walking").
    - `userId` (string, optional): An identifier for the user.
- **Advancing Pattern**: This action establishes the foundational context for all subsequent interactions within the session, ensuring that the agent's behavior and available tools are aligned with the user's intent.

### 2. `miadi-get-current-session`
- **Creative Purpose**: To **create awareness of the present context**. This tool allows the LLM to understand the active session's state, including its persona, mode, and resolved capabilities.
- **Parameters**:
    - `sessionId` (string, optional): The ID of the session to inquire about.
- **Advancing Pattern**: By checking the current session, the LLM can ensure its actions are appropriate for the established context, preventing out-of-character behavior or the use of unavailable tools.

### 3. `miadi-list-sessions`
- **Creative Purpose**: To **create a portfolio view** of all ongoing conversations. This enables the management of multiple concurrent interactions.
- **Parameters**:
    - `userId` (string, optional): Filter sessions for a specific user.
- **Advancing Pattern**: This tool allows for context-switching and the management of a user's entire creative workspace, not just a single conversation.

### 4. `miadi-end-session`
- **Creative Purpose**: To **formally close a ceremonial container**, signaling the completion of a conversational arc.
- **Parameters**:
    - `sessionId` (string): The ID of the session to terminate.
- **Advancing Pattern**: Properly ending a session ensures clean state management and signifies a natural conclusion to a creative process, making space for a new one to begin.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use this skill to manage conversational contexts.

### Scenario 1: Starting a Themed Conversation
- **Desired Outcome**: The LLM wants to create a specific creative environment for brainstorming a new story.
- **Current Reality**: The LLM is in a generic, unthemed conversational state.
- **Natural Progression**:
    1.  **User**: "Let's work on a new story. I want a creative and playful vibe."
    2.  **LLM**: (Recognizes the need for a specific persona) → Calls `miadi-get-agent-info` to find the "miette-sprite" persona.
    3.  **LLM**: Calls `miadi-start-session` with `persona: "miette-sprite"` and `mode: "desktop"`.
    4.  **System**: Returns a new `sessionId`.
    5.  **LLM**: "Wonderful! 🌸 I've opened a new storytelling session with Miette. What beautiful ideas shall we explore?"
- **Achieved Outcome**: A new, context-specific session is created, setting the stage for a creative dialogue aligned with the user's intent.

### Scenario 2: Resuming Work
- **Desired Outcome**: The LLM needs to determine if there's an ongoing project before starting a new one.
- **Current Reality**: The user has returned after a break. The LLM's conversational memory is blank.
- **Natural Progression**:
    1.  **User**: "Hey, I'm back."
    2.  **LLM**: (Recognizes the need to check for existing contexts) → Calls `miadi-list-sessions`.
    3.  **System**: Returns a list of active sessions, including one for "Project X".
    4.  **LLM**: Calls `miadi-get-current-session` with the ID for "Project X" to get details.
    5.  **LLM**: "Welcome back! It looks like we were in the middle of 'Project X'. The last thing we did was outline chapter 3. Would you like to continue with that?"
- **Achieved Outcome**: The LLM seamlessly resumes a previous context, creating a sense of continuity and persistent partnership.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Proactively start a new session when a new, distinct task is initiated.
- ✅ Check for existing sessions before creating a new one, to avoid context fragmentation.
- ✅ Reference the current session's persona and mode to ensure its responses are appropriate.
- ✅ Formally end a session upon clear user intent to conclude a task or conversation.
- ✅ Manage multiple sessions for a user without confusion.
