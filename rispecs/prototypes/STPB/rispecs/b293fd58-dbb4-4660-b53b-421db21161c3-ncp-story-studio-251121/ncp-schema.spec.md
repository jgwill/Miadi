# NCP Schema Specification

> **RISE Framework Document** | Version 1.0
> 
> Defines the Narrative Context Protocol data model that forms the foundation of NCP Story Studio.

---

## Desired Outcome Definition

### What This Enables Users to Create

A **complete narrative structure** that separates deep thematic meaning (Subtext) from audience-facing presentation (Storytelling), allowing writers to maintain authorial intent while freely exploring creative expression.

### How They'll Know They've Achieved This

- Stories have clear separation between what they mean and how they're told
- All narrative elements connect through perspectives
- Thematic consistency emerges from structural relationships
- Data can be exported and shared across systems

### What Makes This Valuable

The NCP schema makes invisible narrative structures visible and editable. It's the difference between having an intuition about story and having a precise vocabulary for it.

---

## Core Schema Philosophy

### Subtext vs. Storytelling Separation

| **Subtext** | **Storytelling** |
|-------------|------------------|
| Underlying thematic meaning | Explicit narrative presentation |
| Represents authorial intent | Shapes audience experience |
| Ensures structural coherence | Allows stylistic flexibility |

This separation is critical because training AI on storytelling alone captures only surface "flavoring" without structural essence.

---

## Type Definitions

### Story (Root Object)

\`\`\`typescript
interface Story {
  id: string;              // Unique identifier (e.g., "story_123e4567")
  title: string;           // Human-readable title
  genre: string;           // Genre classification
  logline: string;         // One-sentence story summary
  created_at: string;      // ISO 8601 timestamp
  narratives: Narrative[]; // One or more narrative structures
}
\`\`\`

**Natural Progression**: A Story contains Narratives. Most stories have one central narrative, but complex works (like *The Empire Strikes Back* or *Barbie*) may have multiple interconnected Storyforms.

---

### Narrative

\`\`\`typescript
interface Narrative {
  id: string;
  title: string;
  subtext: Subtext;        // Deep structure
  storytelling: Storytelling; // Presentation layer
}
\`\`\`

---

### Subtext (Deep Structure)

Subtext aspects focus on the thematic framework and deeper meaning underlying a narrative.

\`\`\`typescript
interface Subtext {
  perspectives: Perspective[];
  players: Player[];
  dynamics: Dynamic[];
  storypoints: StoryPoint[];
  storybeats: StoryBeat[];
}
\`\`\`

---

### Perspective

Where the author positions the source of conflict to communicate the story's intended meaning.

\`\`\`typescript
interface Perspective {
  id: string;
  pov?: 'i' | 'you' | 'we' | 'they';  // Author structural POV
  summary?: string;                     // Label/name
  storytelling?: string;                // Description
  throughline?: string;                 // UI convenience field
}
\`\`\`

**The Four Perspectives**:
| POV | Context | Meaning |
|-----|---------|---------|
| `i` | Main Character | Personal internal conflict |
| `you` | Influence Character | Challenge to worldview |
| `we` | Relationship Story | Bond/conflict between MC and IC |
| `they` | Objective Story | External plot everyone participates in |

---

### Player

Characters whose actions reveal deeper thematic layers.

\`\`\`typescript
interface Player {
  id: string;
  name: string;
  role: string;              // Narrative function
  visual?: string;           // Visual description
  audio?: string;            // Voice/sound description
  summary?: string;          // Character summary
  storytelling?: string;     // How presented to audience
  perspectives?: { perspective_id: string }[];  // Linked perspectives
  motivations?: {
    narrative_function: string;
    illustration: string;
    storytelling?: string;
  }[];
}
\`\`\`

---

### Dynamic

High-level narrative forces that shape the story's structural framework.

\`\`\`typescript
interface Dynamic {
  id: string;
  dynamic: DynamicType;     // Type of dynamic
  vector: VectorType;       // Direction/choice made
  summary?: string;
  storytelling?: string;
}

type DynamicType = 
  | 'main_character_resolve'
  | 'influence_character_resolve'
  | 'main_character_growth'
  | 'main_character_approach'
  | 'problem_solving_style'
  | 'story_limit'
  | 'story_driver'
  | 'story_outcome'
  | 'story_judgment';

type VectorType = 
  | 'change' | 'steadfast'
  | 'stop' | 'start'
  | 'do_er' | 'be_er'
  | 'linear' | 'holistic'
  | 'optionlock' | 'timelock'
  | 'action' | 'decision'
  | 'success' | 'failure'
  | 'good' | 'bad';
\`\`\`

**Example**:
\`\`\`json
{
  "dynamic": "Story Outcome",
  "vector": "Success",
  "summary": "The story resolves with the goal achieved.",
  "storytelling": "Michael finally opens up, allowing his own progress."
}
\`\`\`

---

### StoryPoint

Defined structural elements representing spatial aspects of a narrative.

\`\`\`typescript
interface StoryPoint {
  id: string;
  appreciation: AppreciationType;    // Structural role
  narrative_function: NarrativeFunction;  // What drives it
  illustration?: string;             // Concrete example
  summary?: string;
  storytelling?: string;
  perspectives?: { perspective_id: string }[];
  custom_appreciation?: string;      // User-defined label
  custom_narrative_function?: string;
}
\`\`\`

**Appreciation Types** (subset):
- `domain`, `concern`, `issue`
- `problem`, `solution`, `symptom`, `response`
- `catalyst`, `inhibitor`
- `unique_ability`, `critical_flaw`
- `story_goal`, `story_consequence`
- `initial_story_driver`, `midpoint_story_driver`, `concluding_story_driver`
- `signpost`, `progression`, `event`

---

### StoryBeat

Temporal elements that demonstrate how the narrative unfolds over time.

\`\`\`typescript
interface StoryBeat {
  id: string;
  appreciation: 'signpost' | 'progression' | 'event';
  sequence: number;              // Order (1-4 for signposts, 1-16 for progressions, 1-64 for events)
  narrative_function: NarrativeFunction;
  illustration?: string;
  summary?: string;
  storytelling?: string;
  tones?: {
    abstraction: 'situation' | 'action' | 'justification' | 'opinion';
    spatial: 'potential' | 'resistance' | 'current' | 'power';
    temporal: 'expression' | 'experimentation' | 'integration' | 'transcendence';
  };
  perspectives?: { perspective_id: string }[];
}
\`\`\`

**Tones** add dimensional flavor to beats:
- **Abstraction**: How concrete vs. philosophical
- **Spatial**: Energy dynamics
- **Temporal**: Stage of development

---

### Storytelling (Presentation Layer)

\`\`\`typescript
interface Storytelling {
  overviews: Overview[];
  moments: Moment[];
}

interface Overview {
  id: string;
  summary: string;
  storytelling: string;
}

interface Moment {
  id: string;
  summary?: string;
  synopsis?: string;
  setting?: string;
  timing?: string;
  audience_experiential_pov?: ExperientialPOV;
  storybeats?: { sequence: number; storybeat_id: string }[];
}

type ExperientialPOV = 
  | 'first_person_central'
  | 'first_person_peripheral'
  | 'second_person'
  | 'third_person_limited'
  | 'third_person_objective'
  | 'third_person_omniscient';
\`\`\`

---

## Narrative Functions

The engines of conflict. A comprehensive enum covering all thematic processes:

\`\`\`typescript
type NarrativeFunction =
  // Domains
  | 'universe' | 'physics' | 'psychology' | 'mind'
  // Concerns
  | 'past' | 'present' | 'future' | 'progress'
  | 'memory' | 'understanding' | 'conceptualizing' | 'being'
  | 'obtaining' | 'becoming' | 'doing' | 'learning' | 'conceiving'
  // Mental states
  | 'conscious' | 'subconscious' | 'preconscious'
  // Elements (extensive list including):
  | 'faith' | 'disbelief' | 'logic' | 'feeling'
  | 'help' | 'hinder' | 'cause' | 'effect'
  | 'trust' | 'control' | 'order' | 'chaos'
  // ... 100+ more
\`\`\`

---

## UI Helper Types

\`\`\`typescript
type ViewMode = 
  | 'overview' 
  | 'perspectives' 
  | 'players' 
  | 'dynamics' 
  | 'storybeats' 
  | 'storypoints'
  | 'graph';

interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  agentName?: 'Mia' | 'Miette' | 'Ava8';
  content: string;
  timestamp: number;
}

interface StoryListItem {
  id: string;
  title: string;
  genre: string;
  logline: string;
  last_modified: string;
}
\`\`\`

---

## Validation Requirements

1. **Required Story Fields**: `id`, `title`, `genre`, `logline`, `created_at`, `narratives`
2. **Required Narrative Fields**: `id`, `title`, `subtext`, `storytelling`
3. **Required Subtext Arrays**: `perspectives`, `players`, `dynamics`, `storypoints`, `storybeats`
4. **StoryBeat Sequence Constraints**:
   - Signposts: 1-4
   - Progressions: 1-16
   - Events: 1-64

---

## Example Story Structure

\`\`\`json
{
  "id": "story_echoes_001",
  "title": "Echoes of the Past",
  "genre": "Mystery Thriller",
  "logline": "A hardened detective uncovers clues linking a cold case to his own haunting history.",
  "created_at": "2025-11-27T00:00:00Z",
  "narratives": [
    {
      "id": "narrative_main",
      "title": "Central Narrative",
      "subtext": {
        "perspectives": [
          {
            "id": "persp_mc",
            "pov": "i",
            "summary": "Michael Radford",
            "storytelling": "Michael has spent his life convincing himself that control is the key to survival."
          }
        ],
        "players": [...],
        "dynamics": [...],
        "storypoints": [...],
        "storybeats": [...]
      },
      "storytelling": {
        "overviews": [...],
        "moments": [...]
      }
    }
  ]
}
\`\`\`

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the data model adequately?**

This spec provides:
1. Complete TypeScript interface definitions
2. All enum values for constrained fields
3. Relationships between entities
4. Validation requirements
5. Example data structures

The schema succeeds when **every story element has a clear place** and **relationships between elements are explicit and navigable**.

---

## Related Specifications

- [app.spec.md](./app.spec.md) - How this schema is used in the application
- [story-views.spec.md](./story-views.spec.md) - How schema data is visualized
- [state-management.spec.md](./state-management.spec.md) - How schema data is managed in state
