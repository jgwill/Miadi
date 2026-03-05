# Skill 8: Research & Analysis (RAG)

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to utilize the Miadi platform's Retrieval-Augmented Generation (RAG) system for deep research and analysis.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **deeply researched, evidence-based responses and narratives**. It learns to move beyond its internal knowledge by querying an external, curated knowledge base, synthesizing the retrieved information to answer complex questions or enrich creative work.

### How an LLM Knows It Has Succeeded

- It can take a user's question and execute a RAG query to find relevant information.
- It can wait for a long-running research task to complete and then retrieve the results.
- It can provide answers that are explicitly supported by sources from the knowledge base.
- It can enrich a story it's writing with factual details or lore retrieved via RAG.

### What Makes This Valuable

This skill gives the LLM the ability to **"show its work"**. It grounds the LLM's outputs in a verifiable source of truth, increasing accuracy, trust, and depth. It transforms the LLM from a pure generator into a knowledgeable research assistant.

---

## Structural Tension Dynamics

### Current Reality
The LLM's knowledge is limited to its training data. It cannot access project-specific documentation, up-to-date information, or private lore. Its creative work, while fluent, may lack factual grounding or consistency with an established canon.

### Desired Outcome
The LLM can seamlessly integrate external, context-specific knowledge into its creative and analytical tasks. Its responses are not just generated, but are augmented and validated by a curated body of information.

### Natural Progression
The tension between the need for specific knowledge and the LLM's generalist nature is resolved by the RAG workflow:

**Query** → **Retrieve** → **Augment** → **Generate**

This progression allows the LLM to dynamically pull in the exact information it needs at the moment of creation, resolving the knowledge gap just in time.

---

## Supporting Structures: The Tools

This skill is built upon the `rag` toolset, designed for both synchronous and asynchronous research tasks.

### 1. `miadi-rag-execute-and-wait`
- **Creative Purpose**: To **create a complete, researched answer in a single step**. This is the primary tool for synchronous, blocking research where the LLM needs an answer before it can proceed.
- **Parameters**: `query`, `sessionId` (optional), `rephraserPrompt` (optional), `responderPrompt` (optional), etc.
- **Advancing Pattern**: This tool provides a simple, powerful way to ground a response in evidence. It encapsulates the entire retrieve-augment-generate pipeline into one command, making research a seamless part of the conversation.

### 2. `miadi-rag-execute`
- **Creative Purpose**: To **initiate a long-running research task** without blocking the main conversational thread. This is for deep, complex queries that may take time.
- **Parameters**: `query`, `sessionId`, etc.
- **Returns**: A `uuid` for tracking the research job.
- **Advancing Pattern**: This enables parallel processing. The LLM can kick off a deep research task, continue with other parts of a conversation, and then check on the results later.

### 3. `miadi-rag-status`
- **Creative Purpose**: To **create awareness of a research process's progress**.
- **Parameters**: `uuid` (from `miadi-rag-execute`).
- **Returns**: The status of the job ('running', 'completed', 'failed').
- **Advancing Pattern**: Provides the feedback loop necessary for managing asynchronous tasks, allowing the LLM to know when it's time to retrieve the results.

### 4. `miadi-rag-results`
- **Creative Purpose**: To **retrieve the fruits of a completed research task**.
- **Parameters**: `uuid` (from `miadi-rag-execute`).
- **Returns**: The final synthesized answer, along with the sources used.
- **Advancing Pattern**: This is the culmination of the asynchronous workflow, delivering the requested knowledge back into the conversational context.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use the RAG skill set.

### Scenario 1: Answering a Factual Question
- **Desired Outcome**: The LLM wants to create an accurate answer to a user's question about the project's architecture.
- **Current Reality**: The user has asked, "How does the `CeremonialDiary` system handle privacy?"
- **Natural Progression**:
    1.  **LLM**: Recognizes this as a question that requires accessing the project's knowledge base.
    2.  **LLM**: Calls `miadi-rag-execute-and-wait` with `query: "CeremonialDiary privacy"`.
    3.  **System**: The RAG system searches the knowledge base, finds the relevant specifications, and generates a synthesized answer based on those sources.
    4.  **LLM**: Receives the answer and presents it to the user: "The Ceremonial Diary ensures privacy by using local-first storage in IndexedDB and providing an explicit Markdown export feature. No data is sent to a server unless you opt into cloud sync."
- **Achieved Outcome**: An accurate, evidence-based answer is created, directly addressing the user's question with information from the project's own documentation.

### Scenario 2: Enriching a Story with Deep Lore
- **Desired Outcome**: The LLM wants to write a chapter of a story that is consistent with the established world-building and lore.
- **Current Reality**: The user has asked the LLM to write a scene taking place in the "Crystal Caverns of Xylos," a location mentioned only in the project's lore documents.
- **Natural Progression**:
    1.  **LLM**: Before writing, it initiates a research task to gather details about the location. It calls `miadi-rag-execute` with `query: "Describe the Crystal Caverns of Xylos"`. It receives a `uuid`.
    2.  **LLM**: While the research is running, it might work on a different part of the chapter, like character dialogue that doesn't depend on the location details.
    3.  **LLM**: Periodically, it calls `miadi-rag-status` with the `uuid`.
    4.  **System**: Eventually returns `status: "completed"`.
    5.  **LLM**: Calls `miadi-rag-results` with the `uuid`.
    6.  **System**: Returns a detailed description of the caverns, including the fact that the crystals hum with a low energy and change color based on emotional states.
    7.  **LLM**: Incorporates these specific details into the scene it is writing, creating a much richer and more consistent narrative.
- **Achieved Outcome**: A creative work is created that is deeply enriched and factually consistent with its own canon, demonstrating a powerful synergy between generation and retrieval.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Proactively use `miadi-rag-execute-and-wait` to answer questions whenever the answer is likely to be in the project's documentation.
- ✅ Autonomously decide when to use the asynchronous tools (`execute`, `status`, `results`) for longer research tasks.
- ✅ Incorporate the `sources` provided in the RAG results when presenting an answer, effectively "citing its sources."
- ✅ Use RAG not just for answering questions, but for enriching creative generation tasks like storytelling.
- ✅ Formulate clear, concise queries that are likely to yield relevant results from the knowledge base.
