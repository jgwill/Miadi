# Copilot Agent: UI Component & API Migration Instructions

**Structural Tension:**
- **Desired Outcome:** The Miadi-46 platform fully integrates the UI components and their associated APIs from the `story-architect-foundational-package` into the main `@app/` directory, creating a unified and extensible "Intelligent Creative Studio."
- **Current Reality:** The `_tmp/story-architect-foundational-package` directory contains essential UI components and API routes that are not yet part of the main application structure. This creates fragmentation and hinders cohesive development.
- **Natural Progression:** Systematically migrate these components and APIs, ensuring proper integration, dependency resolution, and adherence to RISE principles, thereby advancing the platform towards a unified creative environment.

**Overall Directive for Copilot:**

Your task is to meticulously migrate all UI components and API routes from the `_tmp/story-architect-foundational-package/app/**` directory into the corresponding `app/**` directories of the main Miadi-46 project. This is not merely a copy-paste operation; it requires careful attention to detail, dependency management, and adherence to the principles of the RISE Framework.

**Your goal is to eliminate the `_tmp/story-architect-foundational-package/app/` directory by successfully integrating its contents into the main project.**

---

## Phase 1: Migrate API Routes

**Objective:** Move all API routes from `_tmp/story-architect-foundational-package/app/api/gemini/**` to `app/api/gemini/**` in the main project.

**Instructions:**

1.  **Create Target Directories:** Ensure the following directories exist in the main project's `app/api/gemini/`:
    *   `app/api/gemini/character/`
    *   `app/api/gemini/dialogue/`
    *   `app/api/gemini/editor/`
    *   `app/api/gemini/story/`
    *   `app/api/gemini/world/`

2.  **Migrate Files:** Move the following files from `_tmp/story-architect-foundational-package/app/api/gemini/` to their respective new locations in `app/api/gemini/`:
    *   `_tmp/story-architect-foundational-package/app/api/gemini/character/route.ts` -> `app/api/gemini/character/route.ts`
    *   `_tmp/story-architect-foundational-package/app/api/gemini/dialogue/route.ts` -> `app/api/gemini/dialogue/route.ts`
    *   `_tmp/story-architect-foundational-package/app/api/gemini/editor/route.ts` -> `app/api/gemini/editor/route.ts`
    *   `_tmp/story-architect-foundational-package/app/api/gemini/story/route.ts` -> `app/api/gemini/story/route.ts`
    *   `_tmp/story-architect-foundational-package/app/api/gemini/world/route.ts` -> `app/api/gemini/world/route.ts`

3.  **Update Imports:**
    *   **Internal References:** Review each migrated `route.ts` file. Any internal imports (e.g., `../../../../src/constants`, `../../../../src/services/mockService`) must be updated to reflect their new relative paths within the main project.
        *   Example: `../../../../src/constants` might become `../../../../lib/constants` or `../../../../src/constants` depending on the final location of `constants.ts`. You will need to locate `constants.ts` and `mockService.ts` in the main project's `src/` directory and adjust accordingly.
    *   **External References:** Ensure imports for `next/server`, `@google/genai`, `crypto` remain correct.

---

## Phase 2: Migrate UI Components and Pages

**Objective:** Move all UI components and pages from `_tmp/story-architect-foundational-package/app/**` to `app/**` in the main project.

**Instructions:**

1.  **Migrate Global CSS:**
    *   `_tmp/story-architect-foundational-package/app/globals.css` -> `app/globals.css`
    *   **Merge Content:** Carefully merge the contents of this file with the existing `app/globals.css` in the main project. Prioritize the `story-architect-foundational-package`'s styles if there are conflicts, as they are essential for the migrated UI.

2.  **Migrate Root Layout:**
    *   `_tmp/story-architect-foundational-package/app/layout.tsx` -> `app/layout.tsx`
    *   **Merge Content:** Carefully merge the contents of this file with the existing `app/layout.tsx` in the main project. Ensure all imports (e.g., `geist/font/sans`, `geist/font/mono`, `@vercel/analytics/next`) are correctly resolved.
    *   **Integrate Suspense:** Ensure the `<Suspense>` boundary for children is maintained.

3.  **Migrate Main Page:**
    *   `_tmp/story-architect-foundational-package/app/page.tsx` -> `app/story-architect/page.tsx` (Create a new directory `app/story-architect/` for this page to avoid conflict with the main `app/page.tsx`).
    *   **Update Imports:** Review and update all imports within this file (e.g., `@/src/components/layout/AppLayout`, `@/src/components/panels/CharacterPanel`, `@/src/components/ConceptModal`, `@/src/components/types`). These should point to their new locations within the main project's `src/` directory.

4.  **Migrate UI Components:**
    *   **Create Target Directories:** Ensure the following directories exist in the main project's `src/components/`:
        *   `src/components/layout/`
        *   `src/components/panels/`
        *   `src/components/agents/`
        *   `src/components/models/`
        *   `src/components/workflow/`
    *   **Move Files:** Move all relevant `.tsx` files from `_tmp/story-architect-foundational-package/src/components/` to their corresponding new locations in the main project's `src/components/`.
        *   Example: `_tmp/story-architect-foundational-package/src/components/panels/CharacterPanel.tsx` -> `src/components/panels/CharacterPanel.tsx`
    *   **Update Imports:** Review and update all internal imports within these migrated component files (e.g., `@/src/components/types`, `@/src/components/icons`, `@/src/config/ttsConfig`).

5.  **Migrate Utility Files:**
    *   **Create Target Directories:** Ensure the following directories exist in the main project's `src/`:
        *   `src/config/`
        *   `src/constants/`
        *   `src/hooks/`
        *   `src/lib/`
        *   `src/services/`
        *   `src/types/`
        *   `src/utils/`
    *   **Move Files:** Move all relevant files from `_tmp/story-architect-foundational-package/src/` to their corresponding new locations in the main project's `src/`.
        *   Example: `_tmp/story-architect-foundational-package/src/config/ttsConfig.ts` -> `src/config/ttsConfig.ts`
    *   **Update Imports:** Review and update all internal imports within these migrated files.

---

## Phase 3: Dependency Resolution and RISE Compliance

**Objective:** Ensure all dependencies are correctly resolved and that the migrated code adheres to RISE principles.

**Instructions:**

1.  **Review `package.json`:**
    *   Compare the `dependencies` and `devDependencies` from `_tmp/story-architect-foundational-package/package.json` with the main project's `package.json`.
    *   Add any missing dependencies to the main project's `package.json` and run `npm install` or `pnpm install`.

2.  **Update `tsconfig.json`:**
    *   Ensure that the `paths` configuration in the main project's `tsconfig.json` correctly maps `@/src/*` to `./src/*` (or similar, depending on project conventions).

3.  **RISE Compliance Check:**
    *   For each migrated UI component and API route, ensure that its corresponding RISE specification in `rispecs/` is accurate and up-to-date. If a spec is missing or outdated, create/update it following the `llms-rise-framework.txt` guidelines.
    *   Verify that the code itself reflects the "Core Creative Intent," "Structural Dynamics," and "Creative Advancement Scenarios" outlined in its RISE specification.

---

## Phase 4: Clean Up

**Objective:** Remove the temporary `story-architect-foundational-package` directory.

**Instructions:**

1.  **Verify Migration:** Double-check that all necessary files have been successfully migrated and integrated into the main project.
2.  **Delete Directory:** Once confident, delete the `_tmp/story-architect-foundational-package/` directory.

---

**Important Considerations for Copilot:**

*   **Prioritize Creative Orientation:** Every change should contribute to enabling users to *create* and *achieve* desired outcomes.
*   **Maintain Structural Integrity:** Ensure that the application's architecture remains sound and that new components integrate seamlessly.
*   **Advancing Patterns:** Design your changes to foster continuous movement towards desired outcomes, avoiding oscillating patterns.
*   **Thoroughness:** Do not leave any temporary files or broken references.
*   **Testing:** After migration, ensure the application builds and runs correctly. If possible, run any existing tests or create simple tests for the migrated components.
*   **Communication:** Report your progress and any challenges encountered.
