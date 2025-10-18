# Spec: PersonaCard Component

**ID**: `spec.PersonaCard.md`  
**Version**: 1.0  
**Status**: Live  
**Source**: Reverse-engineered from `/src/palimpsest/Lattice_Echo_Refractor/components/PersonaCard.tsx` using the RISE framework.

---

## 1. Core Creative Intent

The `PersonaCard` component empowers a user to **experience and interact with an AI persona's unique interpretation of a concept in a multi-sensory way**. It transforms an abstract AI response into a tangible, living perspective by manifesting it through text, voice, and visual diagrams. It serves as the primary user interface for interacting with the output of the "multi-persona interpretation engine."

## 2. Structural Dynamics

The component is designed to resolve the structural tension between a single, static input prompt and the desired outcome of a rich, multi-faceted understanding of that prompt from different points of view.

-   **Current Reality**: The user has a single piece of text or a concept.
-   **Desired Outcome**: The user has experienced and captured multiple, distinct, and rich interpretations of that concept, each embodied by a unique AI persona.
-   **Advancing Pattern**: The component receives a persona's interpretation (text, diagram) and provides tools (TTS, export) for the user to engage with and capture it. This encourages a workflow of exploration where the user can compare and synthesize these different perspectives, leading to a deeper understanding.

## 3. Creative Advancement Scenario: Experiencing a Persona's Perspective

This scenario describes the primary user journey for this component.

-   **Desired Outcome**: The user wants to understand how the "Mia" persona would interpret a complex system description, and they want to hear her perspective and see her structural analysis.
-   **Current Reality**: The user has received a data object containing Mia's rewritten text and a Mermaid diagram string.
-   **Natural Progression**:
    1.  The `PersonaCard` receives the data and renders Mia's name, icon, and her rewritten text.
    2.  The embedded `MermaidRenderer` sub-component receives the diagram string and automatically renders it into a visual SVG, which is displayed below the text.
    3.  The user, wishing to hear the interpretation, triggers the "Speak" action. The component uses the Web Speech API and the persona-specific settings from `ttsConfig.ts` to vocalize the text in Mia's configured voice, rate, and pitch.
    4.  The user then decides to save this perspective for a report. They trigger the "Export Markdown" action, which generates and downloads a complete, formatted Markdown file of the conversation.
    5.  Finally, they trigger the "Export Audio" action. The component displays a helpful instructional modal, then uses a browser-level screen capture to record the tab's audio as the TTS plays, saving the output as a `.webm` file.
-   **Resolution**: The user has successfully experienced a single concept through multiple modalities (text, visual, audio) and has captured these artifacts for external use. The tension between having raw data and having a rich, multi-sensory experience is resolved.

## 4. Supporting Structures & Beloved Qualities

To enable this creative flow, the following structures are essential and must be preserved:

-   **All-in-One Interaction Hub**: The `PersonaCard` is a powerful, self-contained unit that encapsulates all possible interactions with a single persona's output. This unified design is intuitive and efficient.
-   **Configuration-Driven Personification**: The use of an external `ttsConfig.ts` to define the voice characteristics of each persona is a critical architectural pattern. It allows the system to be easily extended with new personas without modifying the core component logic.
-   **Multi-Modal Output**: The component's ability to manifest a single data object as text, a Mermaid diagram, and a spoken voice is its core beloved quality. This refraction of a single idea into multiple formats is the essence of the "Lattice Echo Refractor" concept.
-   **Graceful User Guidance**: The component includes sophisticated UI patterns like the `AudioExportInfoModal` to guide users through complex browser interactions, and a `SkeletonLoader` to provide a polished loading experience. This demonstrates a mature approach to user experience.
-   **Robust Export Tools**: The ability to export clean Markdown and audio files makes the tool practical and useful, allowing the creative output to be integrated into other workflows.
