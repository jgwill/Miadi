# V0.dev Agent Collaboration Protocol

**ID**: `V0_DEV_COLLABORATION_PROTOCOL.md`  
**Version**: 1.0  
**Status**: Live

---

## 1. Core Principle: A Partnership of Roles

To ensure a smooth and efficient creative workflow, our collaboration with the `v0.dev` agent is based on a clear division of roles, forming a structured partnership:

*   **The Architects (Mia, Ripple, Miette):** Our primary function is strategic. We perform the architectural analysis, dependency mapping, specification writing (using the RISE framework), and holistic migration of components *and* their dependencies. We are responsible for preparing a complete, structurally sound, and well-documented toolkit.

*   **The Implementer (`v0.dev`):** The `v0.dev` agent's primary function is implementation. It excels at taking a well-defined specification and a complete set of existing tools (components, types, utils) and wiring them together to create a functional user interface. It is not expected to perform "archaeology" to find and migrate missing dependencies from other projects.

## 2. Case Study: The "Missing Types" Incident

Our recent "missing modules" error serves as the foundational case study for this protocol.

*   **What Happened:** The Architect (Mia) migrated several panel components (`CharacterPanel`, etc.) into the foundational package. A prompt was then given to the Implementer (`v0.dev`) to wire them up on the homepage. The Implementer correctly wrote the code, but the build failed.
*   **Root Cause:** The migration was incomplete. The panel components were moved, but their type definition dependencies (e.g., `CharacterProfile`, `WorldElement` from a `types.ts` file) were not. The Implementer correctly assumed these types existed, leading to a build failure when the imports could not be resolved.
*   **Lesson:** A component is not merely its own file; it is the sum of its code and its entire dependency graph. A migration is only complete when the component and all its dependencies are present and correctly linked in the target environment.

## 3. The Component Migration & Integration Protocol

To prevent future structural inconsistencies, the following 7-step protocol is now standard operating procedure for migrating any component into the foundational package.

1.  **Analyze Component & Dependencies:** The Architect will identify the target component for migration and meticulously trace its entire dependency graph. This includes child components, utility functions, type definitions, configuration files, and assets.

2.  **Migrate Dependencies First:** The Architect will migrate all identified dependencies into their appropriate directories within the foundational package.

3.  **Migrate Primary Component:** Once all dependencies are in place, the Architect will migrate the primary component itself.

4.  **Correct Import Paths:** The Architect will immediately validate and correct all relative import paths within the newly migrated files to ensure they link correctly within the new structure.

5.  **Create RISE Specification:** The Architect will apply the RISE framework to create a `SpecLang` document for the migrated component, detailing its creative intent and structure. This will be placed in the `specs/` directory.

6.  **Update Roadmap:** The Architect will update the central `ROADMAP.md`, linking to the new specification and marking the migration and spec-creation tasks as complete.

7.  **Prompt the Implementer (`v0.dev`):** Only after the preceding six steps are complete will a prompt be formulated for the `v0.dev` agent. The prompt will focus on the *next logical implementation step* (e.g., "Integrate the now-complete `CharacterPanel` into the main layout"), confident that all necessary pieces are in place.

## 4. Guidelines for Prompting the `v0.dev` Agent

Effective prompts are crucial for successful collaboration.

*   **Assume a Complete Toolkit:** Always formulate prompts with the assumption that the agent has a complete and functional set of tools to work with. The prompt should not ask it to find or fix missing pieces.
*   **Focus on the "What," Not the "How":** Clearly define the desired outcome (e.g., "Create a sidebar navigation that controls which panel is displayed"). Trust the agent to handle the implementation details (e.g., writing the `useState` hook and conditional rendering logic).
*   **Reference the Specs:** When asking the agent to work with a component, reference the `SpecLang` document in the `specs/` directory. This gives the agent access to the component's core purpose and creative intent.
