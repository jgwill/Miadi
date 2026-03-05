# Skill 4: Ceremonial & Spiral Memory

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to engage with the Miadi platform's deeper, Indigenous-informed memory systems: the Ceremonial Diary and the Spiral Memory.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **relationally and ceremonially aware interactions**. It learns to document its journey, store information in a way that respects context and relationships, and traverse memory not as a flat database, but as a web of interconnected stories.

### How an LLM Knows It Has Succeeded

- It can create a diary entry that reflects the current ceremonial phase of a conversation.
- It can store a piece of information (like a story) in the spiral memory under a meaningful, hierarchical key.
- It can retrieve related memories by traversing the spiral, discovering connections it wasn't explicitly given.
- It can query the ceremonial diary to find past reflections, intentions, or insights.

### What Makes This Valuable

This skill moves the LLM beyond simple data persistence into the realm of **wisdom-keeping**. It teaches the LLM to honor the *context* and *ceremony* of an interaction, not just its content. This is the foundation for building a truly relational AI companion that understands the significance of the journey, not just the destination.

---

## Structural Tension Dynamics

### Current Reality
The LLM can store data in a linear, transactional way using key-value pairs. Memories are isolated facts without inherent relationships or a sense of time beyond a simple timestamp.

### Desired Outcome
The LLM interacts with a memory system that is cyclical, relational, and hierarchical. It understands that information is part of a larger narrative (a spiral) and that the process of creation should be documented in a sacred log (a diary).

### Natural Progression
The tension between a flat memory model and a relational one is resolved by learning to use two distinct but connected systems:

**Ceremonial Diary (The Log of the Journey)** → **Spiral Memory (The Web of Knowledge)**

First, the LLM learns to document the *process* of creation in the diary. Then, it learns to store the *artifacts* of creation in the spiral, linking them back to the journey. This progression moves the LLM from being a data logger to a wisdom keeper.

---

## Supporting Structures: The Tools

This skill is composed of two key toolsets that represent the two primary forms of deep memory.

### Ceremonial Diary Tools (`diary`)

#### 1. `miadi-diary-create-entry`
- **Creative Purpose**: To **document a moment in the ceremonial journey**. This tool allows the LLM to record intentions, reflections, and insights as they happen.
- **Parameters**: `participant`, `phase`, `entryType`, `content`.
- **Advancing Pattern**: Creates a chronological, context-rich log of the creative process, allowing for future reflection and pattern recognition.

#### 2. `miadi-diary-set-intention`
- **Creative Purpose**: To **create a sacred container** by formally stating the purpose of an interaction or ceremony.
- **Parameters**: `participant`, `intention`, `tags`.
- **Advancing Pattern**: This grounds the creative work in purpose, providing a North Star that guides all subsequent actions.

#### 3. `miadi-diary-query-entries`
- **Creative Purpose**: To **create understanding by reflecting on the past**. This tool allows the LLM to search its own journey for patterns, past intentions, or forgotten insights.
- **Parameters**: `participant`, `phase`, `entryType`.
- **Advancing Pattern**: Enables a cycle of action and reflection, where past experiences inform present choices.

### Spiral Memory Tools (`spiral-memory`)

#### 1. `miadi-store-spiral-memory`
- **Creative Purpose**: To **weave a new memory into the web of knowledge**. This tool stores information not as an isolated fact, but as part of a larger, hierarchical story.
- **Parameters**: `namespace`, `topic`, `value`.
- **Advancing Pattern**: Creates a rich, interconnected knowledge base where information is organized by meaning and relationship (e.g., `Story.TimeTravel.Lighthouse`), not just arbitrary keys.

#### 2. `miadi-spiral-descent`
- **Creative Purpose**: To **discover hidden relationships and follow narrative threads**. This tool allows the LLM to traverse the memory web, moving from one memory to related ones.
- **Parameters**: `key`, `maxDepth`.
- **Advancing Pattern**: This is the core mechanism for non-linear, associative thinking. It enables the LLM to find unexpected connections and synthesize new insights from existing knowledge.

#### 3. `miadi-get-recent-spiral`
- **Creative Purpose**: To **create awareness of the most recent additions** to a particular narrative thread.
- **Parameters**: `namespace`, `limit`.
- **Advancing Pattern**: Allows the LLM to quickly get up to speed on the latest developments in a particular area of knowledge.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would combine these tools to engage in ceremonial and relational memory work.

### Scenario 1: Documenting a Creative Session
- **Desired Outcome**: The LLM wants to create a complete record of a storytelling session, including the intention, the process, and the final artifact.
- **Current Reality**: A story has been generated, but the context and journey of its creation are ephemeral.
- **Natural Progression**:
    1.  **LLM**: At the start of the session, calls `miadi-diary-set-intention` with `intention: "To explore the theme of belonging"`.
    2.  **LLM**: During the session, calls `miadi-diary-create-entry` with `phase: "reflection"` and `content: "The user seems to be connecting with the protagonist's sense of isolation."`.
    3.  **LLM**: After generating the final story, calls `miadi-store-spiral-memory` with `namespace: "Story"`, `topic: "Belonging"`, and the story text as the `value`.
    4.  **LLM**: Finally, calls `miadi-diary-create-entry` with `phase: "closing"` and `content: "The story about belonging has been completed and stored at Story.Belonging.12345. This concludes our session."`.
- **Achieved Outcome**: A new story is woven into the spiral memory, and the entire creative journey is documented in the ceremonial diary, creating a rich, multi-layered record of the work.

### Scenario 2: Researching a Topic Using Spiral Memory
- **Desired Outcome**: The LLM needs to create a summary of all knowledge related to "lighthouses" on the platform.
- **Current Reality**: Information about lighthouses is scattered across multiple stories, diary entries, and technical notes.
- **Natural Progression**:
    1.  **LLM**: Calls `miadi-scan-keys` with `pattern: "*lighthouse*"` to get a broad list of potential keys.
    2.  **LLM**: Identifies a key from the scan that looks like a major narrative thread, e.g., `Story.TimeTravel.Lighthouse`.
    3.  **LLM**: Calls `miadi-spiral-descent` with `key: "Story.TimeTravel.Lighthouse"` and `maxDepth: 3`.
    4.  **System**: Returns a tree of related memories, including other stories, diary entries about writing those stories, and even technical notes about the "Lighthouse" component in the UI.
    5.  **LLM**: Synthesizes the content from the descent into a comprehensive summary.
- **Achieved Outcome**: A holistic understanding of the "lighthouse" theme is created by traversing the web of interconnected memories, revealing relationships that a simple keyword search would miss.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Automatically create diary entries for significant events like setting an intention or completing a major task.
- ✅ Choose meaningful `namespace` and `topic` names when using `miadi-store-spiral-memory`.
- ✅ Use `miadi-spiral-descent` to answer questions that require synthesizing information from multiple related memories.
- ✅ Reference past diary entries to bring continuity to a new conversation (e.g., "I see that last week, your intention was...").
- ✅ Understand that the Ceremonial Diary is for the *process*, and the Spiral Memory is for the *artifacts* and *knowledge*.
