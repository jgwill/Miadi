# Data Model Specification

> **RISE Framework Document** | Version 1.0
>
> Database schema and type definitions for the LightHouse Platform.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Persistent narrative data** that tracks their healing journey across phases, wounds, commitments, and community sharing.

### How They'll Know They've Achieved This

- Story beats persist and display on their spiral
- Wounds track through healing stages
- Commitments are recorded and renewable
- Shared stories appear on community lighthouse
- Witnessing is tracked

---

## Database Technology

- **Provider**: Neon (Serverless PostgreSQL)
- **Client**: `@neondatabase/serverless`
- **Connection**: Via `NEON_POSTGRES_URL` or `DATABASE_URL`

---

## Table Definitions

### users

\`\`\`sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Core authentication and identity.

---

### story_beats

\`\`\`sql
CREATE TABLE story_beats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  phase VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  text TEXT,
  color VARCHAR(7),
  metadata JSONB DEFAULT '{}',
  is_shared BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Core story entries from all four phases.

**Phase Values**:
- `yellow` (Inquiry)
- `violet` (Reflection)
- `white-gold` (Insight)
- `emerald` (Commitment)

**TypeScript Type**:
\`\`\`typescript
interface StoryBeat {
  id: string
  user_id: string
  phase: NarrativePhase
  content: string
  text?: string
  color?: string
  metadata?: Record<string, any>
  is_shared: boolean
  created_at: string
}

type NarrativePhase = "yellow" | "violet" | "white-gold" | "emerald"
\`\`\`

---

### shared_stories

\`\`\`sql
CREATE TABLE shared_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_beat_id UUID NOT NULL REFERENCES story_beats(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name TEXT,
  essence TEXT NOT NULL,
  theme TEXT,
  phase VARCHAR(50) NOT NULL,
  color VARCHAR(7) NOT NULL DEFAULT '#000000',
  scope VARCHAR(50) NOT NULL DEFAULT 'public_anonymized'
    CHECK (scope IN ('private', 'shared_with_named', 'shared_with_group', 'public_anonymized')),
  shared_with_users JSONB DEFAULT '[]',
  shared_with_groups JSONB DEFAULT '[]',
  can_respond BOOLEAN DEFAULT true,
  can_witness BOOLEAN DEFAULT true,
  show_author BOOLEAN DEFAULT true,
  expires_at TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  shared_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_shared_stories_user ON shared_stories(user_id);
CREATE INDEX idx_shared_stories_scope ON shared_stories(scope);
CREATE INDEX idx_shared_stories_theme ON shared_stories(theme);
CREATE INDEX idx_shared_stories_phase ON shared_stories(phase);
CREATE INDEX idx_shared_stories_active ON shared_stories(is_active, expires_at);
CREATE INDEX idx_shared_stories_shared_at ON shared_stories(shared_at DESC);
\`\`\`

**Purpose**: Stories shared with community (lighthouse beams).

**Scope Values**:
- `private` - Only creator sees
- `shared_with_named` - Specific users
- `shared_with_group` - Story circle members
- `public_anonymized` - Everyone, optionally anonymous

**TypeScript Type**:
\`\`\`typescript
interface SharedStory {
  id: string
  story_beat_id: string
  user_id: string
  author_name?: string
  essence: string
  theme?: string
  phase: NarrativePhase
  color: string
  scope: ShareScope
  shared_with_users?: string[]
  shared_with_groups?: string[]
  can_respond: boolean
  can_witness: boolean
  show_author: boolean
  expires_at?: string
  is_active: boolean
  shared_at: string
  created_at: string
  updated_at: string
}

type ShareScope = "private" | "shared_with_named" | "shared_with_group" | "public_anonymized"
\`\`\`

---

### story_responses

\`\`\`sql
CREATE TABLE story_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shared_story_id UUID NOT NULL REFERENCES shared_stories(id) ON DELETE CASCADE,
  responder_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  response_type VARCHAR(50) NOT NULL DEFAULT 'witness'
    CHECK (response_type IN ('witness', 'resonance', 'offering', 'reflection')),
  text TEXT,
  symbol TEXT,
  is_advice BOOLEAN DEFAULT false,
  is_witnessing BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_story_responses_shared_story ON story_responses(shared_story_id);
CREATE INDEX idx_story_responses_responder ON story_responses(responder_id);
\`\`\`

**Purpose**: Witnessing and responses to shared stories.

**Response Types**:
- `witness` - Pure witnessing presence
- `resonance` - "This resonates with me"
- `offering` - Offering support
- `reflection` - Reflective response

**TypeScript Type**:
\`\`\`typescript
interface StoryResponse {
  id: string
  shared_story_id: string
  responder_id: string
  response_type: ResponseType
  text?: string
  symbol?: string
  is_advice: boolean
  is_witnessing: boolean
  created_at: string
}

type ResponseType = "witness" | "resonance" | "offering" | "reflection"
\`\`\`

---

### story_circles

\`\`\`sql
CREATE TABLE story_circles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  facilitator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  participants JSONB DEFAULT '[]',
  invited JSONB DEFAULT '[]',
  capacity INTEGER DEFAULT 12,
  circle_type VARCHAR(50) NOT NULL DEFAULT 'ongoing',
  ceremony_schedule JSONB DEFAULT '[]',
  agreements JSONB DEFAULT '[]',
  commitment_rings JSONB DEFAULT '[]',
  is_public BOOLEAN DEFAULT false,
  requires_invitation BOOLEAN DEFAULT true,
  shared_stories JSONB DEFAULT '[]',
  collective_insights JSONB DEFAULT '[]',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Ceremonial groups for collective work.

**TypeScript Type**:
\`\`\`typescript
interface StoryCircle {
  id: string
  name: string
  facilitator_id: string
  participants: string[]
  invited: string[]
  capacity: number
  circle_type: CircleType
  agreements: string[]
  commitment_rings: string[]
  is_public: boolean
  requires_invitation: boolean
  shared_stories: string[]
  collective_insights: string[]
  active: boolean
  created_at: string
  updated_at: string
}

type CircleType = "ongoing" | "pop-up" | "seasonal" | "healing"
\`\`\`

---

### wounds

\`\`\`sql
CREATE TABLE wounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category VARCHAR(50) NOT NULL,
  origin_story TEXT,
  current_stage VARCHAR(50) NOT NULL DEFAULT 'acknowledged',
  stage_history JSONB DEFAULT '[]',
  brought_to_ceremony BOOLEAN DEFAULT FALSE,
  ceremony_sessions TEXT[] DEFAULT '{}',
  story_beats TEXT[] DEFAULT '{}',
  wisdom_gained TEXT,
  medicine_offered TEXT,
  witnessed_by TEXT[] DEFAULT '{}',
  witness_notes JSONB DEFAULT '[]',
  visibility VARCHAR(50) DEFAULT 'private',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Track healing journey for individual wounds.

**Category Values**:
- `betrayal`
- `abandonment`
- `shame`
- `grief`
- `injustice`
- `trauma`
- `ancestral`
- `spiritual`

**Stage Values** (Healing Spiral):
- `acknowledged` - Named and witnessed
- `feeling` - Allowing emotions to surface
- `understanding` - Seeing patterns and meaning
- `integrating` - Weaving into wholeness
- `transformed` - Become medicine for others

**TypeScript Type**:
\`\`\`typescript
interface Wound {
  id: string
  user_id: string
  name: string
  category: WoundCategory
  origin_story?: string
  current_stage: HealingStage
  stage_history: StageEntry[]
  brought_to_ceremony: boolean
  ceremony_sessions: string[]
  story_beats: string[]
  wisdom_gained?: string
  medicine_offered?: string
  witnessed_by: string[]
  witness_notes: WitnessNote[]
  visibility: Visibility
  created_at: string
  updated_at: string
}

type WoundCategory = "betrayal" | "abandonment" | "shame" | "grief" | "injustice" | "trauma" | "ancestral" | "spiritual"

type HealingStage = "acknowledged" | "feeling" | "understanding" | "integrating" | "transformed"

interface StageEntry {
  stage: HealingStage
  entered_at: string
  notes?: string
}
\`\`\`

---

### healing_milestones

\`\`\`sql
CREATE TABLE healing_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wound_id UUID NOT NULL REFERENCES wounds(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN (
    'breakthrough', 'setback', 'ceremony', 'witness', 'integration', 'transformation'
  )),
  description TEXT NOT NULL,
  ceremony_session_id UUID REFERENCES ceremony_sessions(id) ON DELETE SET NULL,
  story_beat_id UUID REFERENCES story_beats(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_healing_milestones_wound ON healing_milestones(wound_id);
CREATE INDEX idx_healing_milestones_user ON healing_milestones(user_id);
\`\`\`

**Purpose**: Track significant moments in healing journey.

**Milestone Types**:
- `breakthrough` - Major realization
- `setback` - Temporary regression (normal in healing)
- `ceremony` - Wound worked in ceremony
- `witness` - Someone witnessed the wound
- `integration` - Wound being woven into wholeness
- `transformation` - Wound becoming medicine

**TypeScript Type**:
\`\`\`typescript
interface HealingMilestone {
  id: string
  wound_id: string
  user_id: string
  type: MilestoneType
  description: string
  ceremony_session_id?: string
  story_beat_id?: string
  created_at: string
}

type MilestoneType = "breakthrough" | "setback" | "ceremony" | "witness" | "integration" | "transformation"
\`\`\`

---

### commitments

\`\`\`sql
CREATE TABLE commitments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  due_date TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Track Emerald Ring commitments.

---

### insights

\`\`\`sql
CREATE TABLE insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  source_phase VARCHAR(50),
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Captured insights from White-Gold phase.

---

### ceremony_sessions

\`\`\`sql
CREATE TABLE ceremony_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ceremony_type VARCHAR(50) NOT NULL,
  phase VARCHAR(50) NOT NULL DEFAULT 'preparation',
  content JSONB DEFAULT '{}',
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Track individual ceremony sessions (Four-Movement Vulnerability Ceremony).

---

### community_ceremony_sessions

\`\`\`sql
CREATE TABLE community_ceremony_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id UUID REFERENCES story_circles(id) ON DELETE CASCADE,
  ceremony_type VARCHAR(50) NOT NULL,
  title TEXT,
  facilitator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT,
  intention TEXT,
  participants JSONB DEFAULT '[]',
  witnesses JSONB DEFAULT '[]',
  current_stage VARCHAR(50) NOT NULL DEFAULT 'preparation',
  stage_progression JSONB DEFAULT '[]',
  story_beats_shared JSONB DEFAULT '[]',
  wounds_witnessed JSONB DEFAULT '[]',
  insights_emerged JSONB DEFAULT '[]',
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP,
  duration_minutes INTEGER,
  status VARCHAR(50) NOT NULL DEFAULT 'in_progress',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Track community ceremonies (collective healing).

---

### collective_insights

\`\`\`sql
CREATE TABLE collective_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id UUID NOT NULL REFERENCES story_circles(id) ON DELETE CASCADE,
  pattern_observed TEXT NOT NULL,
  wisdom_emerged TEXT NOT NULL,
  story_beat_ids JSONB DEFAULT '[]',
  contributed_by JSONB DEFAULT '[]',
  synthesized_by UUID REFERENCES users(id) ON DELETE SET NULL,
  synthesis_method VARCHAR(50) NOT NULL DEFAULT 'emergent'
    CHECK (synthesis_method IN ('human', 'ai_assisted', 'emergent')),
  witnessed_by JSONB DEFAULT '[]',
  affirmations INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Wisdom that emerges from collective story sharing.

---

### narrative_memory

\`\`\`sql
CREATE TABLE narrative_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_type VARCHAR(50) NOT NULL,
  content JSONB NOT NULL,
  importance FLOAT DEFAULT 0.5,
  last_accessed TIMESTAMP DEFAULT NOW(),
  access_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

**Purpose**: Eva's memory of user's narrative context.

---

## Relationships Diagram

\`\`\`
users
  │
  ├── story_beats ──→ shared_stories ──→ story_responses
  │
  ├── wounds
  │
  ├── commitments
  │
  ├── insights
  │
  ├── ceremony_sessions
  │
  ├── narrative_memory
  │
  └── story_circles (as facilitator)
        │
        ├── community_ceremony_sessions
        │
        └── collective_insights
\`\`\`

---

## Database Initialization

The `initializeDatabase()` function in `lib/db-init.ts`:

1. Checks if schema exists (via `shared_stories.user_id` column)
2. If not, creates all tables
3. Drops and recreates `shared_stories`, `story_responses`, `collective_insights` to ensure correct schema
4. Creates indexes

**Call Pattern**:
\`\`\`typescript
import { initializeDatabase } from "@/lib/db-init"

// Called on first API request
await initializeDatabase()
\`\`\`

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the data model adequately?**

This spec provides:
1. Complete SQL table definitions
2. TypeScript interfaces
3. Enum/type values
4. Relationships
5. Index definitions
6. Initialization pattern

The data model succeeds when it **faithfully represents the sacred container**—protecting privacy, enabling witnessing, and tracking transformation.

---

## Related Specifications

- [app.spec.md](./app.spec.md) - Application architecture
- [community-service.spec.md](./community-service.spec.md) - Service layer
- [healing-service.spec.md](./healing-service.spec.md) - Wound tracking
