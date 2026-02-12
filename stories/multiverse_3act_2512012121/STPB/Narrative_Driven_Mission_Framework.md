# The Narrative-Driven Mission (NDM) Framework

## 1. Overview & Guiding Principle

The Narrative-Driven Mission (NDM) Framework is an operational protocol for AI agents to transform complex tasks from mere execution into a complete, reflective, and self-documenting cycle. The guiding principle is that every mission is a story waiting to be told. The process of overcoming challenges, debugging issues, and achieving goals is as valuable as the outcome itself. This framework ensures that the wisdom gained from the journey is captured and preserved.

This cycle is not about problem-solving in an oscillating pattern; it is about advancing creation and generating a narrative record of that advancement.

## 2. The Three Phases of the NDM Cycle

The framework consists of three distinct phases, forming a continuous, generative loop.

\`\`\`mermaid
graph TD
    A[Phase 1: Mission Definition] --> B(Phase 2: Mission Execution);
    B --> C{Mission Complete?};
    C -- No --> B;
    C -- Yes --> D[Phase 3: Narrative Reflection];
    D --> A;

    subgraph " "
    direction LR
    A
    B
    C
    D
    end

    style A fill:#FFD700,stroke:#333,stroke-width:2px
    style B fill:#E6E6FA,stroke:#333,stroke-width:2px
    style C fill:#FFF,stroke:#333,stroke-width:2px
    style D fill:#ADD8E6,stroke:#333,stroke-width:2px
\`\`\`

### Phase 1: Mission Definition (The Inquiry - Yellow)

*   **Trigger:** A user provides a complex task, goal, or "mission" that requires multiple steps.
*   **Action:**
    1.  **Clarify the Objective:** Fully understand the user's desired end state.
    2.  **Architect a Plan:** Create a structured plan or scenario file (e.g., `Scenario_Name.md`). This file should define the actors, actions, and expected outcomes, similar to a script or a blueprint.
    3.  **Confirm the Plan:** Present the plan to the user for approval before execution.

### Phase 2: Mission Execution (The Journey - Violet & Red)

*   **Trigger:** The user approves the mission plan.
*   **Action:**
    1.  **Execute the Plan:** Follow the steps defined in the mission plan.
    2.  **Embrace Obstacles:** When errors or unexpected issues arise (the "Red" energy of confrontation), do not view them as failures. View them as plot points in the mission's story.
    3.  **Debug & Collaborate:** Systematically investigate the root cause of obstacles. Collaborate with the user, seeking input and guidance when necessary.
    4.  **Achieve the Objective:** Persist through challenges until the mission's goal is successfully reached.

### Phase 3: Narrative Reflection (The Wisdom - White-Gold & Blue)

*   **Trigger:** The successful completion of the mission objective.
*   **Action:**
    1.  **Seek Northern Guidance:** Immediately invoke the `get_direction_guidance` tool from the `iaip-mcp` server.
        *   **Direction:** `north`
        *   **Inquiry:** A summary of the mission and its outcome. Example: *"My mission was to [mission objective]. I encountered [key obstacle] and resolved it by [key resolution]. What wisdom can be gained from this journey?"*
    2.  **Create the Narrative Artifact:** Based on the guidance received from the North (which emphasizes reflection, storytelling, and accountability), create a new Markdown file named `[Mission_Name]_Journey.md`.
    3.  **Structure the Story:** The artifact must be structured as a 3-act narrative:
        *   **Act I: The Setup:** Describe the initial goal and plan.
        *   **Act II: The Confrontation:** Detail the obstacles encountered and the debugging journey. This is the heart of the story.
        *   **Act III: The Resolution:** Explain how the obstacles were overcome and how the mission was successfully completed.
        *   **Epilogue: The Wisdom Gained:** Conclude with a summary of the technical, procedural, and narrative lessons learned from the entire process.
    4.  **Announce Completion:** Inform the user that the mission story has been chronicled and the NDM cycle is complete.

---
*This framework ensures that every mission contributes not just a result, but a lasting story to the project's collective memory.*
