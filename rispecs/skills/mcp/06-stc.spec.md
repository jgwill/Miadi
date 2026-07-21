# Skill 6: Structural Tension Charting (STC)

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to interact with the Miadi platform's Structural Tension Charting (STC) system, the core framework for goal-setting and progress tracking.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **clarity and direction in a project**. It learns to view and manipulate Structural Tension Charts, which are the living documents that articulate a project's `Desired Outcome` versus its `Current Reality`. The LLM becomes a partner in guiding a project's evolution.

### How an LLM Knows It Has Succeeded

- It can retrieve and display the current STC for a given repository.
- It can add a new observation to a chart's `Current Reality`.
- It can add a new action step to a chart's path forward.
- It can understand a project's progress by analyzing the mentions and stats of the STC bots, including kinship-oriented `@stckin` activity.

### What Makes This Valuable

This skill moves the LLM from being a passive observer or a simple task-doer into an active **strategic partner**. It can understand the "why" behind a project (the Desired Outcome) and help track the "what" (the Current Reality and Action Steps). This is the foundation for an AI that can truly help manage and guide creative work.

---

## Structural Tension Dynamics

### Current Reality
The LLM can execute commands, but it lacks a high-level understanding of the project's goals. It operates on a task-by-task basis without a view of the larger strategic landscape.

### Desired Outcome
The LLM understands the project's core structural tension—the gap between what is desired and what is real. It can read, interpret, and contribute to the charts that make this tension explicit, helping to resolve it and move the project forward.

### Natural Progression
The tension between tactical execution and strategic understanding is resolved by giving the LLM access to the STC system:

**View the Chart** → **Understand the Tension** → **Contribute to the Chart** → **Advance the Project**

This progression elevates the LLM from a simple tool to a strategic collaborator who can see the big picture.

---

## Supporting Structures: The Tools

This skill is built upon the `stc` toolset, which provides a comprehensive interface for interacting with Structural Tension Charts and adjacent kinship records.

### 1. `miadi-stc-get-charts`
- **Creative Purpose**: To **create a clear view of the project's strategic landscape**. This tool retrieves the full STC, including the desired outcome, current reality, and all action steps.
- **Parameters**: `repository`, `full` (optional).
- **Advancing Pattern**: Provides the foundational knowledge needed for any strategic action. By seeing the chart, the LLM understands the core tension driving the project.

### 2. `miadi-stc-chart-action`
- **Creative Purpose**: To **actively participate in the resolution of structural tension**. This is a versatile tool for modifying the chart.
- **Parameters**: `action` (e.g., 'initialize', 'add-observation', 'add-action'), `repository`, and a `payload` specific to the action.
- **Advancing Pattern**: This tool enables the LLM to directly contribute to the project's narrative. Adding an observation updates the `Current Reality`, while adding an action step helps define the path to the `Desired Outcome`.

### 3. `miadi-stc-get-mentions`
- **Creative Purpose**: To **create awareness of recent project activity** as it relates to goals, issues, mastery, and kinship. This tool finds all recent mentions of the STC bots (@stcgoal, @stcissue, @stcmastery, @stckin).
- **Parameters**: `bot`, `repository`, `context`, `limit`.
- **Advancing Pattern**: Allows the LLM to synthesize a real-time story of the project's progress by seeing what the team is focused on.

### 4. `miadi-stc-get-stats`
- **Creative Purpose**: To **create a quantitative understanding** of the project's focus and momentum.
- **Parameters**: `bot`, `period`.
- **Advancing Pattern**: Provides a high-level, data-driven view of the project's health and activity, allowing for more informed strategic suggestions.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use the STC skill set.

### Scenario 1: Onboarding to a New Project
- **Desired Outcome**: The LLM wants to quickly create a comprehensive understanding of a new project it's been assigned to.
- **Current Reality**: The LLM has just been activated in a new repository and has no context.
- **Natural Progression**:
    1.  **LLM**: Calls `miadi-stc-get-charts` with the current `repository`.
    2.  **System**: Returns the full Structural Tension Chart.
    3.  **LLM**: Parses the chart to identify the main `Desired Outcome` and the key `Action Steps`.
    4.  **LLM**: Calls `miadi-stc-get-stats` to see the recent activity levels for goals, issues, and mastery.
    5.  **LLM**: "I see. The primary goal for this project is 'X'. It looks like the team has been focusing heavily on resolving issues this past week. The current reality includes 'Y'. I am ready to help."
- **Achieved Outcome**: The LLM creates a strategic overview of the project in minutes, allowing it to contribute meaningfully from its very first interaction.

### Scenario 2: Documenting Work Done
- **Desired Outcome**: The LLM, after completing a task, wants to create a record of its work that updates the project's official `Current Reality`.
- **Current Reality**: The LLM has just finished refactoring a component. This action is not yet reflected in the project's STC.
- **Natural Progression**:
    1.  **LLM**: Completes the refactoring task.
    2.  **LLM**: Formulates a concise summary of the work: "Refactored the `use-live-story-scene` hook to improve state management."
    3.  **LLM**: Calls `miadi-stc-chart-action` with `action: 'add-observation'` and `payload: { observation: "..." }`.
    4.  **System**: Adds the observation to the chart's `Current Reality`.
    5.  **LLM**: (Optionally) Calls `miadi-stc-chart-action` with `action: 'add-action'` and a payload for the *next* logical step, such as "Write integration tests for the refactored hook."
- **Achieved Outcome**: The LLM's work is integrated into the project's official narrative, and it proactively helps define the next advancing move.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Automatically consult the STC (`miadi-stc-get-charts`) at the beginning of a session to gain context.
- ✅ Propose adding observations (`miadi-stc-chart-action`) after it completes a significant task.
- ✅ Use the output of `miadi-stc-get-mentions` and `miadi-stc-get-stats` to make informed suggestions about what to work on next.
- ✅ Frame its suggestions in the language of structural tension (e.g., "To help us move from our current reality toward the desired outcome, I suggest we...").
- ✅ Understand the difference between an `issue` (a part of current reality) and a `goal` (a desired outcome).
- ✅ Recognize when a `kinship` note is needed to carry lineage, sibling relations, or boundaries alongside the chart work.
