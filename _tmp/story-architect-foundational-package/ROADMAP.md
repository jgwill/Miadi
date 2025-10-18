# Story Architect Foundational Package Roadmap

## Phase 1: Foundational Types & Psychological Depth (Complete)
[x] The `v0.dev` agent has successfully established a sophisticated foundation by integrating the SCCP character psychology frameworks and the core principles from the `llms` knowledge base (`Creative Orientation`, `RISE Framework`, `Narrative Remixing`) into the package's type system.

---

## Phase 2: Manifesting Agent Psychology in the UI (Superseded)

**Note**: This phase outlined the conceptual creation of UI components. It has been superseded by the more concrete migration and integration plan in Phase 3, which leverages existing components from the `Story_Architect_AI` and `Lattice_Echo_Refractor` projects.

---

## Phase 3: Integration of Story Architect & Lattice Echo Refractor (Active)

**Objective**: To enrich the foundational package by integrating the concrete application components from `Story_Architect_AI` and the dynamic persona-interpretation capabilities from `Lattice_Echo_Refractor`. Each migration will be preceded by a `SpecLang` definition guided by the RISE framework, created in the `/specs` directory.

### Migration & Specification Tasks

*   **Component: `CharacterPanel.tsx`** (from `Story_Architect_AI`)
    *   `[x]` **Spec:** Create [`specs/spec.CharacterPanel.md`](./specs/spec.CharacterPanel.md)
    *   `[x]` **Migrate:** Move component to `src/components/panels/`
*   **Component: `WorldPanel.tsx`** (from `Story_Architect_AI`)
    *   `[x]` **Spec:** Create [`specs/spec.WorldPanel.md`](./specs/spec.WorldPanel.md)
    *   `[x]` **Migrate:** Move component to `src/components/panels/`
*   **Component: `DialoguePanel.tsx`** (from `Story_Architect_AI`)
    *   `[x]` **Spec:** Create [`specs/spec.DialoguePanel.md`](./specs/spec.DialoguePanel.md)
    *   `[x]` **Migrate:** Move component to `src/components/panels/`
*   **Component: `EditorPanel.tsx`** (from `Story_Architect_AI`)
    *   `[x]` **Spec:** Create [`specs/spec.EditorPanel.md`](./specs/spec.EditorPanel.md)
    *   `[x]` **Migrate:** Move component to `src/components/panels/`
*   **Component: `PersonaCard.tsx`** (from `Lattice_Echo_Refractor`)
    *   `[x]` **Spec:** Create [`specs/spec.PersonaCard.md`](./specs/spec.PersonaCard.md)
    *   `[x]` **Migrate:** Move component to `src/components/agents/`
*   **Service: `geminiService.ts`** (from `Story_Architect_AI`)
    *   `[x]` **Spec:** Create [`specs/spec.geminiService.md`](./specs/spec.geminiService.md)
    *   `[x]` **Migrate:** Move service to `src/services/`
*   **Service: TTS & Persona Interpretation** (from `Lattice_Echo_Refractor`)
    *   `[x]` **Spec:** Create [`specs/spec.ttsService.md`](./specs/spec.ttsService.md)
    *   `[x]` **Migrate:** Integrate `ttsConfig.ts` and related services into `src/services/`
