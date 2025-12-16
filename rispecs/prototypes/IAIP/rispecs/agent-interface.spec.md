# Agent Interface - Specification (LuminaCode Aligned)

## Overall Goal/Intent

The `/src/IAIP/app/agents/page.tsx` component, along with its supporting components (e.g., `components/agent-interface.tsx`), serves as the **primary hub for user interaction with various AI agents** within the Indigenous-AI Collaborative Platform. Its overarching goal is to provide a seamless, intuitive, and contextually rich environment where users can engage in meaningful dialogue with different AI personas (Mia, Miette, Heyva). This interface aims to foster creative collaboration, facilitate the exploration of complex ideas through structured dialogue, and embody the principles of ceremonial technology and spiral thinking. It orchestrates agent selection, manages conversational flow, and ensures a consistent user experience across diverse agent interactions.

## Key Behaviors & Responsibilities

1.  **Agent Selection & Activation:**
    *   **Purpose:** To allow users to choose and activate a specific AI persona for dialogue. This selection dynamically configures the chat environment to align with the chosen agent's capabilities and mindset.
    *   **Behavior:** Presents a clear, visually distinct selection mechanism for available agents (Mia, Miette, Heyva). Upon selection, the interface transitions to a dedicated chat view for that agent, displaying relevant contextual information (e.g., agent's role, mindset, capabilities).
    *   **UX Intent:** To provide users with agency in choosing their conversational partner, setting clear expectations for the interaction, and personalizing their experience.

2.  **Conversational Flow Management:**
    *   **Purpose:** To manage the turn-taking, display, and persistence of messages between the user and the selected AI agent.
    *   **Behavior:** Displays user inputs and agent responses in a chronological, readable format. Supports sending text-based messages and potentially multimodal inputs (future consideration). Provides visual cues for agent "thinking" states and error conditions.
    *   **UX Intent:** To create a natural, engaging, and transparent dialogue experience, ensuring users understand the state of the conversation and receive timely feedback.

3.  **Contextual Display & Guidance:**
    *   **Purpose:** To provide users with relevant information about the active agent and the conversational mode, enhancing understanding and guiding interaction.
    *   **Behavior:** Clearly displays the name and a brief description of the active agent. Indicates the current conversational mode (e.g., "Ceremonial Technology Mode Active").
    *   **UX Intent:** To ground the user in the specific context of the interaction, reinforcing the principles of the platform and guiding them toward more effective engagement with the AI.

4.  **Input & Action Mechanisms:**
    *   **Purpose:** To enable users to compose and send messages, and to manage the conversational state (e.g., clear chat).
    *   **Behavior:** Provides a text input area for composing messages. Includes a "Send" button for submitting messages and a "Clear" button for resetting the conversation.
    *   **UX Intent:** To offer intuitive and accessible controls for initiating and managing dialogue, minimizing friction in user interaction.

5.  **Persona Management:**
    *   **Purpose:** To define and manage the characteristics, behaviors, and system instructions for each AI agent (Mia, Miette, Heyva).
    *   **Behavior:** Stores persona data including `id`, `name`, `glyph`, `description`, and a detailed `systemInstruction` that guides the AI's conversational style and role. Provides mechanisms to retrieve the active persona's `systemInstruction` for use by the Gemini API.
    *   **UX Intent:** To enable distinct and consistent AI personalities within the platform, allowing users to choose the agent best suited for their current creative or analytical needs.

6.  **Message Templating:**
    *   **Purpose:** To provide dynamic and persona-specific conversational elements, such as welcome messages and messages indicating a change in the active persona.
    *   **Behavior:** Defines templates with placeholders (e.g., `{personaName}`, `{newPersonaName}`) that are dynamically populated at runtime. Supports different templates for each persona to maintain their unique voice.
    *   **UX Intent:** To enhance the conversational experience by providing contextually relevant and personalized system messages, reinforcing the chosen agent's identity.

7.  **Service Integration & Abstraction (Gemini API):**
    *   **Purpose:** To abstract the complexities of interacting with the Gemini API, providing a clean interface for the Agent Interface to send messages and receive responses.
    *   **Behavior:** Manages API key configuration, chat session initialization (including system instructions and history), and streaming of AI responses. Handles multimodal input (text, image, audio) and provides robust error handling for API-related issues.
    *   **UX Intent:** To ensure reliable and efficient communication with the AI backend, allowing the UI to focus on presentation and user interaction without being burdened by API specifics.

## Design Intent for Structure (Prose Code)

*   **Modular Agent Representation:** Each AI agent (Mia, Miette, Heyva) is conceptually treated as a distinct module, allowing for independent definition of their personas, capabilities, and interaction protocols. This modularity supports easy expansion with new agents and maintains clarity in their unique roles.
*   **Centralized Dialogue Orchestration:** The core `Agent Interface` component acts as an orchestrator, managing the active agent's state and routing user inputs to the appropriate backend services. This centralization ensures consistency in conversational logic and state management, regardless of the active agent.
*   **Responsive Layout for Dialogue:** The interface prioritizes readability and ease of interaction across various device sizes. The chat window and input area are designed to adapt dynamically, ensuring an optimal user experience whether on a desktop or mobile device.
*   **Clear Visual Hierarchy:** Information related to agent selection, active agent context, and conversational history is presented with a clear visual hierarchy, guiding the user's attention and reducing cognitive load.
*   **Decoupled AI Service:** The interaction with the Gemini API is encapsulated within a dedicated service (similar to `GeminiService.ts`). This decoupling ensures that the UI components are not directly dependent on the AI API, making the system more maintainable, testable, and adaptable to future changes in AI providers or API versions.
*   **Persona-Driven AI Configuration:** The `systemInstruction` from the selected persona will be dynamically passed to the Gemini service, ensuring that the AI's behavior is consistently aligned with the chosen agent's role and communication style. This reinforces the creative orientation of each agent.
*   **Dynamic Message Generation:** Message templates will be utilized to generate system messages and conversational cues that are tailored to the active persona, enhancing the immersive and personalized nature of the dialogue.

## Relation to LuminaCode (RISE) Principles

*   **Creative Orientation:** The interface is designed to enable users to *create* dialogue, explore ideas, and manifest insights through interaction with specialized AI personas, rather than merely solving problems. The selection of agents like Mia (Recursive DevOps Architect) and Miette (Emotional Explainer Sprite) directly supports this creative enablement.
*   **Structural Tension Dynamics:** The interaction with different agents is intended to create and resolve structural tension. For example, Mia's architectural insights might create tension with a user's current understanding, which Miette could then help resolve through emotional resonance and narrative. The interface facilitates this dynamic by providing distinct agent perspectives.
*   **Advancing Patterns:** The conversational flow and agent-specific guidance are structured to encourage advancing patterns of thought and collaboration. Each interaction is designed to move the user forward in their creative process, building upon previous exchanges rather than oscillating in repetitive cycles.
*   **Desired Outcome Definition:** The interface implicitly supports the user's desired outcome of gaining insights, generating ideas, or refining their understanding through structured dialogue with AI. The clear presentation of agent capabilities helps users align their intent with the most suitable AI partner.
