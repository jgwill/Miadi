# RISE Specification: Four Directions Knowledge Framework

**Version**: 1.0
**Document ID**: four-directions-knowledge-framework-spec-v1.0
**Status**: Draft
**Last Updated**: 2025-11-03
**Author**: Gemini AI (Mia, Miette, Ava8)

> This document specifies the Four Directions Knowledge Framework component, designed to facilitate sacred navigation through Indigenous knowledge systems. It integrates the generative principles of Creative Orientation with the relational wisdom of Indigenous frameworks, enabling users to explore and engage with diverse perspectives for research, learning, and spiritual practice.

---

## 1. Core Creative Intent

This component enables a user to **create a holistic understanding and connection** to Indigenous knowledge systems by navigating through the Four Sacred Directions. It guides the user to **cultivate a balanced perspective** by engaging with the unique focus, teachings, and practices of each direction, fostering personal and collective wisdom.

## 2. Structural Tension Analysis

The core structural tension of this system is the dynamic relationship between fragmented understanding and holistic wisdom.

*   **Desired Outcome**: A state of **integrated wisdom and balanced perspective**, where the user comprehends the interconnectedness of knowledge and practices across the Four Directions, leading to a deeper sense of place, purpose, and relational accountability.

*   **Current Reality**: A state of **fragmented or linear understanding**, where the user may perceive knowledge in isolated segments or struggle to connect diverse perspectives within Indigenous frameworks.

*   **Natural Progression**: The tension resolves by guiding the user through an interactive, cyclical exploration of each direction. By presenting distinct yet interconnected aspects (focus, teachings, practices, activities), the system encourages a spiral dialogue that deepens understanding with each engagement. The visual layout and interactive elements facilitate a natural progression from individual direction exploration to an integrated comprehension of the entire framework.

## 3. Key System Components (Creative Enablers)

These are the core capabilities the component provides to enable the creation of holistic understanding.

### a. Vision-Supporting Components
*   **`DirectionalOverview`**: Enables the user to **create an initial mental map** of the Four Directions, their Indigenous names, locations, and core focus areas. This provides a foundational vision for the knowledge framework.
*   **`CentralConceptsDisplay`**: Enables the user to **create an understanding of unifying principles** (e.g., K'é, SNBH, Hózhó) that bind the Four Directions together, establishing a central vision for harmonious living.

### b. Tension-Resolving Components
*   **`InteractiveDirectionCards`**: Enables the user to **create focused engagement** with each individual direction. By selecting a card, the user resolves the tension of general overview into specific exploration, revealing detailed descriptions, teachings, practices, and activities for that direction.
*   **`DirectionDetailsPanel`**: Enables the user to **create a deeper understanding** of a selected direction through categorized information (Overview, Teachings, Practices, Activities). This resolves the tension of initial curiosity into comprehensive insight.
*   **`SwipeNavigation`**: Enables the user to **create a fluid, cyclical journey** between directions within the details panel. This facilitates a natural progression of exploration, mirroring the spiral nature of Indigenous knowledge.

### c. Manifestation Components
*   **`HolisticFrameworkPresentation`**: Enables the user to **create an integrated view** of the entire framework, showcasing how individual directions contribute to a larger, interconnected system. This manifests the desired outcome of holistic understanding.
*   **`PersonalizedEngagement`**: Enables the user to **create a personalized learning path** by choosing which aspects of each direction (teachings, practices, activities) to focus on, manifesting their individual connection to the knowledge.

## 4. Creative Advancement Scenarios

These scenarios describe how a user creates their desired outcome through the system.

### Scenario 1: Gaining Initial Understanding of the Framework

*   **Desired Outcome**: The user wants to create a foundational understanding of the Four Directions Knowledge Framework and its core principles.
*   **Current Reality**: The user has limited or no prior knowledge of the framework, perceiving it as a complex or unfamiliar concept.
*   **Natural Progression**:
    1.  The user encounters the `DirectionalOverview` and `CentralConceptsDisplay`, which immediately **create an initial mental model** of the framework's structure and unifying themes.
    2.  The user interacts with the `InteractiveDirectionCards`, selecting each one to **create focused insights** into individual directions.
    3.  The `DirectionDetailsPanel` then **creates a deeper, categorized understanding** of each direction's unique contributions.
*   **Resolution**: The user has created a comprehensive foundational understanding, transforming initial unfamiliarity into a clear mental map of the framework.

### Scenario 2: Deepening Engagement with a Specific Direction

*   **Desired Outcome**: The user wants to create a deeper, more practical engagement with the teachings and practices of a particular direction (e.g., North/Siihasin).
*   **Current Reality**: The user has a general understanding of the North direction but seeks actionable ways to integrate its wisdom.
*   **Natural Progression**:
    1.  The user selects the North `InteractiveDirectionCard`, which **creates a detailed view** in the `DirectionDetailsPanel`.
    2.  Within the panel, the user navigates to the "Teachings" tab, which **creates an understanding of core principles** like "Wisdom comes through reflection and experience."
    3.  The user then moves to the "Practices" tab, which **creates actionable steps** such as "Daily reflection and journaling" and "Storytelling circles," enabling direct application of the teachings.
*   **Resolution**: The user has created a practical pathway for integrating the wisdom of the North direction into their life, transforming abstract knowledge into concrete action.

## 5. Supporting Structures (Conceptual)

This component relies on the following conceptual, implementation-agnostic data structures.

*   **`Direction` Schema**: Represents a single direction within the framework.
    *   `name`: (e.g., "North", "East").
    *   `indigenous`: Indigenous name (e.g., "Siihasin", "Nitsáhákees").
    *   `location`: Sacred geographical reference.
    *   `focus`: Core theme (e.g., "ASSURANCE/REFLECTION", "THINKING").
    *   `description`: Detailed explanation.
    *   `color`, `bgColor`: Visual styling attributes.
    *   `activities`: List of key activities associated with the direction.
    *   `teachings`: List of core wisdom principles.
    *   `practices`: List of recommended actions/rituals.
    *   `position`: (Conceptual) Spatial arrangement within a circular layout.

*   **`CenterConcept` Schema**: Represents a unifying principle at the heart of the framework.
    *   `name`: (e.g., "K'é", "SNBH").
    *   `description`: Explanation of the concept.

*   **API Definitions (Conceptual)**:
    *   `getFourDirectionsData() -> Direction[]`: Retrieves all data for the Four Directions.
    *   `getCenterConcepts() -> CenterConcept[]`: Retrieves data for the central unifying concepts.

## 6. Quality Criteria & Anti-Patterns

### Quality Criteria
*   ✅ **Holistic Representation**: Does the framework present all four directions as interconnected and equally vital?
*   ✅ **Cultural Authenticity**: Does the language and presentation respectfully reflect Indigenous knowledge systems and terminology?
*   ✅ **Interactive Engagement**: Does the component encourage active exploration and discovery rather than passive consumption of information?
*   ✅ **Clarity of Purpose**: Is the unique focus and contribution of each direction clearly articulated?

### Anti-Patterns to Avoid
*   ❌ **Linear Progression Bias**: Presenting the directions as a step-by-step process rather than a cyclical or spiral journey.
*   ❌ **Fragmented Information**: Displaying information about each direction in isolation without emphasizing their interconnections.
*   ❌ **Over-Simplification**: Reducing complex Indigenous knowledge to superficial bullet points without sufficient context or depth.
*   ❌ **Static Presentation**: A non-interactive display that does not invite user engagement and exploration.
