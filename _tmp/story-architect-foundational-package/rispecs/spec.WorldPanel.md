# Spec: WorldPanel Component

**ID**: `spec.WorldPanel.md`  
**Version**: 1.0  
**Status**: Live  
**Source**: Reverse-engineered from `/src/Story_Architect_AI/components/WorldPanel.tsx` using the RISE framework.

---

## 1. Core Creative Intent

The `WorldPanel` component empowers a user to **build a rich, consistent, and believable world for their story**. It functions as a "world bible" creation tool, allowing a user to define and manage key elements of their story's universe—such as locations, magical systems, historical events, or cultural lore—one piece at a time.

## 2. Structural Dynamics

The component is designed to resolve the structural tension between a user's abstract world-building ideas and the narrative requirement for a concrete, consistent, and referenceable world.

-   **Current Reality**: The user has a high-level concept for a piece of their world's lore, but it is not yet formally defined or structured.
-   **Desired Outcome**: The user has a structured, detailed, and queryable world element that can be used to ensure consistency throughout the narrative.
-   **Advancing Pattern**: The user provides a concept, the system generates a structured element of lore, and this element is added to a persistent, browsable collection. This creates a generative cycle where each new element enriches the world and provides a stronger foundation for the next act of creation.

## 3. Creative Advancement Scenario: Manifesting a World Element

This scenario describes the primary user journey for this component.

-   **Desired Outcome**: The user wants to transform a conceptual piece of their world's lore (e.g., "a forest where the trees sing melodies based on the seasons") into a defined, structured element.
-   **Current Reality**: The user has only the high-level concept. The application displays the list of existing world elements, inviting a new one to be created.
-   **Natural Progression**:
    1.  The user articulates their world-building concept in the "Element concept" input field.
    2.  Upon triggering the "Generate Element" action, the system enters a loading state, confirming the request to expand the user's world.
    3.  The system leverages an external AI service (via the `onGenerate` prop) to transmute the concept into a structured `WorldElement` object, complete with a name, type, description, and its narrative significance.
    4.  The newly manifested element appears in the "World Elements" list, providing a tangible addition to the user's world bible.
    5.  The details of the new element are immediately displayed, allowing the user to understand its properties and how it fits into the larger world.
-   **Resolution**: The user now possesses a concrete, reusable piece of lore. The structural tension between a vague world-building idea and the need for a consistent, defined world is resolved for this element.

## 4. Supporting Structures & Beloved Qualities

To enable this creative flow, the following structures are essential and must be preserved:

-   **Two-Pane Layout**: The architectural pattern of separating the list of all world elements (the macro-view of the "world bible") from the details of a single selected element (the micro-view). This allows for efficient navigation and reference.
-   **Structured Data Model (`WorldElement`)**: The use of a defined type with fields like `name`, `type`, `description`, and `significance` is critical. It compels the AI to generate structured, useful information, making the world-building process more rigorous and the output more valuable for maintaining narrative consistency.
-   **Concept Input Form**: Provides a direct and simple channel for the user to inject their creative vision for the world into the system.
