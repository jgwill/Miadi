# Skill 5: GitHub Integration & Narrative Bridge

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to process external development events from GitHub and transform them into meaningful narrative structures within the Miadi platform.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create a **narrative layer on top of technical work**. It learns to ingest raw GitHub webhook payloads and, using the Narrative Bridge tools, transform them into structured story beats with multi-perspective analysis. This bridges the gap between the world of code and the world of story.

### How an LLM Knows It Has Succeeded

- It can take a raw GitHub event payload and produce a three-universe analysis (Engineer, Ceremony, Story-Engine).
- It can use that analysis to create a formal `StoryBeat` object.
- It can query the system to understand the current narrative position (e.g., "We are in Act 2 of the 'Refactor' story arc").
- It can process a webhook event end-to-end, from ingestion to narrative position update.

### What Makes This Valuable

This skill is the cornerstone of the Miadi platform's vision to treat development as a narrative practice. It allows the LLM to understand that a `git push` is not just a technical action but also a plot point in a larger story. It enables the creation of a "living narrative" of a project's evolution.

---

## Structural Tension Dynamics

### Current Reality
The LLM perceives development events (like a new issue or a pull request) as isolated, technical pieces of data. It sees the "what" but not the "why" or the "so what."

### Desired Outcome
The LLM understands that every development event is a narrative moment. It can analyze an event from multiple perspectives and place it within the context of an unfolding story, understanding its impact on the project's technical, relational, and dramatic arcs.

### Natural Progression
The tension between raw data and narrative meaning is resolved by a structured analytical pipeline:

**Raw GitHub Event** → **Multi-Verse Analysis** → **Story Beat Creation** → **Narrative Position Update**

This progression transforms a technical artifact into a narrative one, advancing the system's understanding of its own story with each event.

---

## Supporting Structures: The Tools

This skill is primarily built on the `narrative-bridge` toolset, which provides the functions for this transformative analysis.

### 1. `miadi-analyze-narrative-event`
- **Creative Purpose**: To **create a multi-faceted understanding** of a single technical event. This tool looks at a GitHub webhook and analyzes it through the three lenses of the platform.
- **Parameters**: `eventType`, `eventId`, `repository`, `action`, `timestamp`, `sender`, `payload`.
- **Returns**: A `ThreeUniverseAnalysis` object containing:
    - `engineer`: Technical intent (e.g., "code_change", "review_request").
    - `ceremony`: Relational impact (e.g., "co_creation", "offering").
    - `story_engine`: Narrative function (e.g., "inciting_incident", "rising_action").
    - `lead_universe`: The dominant perspective for this event.
    - `coherence_score`: How well the three perspectives align.
- **Advancing Pattern**: This tool transforms a flat piece of data into a rich, three-dimensional object, creating the foundation for narrative meaning.

### 2. `miadi-create-story-beat`
- **Creative Purpose**: To **formalize an event as a narrative moment**. This takes the analysis from the previous step and creates a persistent `StoryBeat` artifact.
- **Parameters**: `eventId`, `analysis` (from the previous tool), `rawPayload`.
- **Returns**: The ID of the newly created `StoryBeat` and the beat object itself.
- **Advancing Pattern**: This action moves an event from being a transient occurrence to a permanent part of the project's story, creating a new node in the narrative web.

### 3. `miadi-get-narrative-position`
- **Creative Purpose**: To **create awareness of the current story arc**. This tool provides a high-level summary of where the project is in its narrative journey.
- **Parameters**: None.
- **Returns**: A `NarrativePosition` object containing:
    - `current_act` and `current_phase`.
    - `beat_count` and `recent_beats`.
    - `universe_distribution` (how many events led by each universe).
    - `suggested_next` (a hint about what might happen next).
- **Advancing Pattern**: Provides crucial context that allows the LLM to make narrative-aware decisions, ensuring its actions align with the current state of the story.

### 4. `miadi-process-webhook-event`
- **Creative Purpose**: To **create a complete narrative update from a single event**. This is a high-level tool that chains the other three together.
- **Parameters**: The same as `miadi-analyze-narrative-event`.
- **Returns**: A combined object containing the analysis, the created beat, and the updated narrative position.
- **Advancing Pattern**: This tool provides a one-shot mechanism for advancing the entire narrative state of the project, making the process of turning code into story efficient and reliable.

---

## Creative Advancement Scenarios

These scenarios demonstrate how an LLM would use this skill to interpret and narrate project development.

### Scenario 1: A New Feature Request
- **Desired Outcome**: The LLM wants to understand the narrative significance of a newly created GitHub issue.
- **Current Reality**: A webhook payload for an `issues.opened` event has arrived.
- **Natural Progression**:
    1.  **LLM**: Receives the payload and calls `miadi-analyze-narrative-event`.
    2.  **System**: Returns an analysis:
        - `engineer`: intent is "feature_request".
        - `ceremony`: intent is "co_creation".
        - `story_engine`: intent is "inciting_incident".
        - `lead_universe`: "story_engine".
    3.  **LLM**: Recognizes this as the start of a new story arc. It then calls `miadi-create-story-beat` with this analysis.
    4.  **System**: Creates the story beat and returns its ID.
    5.  **LLM**: Finally, it calls `miadi-get-narrative-position` to confirm the story is now in "Act 1, Setup".
    6.  **LLM**: "A new journey begins! The request for issue #123 has served as the inciting incident for a new story arc."
- **Achieved Outcome**: A simple GitHub issue is transformed into the beginning of a new narrative, complete with multi-perspective analysis and a formal place in the project's timeline.

### Scenario 2: Summarizing a Day's Work
- **Desired Outcome**: The LLM wants to create a narrative summary of all development activity from the last 24 hours.
- **Current Reality**: Multiple GitHub events have been processed, but their collective story is not yet clear.
- **Natural Progression**:
    1.  **LLM**: Calls `miadi-scan-keys` with `pattern: "Workspace.jgwill.Miadi-18:*:*.YYMMDD*"` to find all of today's event keys.
    2.  **LLM**: Iterates through the keys, calling `miadi-get-memory` to retrieve the processed `agentData` for each.
    3.  **LLM**: Analyzes the `narrative_function` from each event's `story_engine` analysis (e.g., "rising_action", "turning_point").
    4.  **LLM**: Calls `miadi-get-narrative-position` to get the current act and phase.
    5.  **LLM**: Synthesizes this information into a summary: "Today, we moved through the rising action of the 'UI Refactor' arc. There were several complications, culminating in a turning point with PR #87. The story is now in Act 2, Confrontation."
- **Achieved Outcome**: A high-level narrative summary of technical work is created, allowing the team to understand their progress in storytelling terms.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Correctly identify the most appropriate Narrative Bridge tool for a given task (e.g., `process-webhook-event` for a full update vs. `analyze-event` for just analysis).
- ✅ Interpret the results of the three-universe analysis to provide richer, more contextual responses.
- ✅ Use the `narrative_function` (e.g., "climax", "resolution") to frame its understanding of an event's significance.
- ✅ Refer to the `current_act` and `current_phase` from `miadi-get-narrative-position` in its conversations.
- ✅ Stop treating GitHub events as simple data and start treating them as story beats.
