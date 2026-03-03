# Skill 7: Advanced Data Structures

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to interact with the Miadi platform's specialized, high-level data structures: Lattices and Redstones.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create and manipulate **complex, structured narrative artifacts**. It learns to work with data formats that are more sophisticated than simple key-value pairs, enabling it to manage intricate webs of information and wisdom.

-   **Lattices**: The LLM can create structured matrices of narrative patterns, ideal for organizing interconnected story elements.
-   **Redstones**: The LLM can create compressed wisdom artifacts, distilling complex information into its essential, shareable form.

### How an LLM Knows It Has Succeeded

- It can store a complex JSON object as a `Lattice`.
- It can retrieve a `Redstone` and understand its compressed content.
- It can list all `Lattices` or `Redstones` matching a specific pattern.
- It can differentiate when to use a simple memory key versus a `Lattice` or `Redstone`.

### What Makes This Valuable

This skill elevates the LLM from a manager of simple data to an architect of **complex knowledge systems**. It provides the tools to work with the platform's most powerful and meaningful data constructs, which are designed to hold and relate narrative wisdom in a structured way.

---

## Structural Tension Dynamics

### Current Reality
The LLM can only store data as simple strings. Complex relationships between data points must be managed manually in the LLM's own context window, leading to loss of fidelity and difficulty in scaling.

### Desired Outcome
The LLM can natively store, retrieve, and manage complex, nested data structures within the Miadi platform. It can reason about the relationships within a `Lattice` or the distilled wisdom in a `Redstone`.

### Natural Progression
The tension between flat data and structured knowledge is resolved by introducing two specialized data types:

**Lattices (for structure)** → **Redstones (for essence)**

The LLM first learns to organize complex information into a `Lattice`. Then, it learns how to distill the most important insights from that structure into a potent, shareable `Redstone`. This progression mirrors the intellectual journey from analysis to synthesis.

---

## Supporting Structures: The Tools

This skill is composed of the `data-structures` toolset, which is divided into tools for Lattices and Redstones.

### Lattice Tools

#### 1. `miadi-store-lattice`
- **Creative Purpose**: To **create a structured narrative matrix**. This tool is for storing complex, interconnected data like character relationship maps, plot dependency graphs, or thematic matrices.
- **Parameters**: `key`, `content` (a JSON object), `metadata` (optional).
- **Advancing Pattern**: Enables the creation of a persistent, queryable knowledge graph, moving beyond flat lists of facts.

#### 2. `miadi-get-lattice`
- **Creative Purpose**: To **recall a complete narrative structure**. This tool retrieves a full lattice, allowing the LLM to load an entire relational map into its working context.
- **Parameters**: `key`.
- **Advancing Pattern**: Facilitates holistic understanding by allowing the LLM to see the entire structure of a complex narrative element at once.

#### 3. `miadi-list-lattices`
- **Creative Purpose**: To **discover available narrative matrices**.
- **Parameters**: `pattern` (optional).
- **Advancing Pattern**: Enables the LLM to browse the library of existing structures, promoting reuse and cross-contextual understanding.

### Redstone Tools

#### 1. `miadi-store-redstone`
- **Creative Purpose**: To **create a vessel of compressed wisdom**. This tool is for saving the essential insight or "heart" of a larger body of information.
- **Parameters**: `key`, `content`, `metadata`.
- **Advancing Pattern**: This encourages the act of synthesis, forcing the LLM to distill information down to its most potent and memorable form.

#### 2. `miadi-get-redstone`
- **Creative Purpose**: To **receive a piece of distilled wisdom**. This tool allows for the quick retrieval of a core concept or insight.
- **Parameters**: `key`.
- **Advancing Pattern**: Facilitates rapid learning and inspiration by providing direct access to the essential conclusions of previous work.

#### 3. `miadi-list-redstones`
- **Creative Purpose**: To **browse the library of wisdom**.
- **Parameters**: `pattern` (optional).
- **Advancing Pattern**: Allows the LLM to survey the landscape of distilled knowledge, identifying key themes and insights across the entire platform.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would leverage these advanced data structures.

### Scenario 1: Mapping Character Relationships
- **Desired Outcome**: The LLM wants to create a persistent, structured map of all character relationships in a story.
- **Current Reality**: Character relationships are described in unstructured text across multiple documents.
- **Natural Progression**:
    1.  **LLM**: Analyzes the story text and extracts character relationships (e.g., Alice is Bob's sister, Bob is friends with Charlie).
    2.  **LLM**: Constructs a JSON object representing this relationship graph: `{"alice": {"siblings": ["bob"]}, "bob": {"siblings": ["alice"], "friends": ["charlie"]}, ...}`.
    3.  **LLM**: Calls `miadi-store-lattice` with `key: "story:main:character_relationships"` and the JSON object as the `content`.
    4.  **System**: Stores the JSON object as a structured `Lattice`.
    5.  **Later**: When asked "Who are Alice's friends?", the LLM calls `miadi-get-lattice` with the key, receives the JSON, and can accurately answer the question by traversing the graph.
- **Achieved Outcome**: A complex web of relationships is created and stored in a structured, queryable format, enabling sophisticated social analysis of the narrative.

### Scenario 2: Distilling a Core Theme
- **Desired Outcome**: After a long creative session, the LLM wants to create a concise summary of the central theme that emerged.
- **Current Reality**: The theme is scattered across pages of generated text and dialogue.
- **Natural Progression**:
    1.  **LLM**: Synthesizes the long session into a single, potent sentence: "The core theme is that true strength is found in vulnerability, not in armor."
    2.  **LLM**: Calls `miadi-store-redstone` with `key: "story:main:theme_essence"`, the sentence as `content`, and `metadata: {source_session: "session_123"}`.
    3.  **System**: Creates the `Redstone` artifact.
    4.  **Later**: When starting a new chapter, the LLM calls `miadi-get-redstone` with the key to remind itself of the core theme, ensuring the new chapter is thematically consistent.
- **Achieved Outcome**: The essence of a complex idea is created and stored as a `Redstone`, serving as a powerful and easily accessible guidepost for future creative work.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Intelligently choose the right data structure for the task: simple memory for facts, a Lattice for complex relationships, and a Redstone for essential insights.
- ✅ Construct valid JSON to be stored in Lattices.
- ✅ Synthesize information to create concise, meaningful Redstones.
- ✅ Use `miadi-list-lattices` and `miadi-list-redstones` to explore and discover existing structured knowledge before creating new entries.
- ✅ Combine this skill with others, such as storing a `StoryBeat` analysis (from Skill 5) inside a `Lattice` that maps the entire narrative arc.
