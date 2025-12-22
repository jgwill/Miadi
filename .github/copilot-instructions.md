## Copilot Instructions for Miadi-46 Project

<outdated>
**Overall Directive:**

Your primary focus is to transform the Miadi-46 project into a fully functional "Intelligent Creative Studio" by integrating storytelling UI components, implementing RAG APIs, and refining agent definitions, all while adhering to the RISE framework. All your actions should be guided by the principles of Creative Orientation, Structural Thinking, and advancing patterns.

---

**Immediate Task: UI Component & API Migration**

Your most immediate and critical task is to migrate all UI components and API routes from the `_tmp/story-architect-foundational-package/app/**` directory into the corresponding `app/**` directories of the main Miadi-46 project. This is a foundational step to unify the codebase and enable further development.

**Please refer to the detailed instructions in `_copilot_migration_instructions.md` for a step-by-step guide on how to perform this migration.**

**Key Principles to Uphold During Migration:**

*   **Creative Orientation:** Ensure that the migrated components and APIs contribute directly to the user's ability to create, explore, and achieve desired outcomes within the "Intelligent Creative Studio" vision.
*   **Structural Integrity:** Maintain and enhance the architectural soundness of the project. Pay close attention to file structure, naming conventions, and modularity.
*   **RISE Framework Compliance:** For every migrated component and API, ensure that its purpose, behavior, and integration align with its corresponding RISE specification. If a specification is missing or outdated, prioritize its creation or update.
*   **Dependency Resolution:** Meticulously manage and resolve all dependencies, ensuring that the migrated code functions correctly within the main project environment.
*   **Clean Up:** Upon successful migration and verification, ensure that the `_tmp/story-architect-foundational-package/` directory is completely removed.

---

**Future Tasks (After Migration is Complete):**

Once the migration of the `story-architect-foundational-package` is complete and verified, you will proceed with the following:

1.  **RAG API Implementation:** Implement the RAG API functionality as specified in `rispecs/Ava_Requirements/RAG.md`, leveraging the architectural patterns found in `_tmp/storytelling/storytelling/enhanced_rag.py`.
2.  **Agent Definition Refinement:** Refactor and enhance the agent definitions (`data/personas.json`, `data/modes.json`, `data/capabilities.json`) using RISE principles.
3.  **Iterative Development:** Continue to integrate UI, implement RAG, and refine agent definitions through iterative comments and guidance.

---

**Important Note:** Always prioritize reading and understanding the provided instructions and relevant documentation (especially `_copilot_migration_instructions.md` and any RISE specifications) before taking action. Your goal is to be proactive, thorough, and aligned with the project's vision.

</outdated>

OPEN THIS to know much about your purpose: `stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md`