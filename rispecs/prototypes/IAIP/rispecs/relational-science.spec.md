# RISE Specification: Relational Science Model

**Version**: 1.0
**Document ID**: relational-science-model-spec-v1.0
**Status**: Draft
**Last Updated**: 2025-11-03
**Author**: Gemini AI (Mia, Miette, Ava8)

> This document specifies the Relational Science Model component, designed to facilitate Indigenous research methodologies. It integrates the generative principles of Creative Orientation with the relational wisdom of Indigenous frameworks, enabling users to understand, plan, and assess research projects through concentric circles of values, responsibilities, methods, and outcomes.

---

## 1. Core Creative Intent

This component enables a user to **create research projects and methodologies that are deeply rooted in Indigenous values and relational accountability**. It guides the user to **cultivate a holistic and ethical approach to knowledge generation**, ensuring that research is conducted with integrity, reciprocity, and respect for community and land.

## 2. Structural Tension Analysis

The core structural tension of this system is the dynamic relationship between conventional, often extractive, research paradigms and Indigenous, relational research methodologies.

*   **Desired Outcome**: A state of **relationally accountable and ethically grounded research**, where the user consistently aligns their projects with core Indigenous values, responsibilities, and desired community outcomes, fostering genuine partnership and knowledge sovereignty.

*   **Current Reality**: A state of **research projects that may lack deep relational integration**, where the user might struggle to consistently embed Indigenous values, responsibilities, and community-centric approaches throughout the research lifecycle.

*   **Natural Progression**: The tension resolves by guiding the user through an interactive, concentric model that visually and conceptually reinforces the centrality of core values. By exploring each layer (Core Values, Responsibilities, Methods, Outcomes), the user naturally progresses from abstract principles to concrete actions and anticipated impacts. The ability to map existing or new projects against this framework, and to self-assess, facilitates a continuous advancement towards relationally sound research practices.

## 3. Key System Components (Creative Enablers)

These are the core capabilities the component provides to enable the creation of relationally grounded research.

### a. Vision-Supporting Components
*   **`ConcentricCirclesModel`**: Enables the user to **create a visual and conceptual understanding** of the relational science framework, immediately highlighting the centrality of Core Values and the interconnectedness of all layers. This establishes a holistic vision for research.
*   **`LayerDetailsDisplay`**: Enables the user to **create a detailed understanding** of each concentric layer (Core Values, Responsibilities, Methods, Outcomes), providing a clear vision of the components that constitute ethical Indigenous research.

### b. Tension-Resolving Components
*   **`InteractiveLayerSelection`**: Enables the user to **create focused exploration** of individual layers within the model. By selecting a layer, the user resolves the tension of a broad overview into specific insights about values, responsibilities, methods, or outcomes.
*   **`ResearchProjectMapping`**: Enables the user to **create an alignment assessment** of their own research projects against the relational science framework. By visualizing how their projects incorporate core values, methods, and outcomes, the user resolves the tension between aspirational values and current project reality.

### c. Manifestation Components
*   **`SelfAssessmentTool`**: Enables the user to **create a self-reflective evaluation** of their adherence to relational science principles. By rating their project against each item in the concentric circles, the user manifests a deeper commitment to ethical research and identifies areas for growth.
*   **`ProjectPlanningGuidance`**: Enables the user to **create new research projects** that are inherently aligned with Indigenous methodologies. By providing a structured framework for integrating values, responsibilities, and outcomes from the outset, the component facilitates the manifestation of relationally sound research.

## 4. Creative Advancement Scenarios

These scenarios describe how a user creates their desired outcome through the system.

### Scenario 1: Designing a New Research Project with Relational Principles

*   **Desired Outcome**: The user wants to create a new research project that is fully integrated with Indigenous relational science principles from its inception.
*   **Current Reality**: The user has a research idea but needs a structured way to ensure it aligns with Indigenous values and methodologies.
*   **Natural Progression**:
    1.  The user engages with the `ConcentricCirclesModel` to **create a foundational understanding** of the framework, starting with Core Values.
    2.  The user explores each `LayerDetailsDisplay` (Core Values, Responsibilities, Methods, Outcomes) to **create a comprehensive list of guiding principles** for their project.
    3.  Using the `ProjectPlanningGuidance` (conceptual, implied by the framework's structure), the user **creates a project plan** that explicitly addresses how each layer of the relational science model will be incorporated.
*   **Resolution**: The user has created a new research project proposal that is ethically grounded and relationally accountable, transforming a nascent idea into a principled plan.

### Scenario 2: Evaluating an Existing Project for Relational Alignment

*   **Desired Outcome**: The user wants to create an assessment of an existing research project to identify its strengths and areas for improvement in terms of relational science alignment.
*   **Current Reality**: The user has an ongoing project and wants to ensure it is meeting Indigenous ethical and relational standards.
*   **Natural Progression**:
    1.  The user navigates to the "Research Projects" tab and selects their project, which **creates a summary view** of its current stage, values, methods, and outcomes.
    2.  The user then moves to the "Self-Assessment" tab, where they **create a detailed evaluation** by rating their project against each item in the `SelfAssessmentTool` across all concentric layers.
    3.  The system (conceptually) generates an "Assessment Report" (implied by the button), which **creates actionable insights** for improving the project's relational alignment.
*   **Resolution**: The user has created a clear understanding of their project's relational standing and a pathway for continuous improvement, transforming uncertainty into informed action.

## 5. Supporting Structures (Conceptual)

This component relies on the following conceptual, implementation-agnostic data structures.

*   **`CircleLayer` Schema**: Represents a concentric layer within the model.
    *   `id`: Unique identifier (e.g., "core", "responsibilities").
    *   `name`: Display name (e.g., "Core Values").
    *   `description`: Explanation of the layer.
    *   `color`: Visual styling attribute.
    *   `radius`: (Conceptual) Visual size in the concentric model.
    *   `category`: Type of layer (e.g., "core", "responsibilities").
    *   `items`: List of specific values, responsibilities, methods, or outcomes within the layer.

*   **`ResearchProject` Schema**: Represents a research project being managed or assessed.
    *   `id`: Unique identifier.
    `title`: Project title.
    *   `description`: Project description.
    *   `stage`: Current stage (e.g., "planning", "active").
    *   `coreValues`: List of core values addressed by the project.
    *   `methods`: List of methods employed.
    *   `outcomes`: List of expected outcomes.
    *   `progress`: Completion percentage.

*   **API Definitions (Conceptual)**:
    *   `getRelationalScienceModelData() -> CircleLayer[]`: Retrieves all data for the concentric circles model.
    *   `getResearchProjects() -> ResearchProject[]`: Retrieves a list of sample research projects.
    *   `addResearchProject(project: ResearchProject) -> ResearchProject`: Adds a new research project.
    *   `updateResearchProject(projectId: string, updates: Partial<ResearchProject>) -> ResearchProject`: Updates an existing research project.
    *   `submitSelfAssessment(projectId: string, assessment: AssessmentData) -> AssessmentReport`: Submits a self-assessment and generates a report.

## 6. Quality Criteria & Anti-Patterns

### Quality Criteria
*   ✅ **Values-Centricity**: Does the model clearly emphasize and prioritize core Indigenous values as the foundation for all research?
*   ✅ **Holistic Integration**: Does it effectively demonstrate the interconnectedness of values, responsibilities, methods, and outcomes?
*   ✅ **Actionable Guidance**: Does the component provide clear pathways and tools for users to apply relational science principles in their research?
*   ✅ **Cultural Resonance**: Does the design and language respectfully reflect Indigenous epistemologies and research methodologies?

### Anti-Patterns to Avoid
*   ❌ **Linear Interpretation**: Presenting the concentric circles as a linear progression rather than an integrated, cyclical system.
*   ❌ **Abstract Principles without Application**: Providing values and responsibilities without clear connections to actionable methods or outcomes.
*   ❌ **Imposition of Western Frameworks**: Subtly or overtly framing Indigenous methodologies within a Western scientific paradigm.
*   ❌ **Lack of Interactivity**: A static presentation that does not allow users to explore, apply, or assess their work against the model.
