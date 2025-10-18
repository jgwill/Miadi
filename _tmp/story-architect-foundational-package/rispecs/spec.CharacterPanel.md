# Spec: CharacterPanel Component

**ID**: `spec.CharacterPanel.md`  
**Version**: 1.0  
**Status**: Live  
**Source**: Reverse-engineered from `/src/Story_Architect_AI/components/CharacterPanel.tsx` using the RISE framework.

---

## 1. Core Creative Intent

The `CharacterPanel` component empowers a user to **create a cast of rich, detailed characters for their story**. It serves as the primary interface for transforming a high-level character concept into a concrete, multi-faceted profile, providing the foundational data needed for compelling narrative development.

## 2. Structural Dynamics

The component is designed to resolve the structural tension between a user's abstract character idea and the need for a tangible, detailed character profile that can act consistently within a story.

-   **Current Reality**: The user possesses a vague concept for a character.
-   **Desired Outcome**: The user has a structured, detailed, and queryable character profile.
-   **Advancing Pattern**: The user provides a prompt, the system generates a detailed profile, and the user can then select from a growing list of generated characters to view their specific details. This creates a positive feedback loop of ideation and manifestation.

## 3. Creative Advancement Scenario: Forging a New Character

This scenario describes the primary user journey for this component.

-   **Desired Outcome**: The user wants to transform a nascent character idea (e.g., "a lonely lighthouse keeper who talks to ghosts") into a fully-realized, detailed profile.
-   **Current Reality**: The user has only the high-level concept. The application displays an empty character list, inviting creation.
-   **Natural Progression**:
    1.  The user articulates their core concept in the "Character concept" input field.
    2.  Upon triggering the "Generate Profile" action, the system acknowledges the creative request by entering a loading state, signaling that the transformation process has begun.
    3.  The system leverages an external AI service (via the `onGenerate` prop) to expand the core concept into a rich `CharacterProfile` data object.
    4.  The newly created character is added to the list of "Generated Characters," providing immediate visual feedback of the successful creation.
    5.  The detailed profile of the new character is automatically displayed, allowing the user to immediately explore the newly manifested details and deepen their understanding.
-   **Resolution**: The user now possesses a concrete, detailed character profile. The structural tension between their initial idea and the need for a fleshed-out character is resolved, and the user is empowered to use this character in their story.

## 4. Supporting Structures & Beloved Qualities

To enable this creative flow, the following structures are essential and must be preserved:

-   **Two-Pane Layout**: The clear architectural separation between the list of all characters (the "cast overview" in the left pane) and the detailed view of a single selected character (the "character deep-dive" in the right pane). This allows the user to maintain high-level context while exploring specific details.
-   **Concept Input Form**: Provides a clear, low-friction entry point for the user to inject their creative vision into the system.
-   **Profile Detail View**: Manifests the generated character attributes in a structured, readable format, making the AI's creation tangible and useful.
-   **State-Driven UI**: The component's reliance on props (`profiles`, `isLoading`) and internal state (`selectedProfileId`) ensures a responsive and predictable user experience that accurately reflects the current state of the creative process.
