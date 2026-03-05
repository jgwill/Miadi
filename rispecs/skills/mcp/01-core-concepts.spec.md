# Skill 1: Core Concepts & Basic Interaction

> **RISE Framework Document** | Version 1.0
>
> This specification defines the foundational skill for an LLM to interact with the Miadi platform's memory system.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create a **persistent memory state** within the Miadi ecosystem. It learns the fundamental actions of storing, retrieving, and discovering information, which form the building blocks for all other creative acts on the platform.

### How an LLM Knows It Has Succeeded

- It can successfully store a piece of information when asked.
- It can retrieve that same piece of information accurately.
- It can find a set of related keys using pattern matching.
- It can describe the basic components of the Miadi agent system.

### What Makes This Valuable

This skill transforms the LLM from a stateless conversationalist into an entity with **memory**. It's the first step toward building a continuous, context-aware relationship with the user and the platform.

---

## Structural Tension Dynamics

### Current Reality
The LLM has no knowledge of the Miadi platform's state. Its memory is limited to the current conversation window. It sees over 100 tools with no understanding of where to begin.

### Desired Outcome
The LLM understands that the Miadi platform has a persistent memory layer and knows how to perform the basic operations of reading from, writing to, and searching that memory.

### Natural Progression
The tension between being stateless and needing to remember is resolved by learning three fundamental actions:

**Store** → **Retrieve** → **Discover**

This progression moves the LLM from passive conversation to active participation in the platform's knowledge ecosystem.

---

## Supporting Structures: The Tools

This skill is composed of four primary MCP tools that provide the foundational capabilities for memory interaction and system awareness.

### 1. `miadi-store-memory`
- **Creative Purpose**: To **create a new memory** or update an existing one. This is the act of making a thought or piece of information persistent.
- **Parameters**:
    - `key` (string): The unique identifier for the memory.
    - `value` (string): The content of the memory.
    - `ttl` (number, optional): The "time-to-live" in seconds, giving the memory a lifespan.
- **Advancing Pattern**: Each use of this tool builds the platform's knowledge base, creating a richer context for future interactions.

### 2. `miadi-get-memory`
- **Creative Purpose**: To **recall a specific memory**, bringing past context into the present conversation.
- **Parameters**:
    - `key` (string): The identifier of the memory to retrieve.
- **Advancing Pattern**: This tool enables continuity, allowing conversations to build upon previous knowledge rather than starting from scratch each time.

### 3. `miadi-scan-keys`
- **Creative Purpose**: To **discover related memories** by searching for patterns. This is the foundation of associative thinking and pattern recognition.
- **Parameters**:
    - `pattern` (string): A glob-style pattern (e.g., `user:*:preferences`, `story:chapter:*`).
- **Advancing Pattern**: This tool moves the LLM beyond simple key-value lookup into the realm of structured knowledge exploration, enabling it to see connections and relationships within the data.

### 4. `miadi-get-agent-info`
- **Creative Purpose**: To **create self-awareness** within the system. It allows the LLM to understand the different agent personas, modes, and capabilities available to it.
- **Parameters**: None.
- **Advancing Pattern**: This provides the foundational context for all higher-level skills, enabling the LLM to make informed choices about which tools or personas to use for a given task.

---

## Creative Advancement Scenarios

These scenarios demonstrate how an LLM would use this skill to achieve basic creative outcomes.

### Scenario 1: Remembering a User Preference
- **Desired Outcome**: The LLM wants to create a personalized experience by remembering a user's preference.
- **Current Reality**: The user states a preference, but the LLM has no long-term memory.
- **Natural Progression**:
    1.  **User**: "Please remember that I prefer stories with happy endings."
    2.  **LLM**: (Recognizes the intent to store information) → Calls `miadi-store-memory` with `key: "user:preference:story_ending"` and `value: "happy"`.
    3.  **System**: Stores the data.
    4.  **Later User**: "What kind of stories do I like?"
    5.  **LLM**: (Recognizes the intent to retrieve) → Calls `miadi-get-memory` with `key: "user:preference:story_ending"`.
    6.  **System**: Returns "happy".
    7.  **LLM**: "You prefer stories with happy endings."
- **Achieved Outcome**: A persistent memory of a user preference is created and successfully retrieved, enabling a personalized interaction.

### Scenario 2: Discovering All Parts of a Story
- **Desired Outcome**: The LLM wants to create a summary of a multi-part story.
- **Current Reality**: The story is stored across multiple keys (e.g., `story:1`, `story:2`, `story:3`), and the LLM doesn't know how many parts there are.
- **Natural Progression**:
    1.  **User**: "Can you give me a summary of the story we're working on?"
    2.  **LLM**: (Recognizes the need to find all related parts) → Calls `miadi-scan-keys` with `pattern: "story:*"`.
    3.  **System**: Returns `["story:1", "story:2", "story:3"]`.
    4.  **LLM**: (Iterates through the keys) → Calls `miadi-get-memory` for each key to retrieve the content.
    5.  **LLM**: Synthesizes the content from all parts into a summary.
- **Achieved Outcome**: A comprehensive summary is created by discovering and assembling fragmented information into a coherent whole.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Reliably use `miadi-store-memory` to save information without being explicitly told to "store" it.
- ✅ Autonomously use `miadi-get-memory` to retrieve context it has previously stored.
- ✅ Effectively use `miadi-scan-keys` with appropriate wildcard patterns to discover related information.
- ✅ Use `miadi-get-agent-info` to understand the system's capabilities before attempting more complex tasks.
- ✅ Stop asking the user for information it has already been told to remember.
