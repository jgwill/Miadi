# Miadi MCP Server - Gemini Skills Master Specification

> **RISE Framework Document** | Version 1.0
>
> This master specification defines a suite of 10 Gemini Skills designed to enable a Large Language Model (LLM) to effectively and creatively interact with the Miadi MCP Server's 100+ tools.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM equipped with these skills can create **meaningful, context-aware, and ceremonially-grounded interactions** with the Miadi platform. Instead of just executing isolated commands, the LLM learns to weave tools together into coherent workflows that honor the platform's narrative and relational principles.

### How an LLM Knows It Has Succeeded

The LLM will be able to:
- Navigate the platform's memory systems, from basic key-value to deep spiral memory.
- Transform raw data (like GitHub events) into structured narrative beats.
- Participate in and manage ceremonial sessions.
- Generate creative artifacts like stories and audio performances.
- Monitor and understand the health and state of the Miadi ecosystem.

### What Makes This Valuable

This skill set transforms a generic LLM into a **native Miadi agent**. It provides the conceptual scaffolding needed to move from simply *using* tools to *creating with* them, aligning the LLM's behavior with the platform's core tenets of creative orientation and structural tension.

---

## Structural Tension Dynamics

### Current Reality
An LLM, when first encountering the Miadi MCP Server, is faced with over 100 individual tools. It lacks the conceptual framework to understand how these tools relate to each other or how they should be combined to achieve complex, narrative-driven outcomes. The LLM's behavior would be reactive and inefficient.

### Desired Outcome
The LLM operates as an integrated partner within the Miadi ecosystem. It understands the ceremonial flow, the hierarchy of memory, and the narrative purpose behind the tools. It can autonomously chain commands to perform complex tasks like "Begin a storytelling session about the latest GitHub pull request and archive it to my ceremonial diary."

### Natural Progression
The 10 skills create a structured learning path that resolves this tension. The LLM naturally progresses from fundamental concepts to sophisticated, multi-tool workflows:

**Basic Understanding** → **Session Control** → **Creative Generation** → **Deep Memory Work** → **Ecosystem Integration**

This progression mirrors a journey of mastery, allowing the LLM to build competence layer by layer.

---

## Skill Architecture

The 10 skills are organized into a logical learning path, designed to be taught sequentially. Each skill builds upon the last, creating an advancing pattern of comprehension and capability.

### Specification Index

| Skill # | Specification File | Creative Purpose |
|:---:|--------------------|------------------|
| 1 | [01-core-concepts.spec.md](./01-core-concepts.spec.md) | **Foundation**: Learn the basic language of the platform (memory I/O). |
| 2 | [02-session-management.spec.md](./02-session-management.spec.md) | **Context**: Create and manage the containers for interaction. |
| 3 | [03-narrative-creation.spec.md](./03-narrative-creation.spec.md) | **Creation**: Generate stories and audio, the platform's core artifacts. |
| 4 | [04-ceremonial-memory.spec.md](./04-ceremonial-memory.spec.md) | **Depth**: Engage with the relational and spiritual memory layers. |
| 5 | [05-github-narrative-bridge.spec.md](./05-github-narrative-bridge.spec.md) | **Transformation**: Turn external events into internal narrative. |
| 6 | [06-stc.spec.md](./06-stc.spec.md) | **Direction**: Understand and interact with goals and outcomes. |
| 7 | [07-advanced-data-structures.spec.md](./07-advanced-data-structures.spec.md) | **Complexity**: Handle specialized data formats. |
| 8 | [08-research-analysis.spec.md](./08-research-analysis.spec.md) | **Inquiry**: Conduct deep, synthesized research. |
| 9 | [09-system-intelligence.spec.md](./09-system-intelligence.spec.md) | **Awareness**: Monitor the health and state of the ecosystem. |
| 10 | [10-advanced-integrations.spec.md](./10-advanced-integrations.spec.md) | **Connection**: Interface with external systems. |

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM, equipped with these skills, would advance from simple tasks to complex creative acts.

### Scenario 1: Basic Memory Interaction (Skill 1)
- **User Prompt**: "Remember that my favorite color is purple."
- **LLM Action**: Uses `miadi-store-memory` to save the key-value pair.
- **Outcome**: The LLM learns the fundamental act of storing information.

### Scenario 2: Contextual Storytelling (Skills 1, 2, 3)
- **User Prompt**: "Let's start a new story session about a lone astronaut."
- **LLM Action**:
    1. Calls `miadi-start-session`.
    2. Calls `miadi-story-begin-session` with the session context.
    3. Uses the returned story session ID to call `miadi-generate-story`.
- **Outcome**: The LLM learns to chain commands to create a story within a managed context.

### Scenario 3: Narrative from Code (Skills 1-5)
- **User Prompt**: "Tell me the story of the latest push to the `Miadi-18` repo."
- **LLM Action**:
    1. Uses `miadi-scan-keys` to find the most recent `Workspace.jgwill.Miadi-18:push.*` event.
    2. Retrieves the event payload with `miadi-get-memory`.
    3. Calls `miadi-process-webhook-event` to get a narrative analysis.
    4. Calls `miadi-generate-story` using the analysis as context.
    5. Stores the story in `miadi-store-spiral-memory` under a `CodeNarratives` topic.
- **Outcome**: The LLM transforms a technical event into a creative artifact and archives it relationally, demonstrating mastery over multiple interconnected skills.

---

## Implementation Guidance for an LLM Trainer

To teach these skills to an LLM, one would:
1.  **Introduce skills sequentially**: Start with Skill 1 and ensure proficiency before moving to the next.
2.  **Use the RISE specifications**: Each `.spec.md` file provides the "why" (Desired Outcome), the "how" (Natural Progression), and the "what" (Supporting Structures/Tools).
3.  **Provide examples**: Use the Creative Advancement Scenarios as examples for few-shot learning.
4.  **Validate proficiency**: Create test scenarios that require the LLM to use the tools from a specific skill set to achieve a goal.
5.  **Encourage chaining**: As the LLM progresses, present it with more complex prompts that require combining tools from multiple skills.

---

## Evaluation Criterion

> If an LLM is trained on these 10 skills, will it be able to interact with the Miadi platform in a way that is effective, creative, and aligned with the platform's core principles?

✅ **Yes**. This skill set provides a structured path to mastery. It deconstructs a complex toolset into manageable conceptual domains, enabling the LLM to build a robust mental model of the platform's architecture and purpose. The result is an AI assistant that can act as a true creative partner, not just a command executor.
