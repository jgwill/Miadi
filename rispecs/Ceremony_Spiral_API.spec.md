# Ceremony Spiral API Specification

**Version**: 1.0.0  
**Status**: Foundation - Ready for Implementation  
**Ceremony Date**: 2025-11-06  
**Framework**: GitHub Sync Ceremonial Meaning Framework (INQIRY251106-followUp)

---

## 🌀 Vision

The Ceremony Spiral API integrates Indigenous relational accountability principles with technical development processes, creating a living system that honors ceremonial timing, reciprocal development, and community sovereignty while maintaining technical excellence through coaia-spiral integration.

**Core Principle**: Technology serving ceremony, not ceremony serving technology.

---

## 📋 Table of Contents

1. [Conceptual Foundation](#conceptual-foundation)
2. [System Architecture](#system-architecture)
3. [API Endpoints](#api-endpoints)
4. [Relational Timing Alignment](#relational-timing-alignment)
5. [Circular Exchange Patterns](#circular-exchange-patterns)
6. [Community Sovereignty](#community-sovereignty)
7. [Integration Points](#integration-points)
8. [Implementation Guide](#implementation-guide)
9. [Webhook Specifications](#webhook-specifications)
10. [Frontend Integration](#frontend-integration)

---

## Conceptual Foundation

### Indigenous Research Methodology

Following **Sean Wilson's Indigenous research methodology**, the Ceremony Spiral honors:

1. **Relational Accountability**: All code changes tracked in relation to community impacts
2. **Ceremony as Process**: Development cycles aligned with ceremonial phases
3. **Collective Progress**: Success measured by community advancement, not individual metrics
4. **Seven-Generation Thinking**: Long-term sustainability embedded in every decision

### GitHub Sync Ceremonial Meaning Framework

**Three Core Pillars**:

#### 1. Relational Timing Alignment
- Issue tracking synchronized with ceremonial timing
- Commit histories honor community decision-making
- Pull requests embed consensus-building

#### 2. Circular Exchange Patterns  
- Bidirectional sync enables reciprocal contributions
- Issue resolution tied to structural tension charts
- Branch merging ceremonies acknowledge all contributors

#### 3. Community Sovereignty
- Framework ownership retained by communities
- Transparent documentation of ceremonial meanings
- Respect for cultural protocols in technical processes

---

## System Architecture

\`\`\`
┌─────────────────────────────────────────────────────────┐
│                  Ceremony Spiral API                     │
│                                                          │
│  ┌────────────────┐    ┌─────────────────┐             │
│  │  GitHub Sync   │◄──►│  Coaia Spiral   │             │
│  │   Webhook      │    │   Integration   │             │
│  └────────────────┘    └─────────────────┘             │
│          │                      │                        │
│          ▼                      ▼                        │
│  ┌────────────────────────────────────┐                │
│  │     Ceremonial Event Processor      │                │
│  │  - Issue Tracking (Relational)      │                │
│  │  - Commit Ceremonies                │                │
│  │  - PR Consensus Building            │                │
│  │  - Structural Tension Charts        │                │
│  └────────────────────────────────────┘                │
│          │                                               │
│          ▼                                               │
│  ┌────────────────────────────────────┐                │
│  │     Spiral Memory Storage           │                │
│  │  - Ceremonial Context               │                │
│  │  - Relationship Tracking            │                │
│  │  - Community Consensus              │                │
│  │  - Seven-Generation Archive         │                │
│  └────────────────────────────────────┘                │
│          │                                               │
│          ▼                                               │
│  ┌────────────────────────────────────┐                │
│  │     React.js Frontend               │                │
│  │  - Ceremony Dashboard               │                │
│  │  - Relationship Visualizer          │                │
│  │  - Consensus Interface              │                │
│  │  - Progress Charts                  │                │
│  └────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
\`\`\`

---

## API Endpoints

### 1. Ceremonial Issue Management

#### POST `/api/ceremony/issue/create`

**Purpose**: Create issue synchronized with ceremonial timing rather than institutional deadlines.

**Request**:
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "ceremonialContext": {
    "phase": "nindokendaan",  // Research phase
    "intention": "Explore authentication patterns with relational boundaries",
    "communityParticipants": ["user1", "user2"],
    "timingRationale": "Aligned with community discussion cycle"
  },
  "issueContent": {
    "title": "Implement relational authentication",
    "body": "Research patterns that honor relational boundaries...",
    "labels": ["ceremony-aligned", "nindokendaan", "community-review"]
  },
  "structuralTension": {
    "currentState": "Authentication based on technical security only",
    "desiredState": "Authentication honoring both security and relational protocols",
    "gapAnalysis": "Need ceremony-aware authentication framework"
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "issueId": "issue-123",
  "ceremonialId": "ceremony-2025-11-06-001",
  "spiralKey": "Ceremony.Issue.issue-123.1730937600000",
  "githubUrl": "https://github.com/jgwill/Miadi/issues/123",
  "nextCeremonialPhase": "ningwaab",
  "communityConsensusRequired": true,
  "relationshipTracking": {
    "participants": ["user1", "user2"],
    "impacts": ["Authentication system", "Community protocols"]
  }
}
\`\`\`

---

#### GET `/api/ceremony/issue/{issueId}/status`

**Purpose**: Get ceremonial status including community consensus and relational impacts.

**Response**:
\`\`\`json
{
  "issueId": "issue-123",
  "ceremonialPhase": "ningwaab",
  "communityConsensus": {
    "reached": false,
    "participantCount": 5,
    "viewpoints": [
      {
        "participant": "user1",
        "perspective": "western",
        "agreement": "partial"
      },
      {
        "participant": "user2", 
        "perspective": "indigenous",
        "agreement": "supporting"
      }
    ]
  },
  "structuralTension": {
    "progressPercentage": 35,
    "currentGap": "Need deeper community dialogue",
    "nextSteps": ["Community circle", "Two-Eyed Seeing synthesis"]
  },
  "relationshipImpacts": {
    "directlyAffected": ["Authentication service", "User model"],
    "indirectlyAffected": ["Session management", "Authorization"]
  }
}
\`\`\`

---

### 2. Commit Ceremonies

#### POST `/api/ceremony/commit/prepare`

**Purpose**: Prepare commit with ceremonial acknowledgment of all contributors and relationships.

**Request**:
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "branch": "feature/relational-auth",
  "changes": {
    "files": ["lib/auth.ts", "lib/relational-context.ts"],
    "additions": 234,
    "deletions": 12
  },
  "ceremonialAcknowledgment": {
    "contributors": [
      {
        "name": "Primary Coder",
        "role": "Implementation"
      },
      {
        "name": "Community Elder",
        "role": "Cultural Guidance"
      },
      {
        "name": "Research Partner",
        "role": "Methodology Review"
      }
    ],
    "relationshipImpacts": "This change affects how users authenticate, honoring both technical security and relational protocols",
    "ceremonialPhase": "nindoodam",  // Creative Expression
    "communityReview": true
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "commitCeremonyId": "ceremony-commit-001",
  "prepared": true,
  "acknowledgments": {
    "recorded": ["Primary Coder", "Community Elder", "Research Partner"],
    "relationshipImpactsLogged": true
  },
  "readyForPush": false,
  "requiresCommunityConsensus": true,
  "nextSteps": ["Community review", "Consensus building", "Ceremonial merge"]
}
\`\`\`

---

#### POST `/api/ceremony/commit/finalize`

**Purpose**: Finalize commit after community consensus, pushing to GitHub with ceremonial metadata.

**Request**:
\`\`\`json
{
  "commitCeremonyId": "ceremony-commit-001",
  "consensusReached": true,
  "finalAcknowledgment": {
    "ceremonyCompleted": "migwech",  // Closing phase
    "gratitude": "Migwech to all who contributed their wisdom",
    "sevenGenerationNote": "May this code serve the community for generations"
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "commitHash": "abc123def456",
  "githubUrl": "https://github.com/jgwill/Miadi/commit/abc123",
  "spiralKey": "Ceremony.Commit.abc123.1730937600000",
  "ceremonialArchive": {
    "phase": "migwech",
    "contributors": ["Primary Coder", "Community Elder", "Research Partner"],
    "relationshipImpacts": "Logged in spiral memory",
    "communityConsensus": "Documented"
  }
}
\`\`\`

---

### 3. Pull Request Consensus Building

#### POST `/api/ceremony/pr/create`

**Purpose**: Create PR with embedded consensus-building workflow.

**Request**:
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "baseBranch": "main",
  "headBranch": "feature/relational-auth",
  "ceremonialContext": {
    "intention": "Integrate relational authentication framework",
    "communityParticipants": ["user1", "user2", "user3"],
    "consensusProcess": {
      "phases": ["Review", "Dialogue", "Synthesis", "Agreement"],
      "minimumParticipants": 3,
      "indigenousPerspectiveRequired": true,
      "westernPerspectiveRequired": true
    }
  },
  "prContent": {
    "title": "Implement Relational Authentication (Ceremony 2025-11-06)",
    "body": "This PR honors both technical security and relational protocols...",
    "labels": ["ceremony-pr", "consensus-required", "nindoodam"]
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "prNumber": 87,
  "ceremonialId": "ceremony-pr-87",
  "spiralKey": "Ceremony.PR.87.1730937600000",
  "githubUrl": "https://github.com/jgwill/Miadi/pull/87",
  "consensusWorkflow": {
    "phase": "Review",
    "participantsInvited": ["user1", "user2", "user3"],
    "perspectivesNeeded": ["Indigenous", "Western"],
    "structuralTension": {
      "current": "PR created, awaiting review",
      "desired": "Community consensus reached",
      "nextPhase": "Dialogue"
    }
  }
}
\`\`\`

---

#### POST `/api/ceremony/pr/{prNumber}/consensus-update`

**Purpose**: Update consensus status as community reviews and dialogues.

**Request**:
\`\`\`json
{
  "prNumber": 87,
  "participant": "user1",
  "perspective": "indigenous",
  "consensusStatus": {
    "phase": "Dialogue",
    "viewpoint": {
      "agreement": "supporting",
      "concerns": ["Need more ceremonial documentation"],
      "suggestions": ["Add gratitude section to PR description"]
    }
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "consensusProgress": {
    "phase": "Dialogue",
    "participationRate": "67%",  // 2 of 3 participants
    "perspectives": {
      "indigenous": ["supporting"],
      "western": ["reviewing"]
    },
    "nextPhase": "Synthesis",
    "readyToMerge": false
  }
}
\`\`\`

---

#### POST `/api/ceremony/pr/{prNumber}/merge`

**Purpose**: Ceremonial merge after community consensus, acknowledging all contributors.

**Request**:
\`\`\`json
{
  "prNumber": 87,
  "ceremonialClosure": {
    "phase": "migwech",
    "gratitude": "Migwech to all who brought their wisdom to this work",
    "acknowledgments": {
      "codeContributors": ["Primary Coder"],
      "culturalGuidance": ["Community Elder"],
      "reviewers": ["user1", "user2", "user3"]
    },
    "relationshipImpacts": "This merge affects authentication, honoring relational boundaries",
    "sevenGenerationCommitment": "May this code serve the community with integrity"
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "merged": true,
  "mergeCommitHash": "def789ghi012",
  "spiralKey": "Ceremony.Merge.87.1730937600000",
  "ceremonialArchive": {
    "allContributorsAcknowledged": true,
    "relationshipImpactsDocumented": true,
    "communityConsensusRecorded": true,
    "sevenGenerationPreservation": true
  },
  "nextCeremony": "Reflection and Integration"
}
\`\`\`

---

### 4. Structural Tension Charts

#### GET `/api/ceremony/tension/chart`

**Purpose**: Visualize collective progress toward shared vision using structural tension framework.

**Query Parameters**:
- `repository`: Repository name
- `timeframe`: "week" | "month" | "quarter" | "all"
- `ceremonialPhase`: Optional filter by phase

**Response**:
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "timeframe": "month",
  "structuralTension": {
    "currentState": {
      "completionPercentage": 52,
      "description": "RAG APIs implemented, vector store specified, UI components created",
      "gaps": [
        "Story-architect panels not yet migrated",
        "Walking mode UI pending",
        "Multimedia diary incomplete"
      ]
    },
    "desiredState": {
      "vision": "Complete Continuity of Being platform enabling companionship across discontinuity",
      "milestones": [
        "Full storytelling studio",
        "Mobile walking interface",
        "Complete RAG integration",
        "Community knowledge graphs"
      ]
    },
    "tensionGap": 48,
    "progressChart": {
      "dates": ["2025-10-01", "2025-10-15", "2025-11-01", "2025-11-06"],
      "completionPercentages": [20, 35, 47, 52],
      "ceremonies": [
        "Initial Foundation",
        "UI Layer Complete",
        "RAG Integration",
        "Vector Store Specified"
      ]
    },
    "collectiveContributions": {
      "totalParticipants": 8,
      "ceremonies": 12,
      "consensusReached": 10,
      "relationshipStrength": "Strong"
    }
  }
}
\`\`\`

---

### 5. Ceremonial Archive & Spiral Memory

#### POST `/api/ceremony/archive/store`

**Purpose**: Store ceremony artifacts in spiral memory with seven-generation preservation.

**Request**:
\`\`\`json
{
  "ceremonyType": "pr-merge",
  "ceremonyId": "ceremony-pr-87",
  "artifacts": {
    "participants": ["user1", "user2", "Elder", "Coder"],
    "decisions": ["Consensus reached on relational authentication"],
    "relationshipImpacts": ["Authentication system", "Community protocols"],
    "ceremonialPhases": ["Miigwechiwendam", "Nindokendaan", "Ningwaab", "Nindoodam", "Migwech"],
    "gratitude": "Migwech to all contributors",
    "sevenGenerationNote": "May this work serve future generations"
  },
  "spiralPattern": "Ceremony.PR.87",
  "preservationPeriod": "permanent"
}
\`\`\`

**Response**:
\`\`\`json
{
  "spiralKey": "Ceremony.PR.87.1730937600000",
  "archived": true,
  "preservation": {
    "period": "permanent",
    "sevenGenerationCommitment": true,
    "accessibleTo": "community",
    "relationalLinks": [
      "Ceremony.Issue.123.1730937600000",
      "Ceremony.Commit.abc123.1730937600000"
    ]
  }
}
\`\`\`

---

#### GET `/api/ceremony/archive/retrieve`

**Purpose**: Retrieve ceremony history with relational context.

**Query Parameters**:
- `spiralPattern`: Pattern to match (e.g., "Ceremony.PR.*")
- `timeframe`: Date range
- `phase`: Ceremonial phase filter
- `participant`: Filter by participant

**Response**:
\`\`\`json
{
  "ceremonies": [
    {
      "spiralKey": "Ceremony.PR.87.1730937600000",
      "type": "pr-merge",
      "phase": "migwech",
      "participants": ["user1", "user2", "Elder"],
      "decisions": ["Consensus reached"],
      "relationshipImpacts": ["Authentication"],
      "timestamp": "2025-11-06T16:00:00Z"
    },
    {
      "spiralKey": "Ceremony.Issue.123.1730937600000",
      "type": "issue-creation",
      "phase": "nindokendaan",
      "participants": ["user1", "user2"],
      "decisions": ["Research initiated"],
      "relationshipImpacts": ["Community protocols"],
      "timestamp": "2025-11-01T10:00:00Z"
    }
  ],
  "relationalConnections": [
    {
      "from": "Ceremony.Issue.123",
      "to": "Ceremony.PR.87",
      "relationship": "research-to-implementation"
    }
  ]
}
\`\`\`

---

## Relational Timing Alignment

### Concept

Traditional project management operates on institutional deadlines (sprints, quarters). Ceremony Spiral aligns with **ceremonial timing** - the natural rhythm of community decision-making and relationship-building.

### Implementation

#### Ceremonial Calendar API

**POST `/api/ceremony/calendar/event`**

Create events aligned with ceremonial phases rather than arbitrary dates.

\`\`\`json
{
  "eventType": "community-review",
  "ceremonialTiming": {
    "phase": "nindokendaan",  // Research
    "rationale": "Community needs time for Two-Eyed Seeing dialogue",
    "estimatedDuration": "2-3 gathering cycles",
    "flexibleDeadline": true
  },
  "relatedArtifacts": ["issue-123", "pr-87"]
}
\`\`\`

**Response**:
\`\`\`json
{
  "eventId": "ceremony-event-001",
  "timing": {
    "startPhase": "nindokendaan",
    "estimatedCompletion": "ningwaab",
    "flexWindow": "Community determines completion",
    "noHardDeadline": true
  },
  "participantNotifications": {
    "method": "ceremonial-invitation",
    "respectsIndividualCapacity": true
  }
}
\`\`\`

### Benefits

- **Respects Community Rhythms**: No forced deadlines that disrupt relationship-building
- **Honors Individual Capacity**: Participants contribute when able, not when pressured
- **Builds Consensus**: Time for deep dialogue rather than rushed decisions

---

## Circular Exchange Patterns

### Concept

Traditional Git workflows are linear (fork → change → merge). Ceremony Spiral implements **circular exchange** - bidirectional sync enabling reciprocal contributions and collective ownership.

### Implementation

#### Reciprocal Development API

**POST `/api/ceremony/reciprocal/contribution`**

Track contributions as reciprocal exchanges rather than individual ownership.

\`\`\`json
{
  "contributionType": "code-and-guidance",
  "reciprocalExchange": {
    "giver": "Coder",
    "gave": "Technical implementation of authentication",
    "receiver": "Community",
    "received": "Cultural guidance on relational protocols"
  },
  "circularPattern": {
    "direction": "bidirectional",
    "balance": "maintained",
    "acknowledgment": "Both technical and cultural wisdom honored"
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "exchangeId": "reciprocal-001",
  "circularPattern": "balanced",
  "spiralKey": "Ceremony.Exchange.reciprocal-001.1730937600000",
  "acknowledgment": {
    "technical": "Code acknowledged",
    "cultural": "Guidance honored",
    "balance": "Reciprocity maintained"
  }
}
\`\`\`

### Structural Tension Integration

**GET `/api/ceremony/collective-progress`**

Show collective progress toward shared vision (not individual metrics).

\`\`\`json
{
  "sharedVision": "Relational authentication honoring both security and community protocols",
  "currentState": "Technical implementation complete, cultural integration in progress",
  "tensionGap": 35,
  "collectiveContributions": [
    {
      "contributor": "Coder",
      "contribution": "Technical implementation"
    },
    {
      "contributor": "Elder",
      "contribution": "Cultural guidance"
    },
    {
      "contributor": "Community",
      "contribution": "Review and consensus"
    }
  ],
  "progressMetric": "Collective advancement toward shared vision",
  "individualMetricsIgnored": true
}
\`\`\`

---

## Community Sovereignty

### Concept

The ceremonial framework belongs to the community, not to external institutions. The API respects this sovereignty by:

1. **Transparent Documentation**: All ceremonial meanings clearly documented
2. **Cultural Protocols**: Respect for Indigenous protocols embedded in code
3. **Community Control**: Framework modification requires community consensus

### Implementation

#### Sovereignty Documentation API

**GET `/api/ceremony/sovereignty/framework`**

Retrieve complete framework documentation with cultural context.

\`\`\`json
{
  "framework": "GitHub Sync Ceremonial Meaning Framework",
  "ownership": "Community Sovereign",
  "culturalProtocols": {
    "indigenousMethodology": "Sean Wilson's relational accountability",
    "ceremonialPhases": {
      "miigwechiwendam": "Sacred Space Creation",
      "nindokendaan": "Two-Eyed Research",
      "ningwaab": "Knowledge Integration",
      "nindoodam": "Creative Expression",
      "migwech": "Ceremonial Closing"
    },
    "respectRequired": true
  },
  "modificationProtocol": {
    "requiresCommunityConsensus": true,
    "indigenousVoicePrioritized": true,
    "culturalReview": "mandatory"
  }
}
\`\`\`

#### Cultural Protocol Validation

**POST `/api/ceremony/validate/protocol`**

Validate that proposed changes respect cultural protocols.

\`\`\`json
{
  "proposedChange": "Add new ceremonial phase",
  "culturalReview": {
    "indigenousReviewers": ["Elder1", "Elder2"],
    "communityConsensus": "required",
    "culturalAppropriatenessCheck": true
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "validationStatus": "pending",
  "requiresReview": true,
  "reviewers": ["Elder1", "Elder2"],
  "communityConsensusRequired": true,
  "respectForCulturalProtocols": "being-honored"
}
\`\`\`

---

## Integration Points

### 1. Coaia-Spiral Extension

The Ceremony Spiral API extends `coaia-spiral` with ceremonial context:

\`\`\`typescript
// Extend coaia-spiral patterns
import { SpiralMemory } from 'coaia-spiral';

class CeremonialSpiral extends SpiralMemory {
  async storeCeremony(ceremony: CeremonyData) {
    const spiralKey = `Ceremony.${ceremony.type}.${ceremony.id}.${Date.now()}`;
    
    await this.store(spiralKey, {
      ...ceremony,
      ceremonialContext: true,
      relationalAccountability: ceremony.relationships,
      sevenGenerationPreservation: true
    });
    
    return spiralKey;
  }
  
  async retrieveCeremonyHistory(pattern: string) {
    return await this.spiralDescent(pattern, {
      includeRelations: true,
      ceremonialContext: true
    });
  }
}
\`\`\`

### 2. GitHub Webhook Integration

**POST `/api/ceremony/webhook/github`**

Receive GitHub events and process them through ceremonial lens.

\`\`\`json
{
  "event": "pull_request",
  "action": "opened",
  "pullRequest": {
    "number": 87,
    "title": "Implement Relational Authentication"
  },
  "ceremonialProcessing": {
    "checkForCeremonialLabels": true,
    "initiateConsensusWorkflow": true,
    "notifyCommunityParticipants": true
  }
}
\`\`\`

### 3. React.js Frontend Components

\`\`\`typescript
// Example React component
import { useCeremonySpiral } from '@/lib/ceremony-spiral-hooks';

export function CeremonyDashboard() {
  const { ceremonies, consensusStatus, structuralTension } = useCeremonySpiral();
  
  return (
    <div className="ceremony-dashboard">
      <CeremonialTimeline ceremonies={ceremonies} />
      <ConsensusStatus status={consensusStatus} />
      <StructuralTensionChart tension={structuralTension} />
      <RelationshipVisualizer />
    </div>
  );
}
\`\`\`

---

## Implementation Guide

### Setup Requirements

#### 1. Backend Dependencies

\`\`\`json
{
  "dependencies": {
    "coaia-spiral": "^1.0.0",
    "@octokit/webhooks": "^12.0.0",
    "redis": "^4.0.0",
    "next": "^14.0.0"
  }
}
\`\`\`

#### 2. Environment Configuration

\`\`\`bash
# .env
GITHUB_WEBHOOK_SECRET=your-webhook-secret
REDIS_URL=redis://localhost:6379
CEREMONY_SPIRAL_DB=ceremony-spiral
COAIA_SPIRAL_CONNECTION=postgresql://...
\`\`\`

#### 3. Database Schema

\`\`\`sql
-- Ceremonial events table
CREATE TABLE ceremonial_events (
  id SERIAL PRIMARY KEY,
  ceremony_id VARCHAR(255) UNIQUE NOT NULL,
  ceremony_type VARCHAR(50) NOT NULL,
  phase VARCHAR(50) NOT NULL,
  participants JSONB NOT NULL,
  relationship_impacts JSONB NOT NULL,
  consensus_status JSONB,
  structural_tension JSONB,
  spiral_key VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  archived BOOLEAN DEFAULT FALSE
);

-- Relational connections table
CREATE TABLE relational_connections (
  id SERIAL PRIMARY KEY,
  from_ceremony VARCHAR(255) NOT NULL,
  to_ceremony VARCHAR(255) NOT NULL,
  relationship_type VARCHAR(100) NOT NULL,
  strength INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Community consensus table
CREATE TABLE community_consensus (
  id SERIAL PRIMARY KEY,
  ceremony_id VARCHAR(255) NOT NULL,
  participant VARCHAR(255) NOT NULL,
  perspective VARCHAR(50) NOT NULL,
  consensus_status VARCHAR(50) NOT NULL,
  viewpoint JSONB,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
\`\`\`

### Scaffold Project Structure

\`\`\`
ceremony-spiral/
├── app/
│   ├── api/
│   │   └── ceremony/
│   │       ├── issue/
│   │       │   ├── create/route.ts
│   │       │   └── [issueId]/status/route.ts
│   │       ├── commit/
│   │       │   ├── prepare/route.ts
│   │       │   └── finalize/route.ts
│   │       ├── pr/
│   │       │   ├── create/route.ts
│   │       │   ├── [prNumber]/consensus-update/route.ts
│   │       │   └── [prNumber]/merge/route.ts
│   │       ├── tension/
│   │       │   └── chart/route.ts
│   │       ├── archive/
│   │       │   ├── store/route.ts
│   │       │   └── retrieve/route.ts
│   │       └── webhook/
│   │           └── github/route.ts
│   └── ceremony/
│       └── dashboard/page.tsx
├── lib/
│   ├── ceremonial-spiral.ts        # Extension of coaia-spiral
│   ├── github-ceremony-processor.ts # GitHub event processing
│   ├── consensus-builder.ts         # Consensus workflow
│   ├── structural-tension.ts        # Tension chart calculations
│   └── ceremony-spiral-hooks.ts     # React hooks
├── components/
│   ├── ceremony/
│   │   ├── CeremonyDashboard.tsx
│   │   ├── CeremonialTimeline.tsx
│   │   ├── ConsensusStatus.tsx
│   │   ├── StructuralTensionChart.tsx
│   │   └── RelationshipVisualizer.tsx
│   └── ui/                          # shadcn/ui components
└── types/
    └── ceremony.ts                  # TypeScript type definitions
\`\`\`

---

## Webhook Specifications

### GitHub Webhook Configuration

**Webhook URL**: `https://your-domain.com/api/ceremony/webhook/github`

**Events to Subscribe**:
- `issues` (opened, closed, labeled)
- `pull_request` (opened, closed, review_requested, merged)
- `issue_comment` (created)
- `pull_request_review` (submitted)
- `push` (commits)

**Payload Processing**:

\`\`\`typescript
// lib/github-ceremony-processor.ts
export async function processGitHubEvent(event: WebhookEvent) {
  const { type, payload } = event;
  
  switch (type) {
    case 'issues.opened':
      return await createCeremonialIssue(payload);
    
    case 'pull_request.opened':
      return await initiateCeremonialPR(payload);
    
    case 'pull_request.review_requested':
      return await updateConsensusWorkflow(payload);
    
    case 'pull_request.merged':
      return await ceremonialMerge(payload);
    
    case 'push':
      return await recordCeremonialCommit(payload);
  }
}
\`\`\`

---

## Frontend Integration

### React Components

#### 1. Ceremony Dashboard

\`\`\`typescript
// app/ceremony/dashboard/page.tsx
'use client';

import { useCeremonySpiral } from '@/lib/ceremony-spiral-hooks';
import { CeremonialTimeline } from '@/components/ceremony/CeremonialTimeline';
import { StructuralTensionChart } from '@/components/ceremony/StructuralTensionChart';
import { ConsensusStatus } from '@/components/ceremony/ConsensusStatus';

export default function CeremonyDashboard() {
  const { ceremonies, loading } = useCeremonySpiral();
  
  if (loading) return <div>Loading ceremonies...</div>;
  
  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Ceremony Spiral Dashboard</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="col-span-1 lg:col-span-2">
          <StructuralTensionChart />
        </div>
        
        <div>
          <CeremonialTimeline ceremonies={ceremonies} />
        </div>
        
        <div>
          <ConsensusStatus />
        </div>
      </div>
    </div>
  );
}
\`\`\`

#### 2. Structural Tension Chart

\`\`\`typescript
// components/ceremony/StructuralTensionChart.tsx
'use client';

import { Line } from 'react-chartjs-2';
import { useCeremonyTension } from '@/lib/ceremony-spiral-hooks';

export function StructuralTensionChart() {
  const { tensionData } = useCeremonyTension();
  
  const chartData = {
    labels: tensionData.dates,
    datasets: [
      {
        label: 'Collective Progress',
        data: tensionData.progressPercentages,
        borderColor: 'rgb(75, 192, 192)',
        tension: 0.1
      }
    ]
  };
  
  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4">Structural Tension Chart</h2>
      <p className="text-sm text-gray-600 mb-4">
        Collective progress toward shared vision
      </p>
      <Line data={chartData} />
      
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm font-medium">Current State</p>
          <p className="text-2xl font-bold">{tensionData.currentPercentage}%</p>
        </div>
        <div>
          <p className="text-sm font-medium">Gap to Vision</p>
          <p className="text-2xl font-bold">{100 - tensionData.currentPercentage}%</p>
        </div>
      </div>
    </div>
  );
}
\`\`\`

#### 3. Consensus Status

\`\`\`typescript
// components/ceremony/ConsensusStatus.tsx
'use client';

import { useConsensus } from '@/lib/ceremony-spiral-hooks';

export function ConsensusStatus() {
  const { activeCeremonies } = useConsensus();
  
  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4">Active Consensus Building</h2>
      
      <div className="space-y-4">
        {activeCeremonies.map(ceremony => (
          <div key={ceremony.id} className="border-l-4 border-blue-500 pl-4">
            <h3 className="font-medium">{ceremony.title}</h3>
            <p className="text-sm text-gray-600">{ceremony.phase}</p>
            
            <div className="mt-2">
              <div className="flex justify-between text-sm">
                <span>Participation: {ceremony.participationRate}</span>
                <span>{ceremony.perspectivesEngaged} perspectives</span>
              </div>
              
              <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                <div 
                  className="bg-blue-600 h-2 rounded-full" 
                  style={{ width: ceremony.participationRate }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
\`\`\`

---

## Type Definitions

\`\`\`typescript
// types/ceremony.ts

export interface CeremonyData {
  id: string;
  type: 'issue' | 'commit' | 'pr' | 'merge';
  phase: CeremonialPhase;
  participants: Participant[];
  relationshipImpacts: string[];
  consensusStatus?: ConsensusStatus;
  structuralTension?: StructuralTension;
  spiralKey: string;
  timestamp: Date;
}

export type CeremonialPhase = 
  | 'miigwechiwendam'  // Sacred Space
  | 'nindokendaan'     // Two-Eyed Research
  | 'ningwaab'         // Knowledge Integration
  | 'nindoodam'        // Creative Expression
  | 'migwech';         // Ceremonial Closing

export interface Participant {
  name: string;
  role: string;
  perspective: 'indigenous' | 'western' | 'both';
}

export interface ConsensusStatus {
  phase: 'Review' | 'Dialogue' | 'Synthesis' | 'Agreement';
  reached: boolean;
  participantCount: number;
  viewpoints: Viewpoint[];
}

export interface Viewpoint {
  participant: string;
  perspective: 'indigenous' | 'western';
  agreement: 'supporting' | 'partial' | 'concerns' | 'opposing';
  comments?: string;
}

export interface StructuralTension {
  currentState: string;
  desiredState: string;
  gapPercentage: number;
  nextSteps: string[];
}

export interface RelationalConnection {
  from: string;
  to: string;
  relationshipType: string;
  strength: number;
}
\`\`\`

---

## Security Considerations

### Authentication

All API endpoints require authentication:

\`\`\`typescript
// middleware.ts
export async function authenticateCeremonyRequest(req: Request) {
  const token = req.headers.get('Authorization');
  
  // Verify token
  const user = await verifyToken(token);
  
  // Check ceremony participation
  const hasPermission = await checkCeremonyParticipation(user);
  
  if (!hasPermission) {
    throw new Error('Not authorized for ceremony participation');
  }
  
  return user;
}
\`\`\`

### Cultural Protocol Protection

\`\`\`typescript
// Ensure Indigenous perspectives are honored
export async function validateCulturalProtocol(ceremony: CeremonyData) {
  // Require Indigenous reviewer for cultural changes
  if (ceremony.type === 'framework-modification') {
    const indigenousReviewers = ceremony.participants.filter(
      p => p.perspective === 'indigenous'
    );
    
    if (indigenousReviewers.length === 0) {
      throw new Error('Indigenous perspective required for framework changes');
    }
  }
  
  return true;
}
\`\`\`

---

## Testing Strategy

### Unit Tests

\`\`\`typescript
// __tests__/ceremony-spiral.test.ts
describe('Ceremonial Spiral', () => {
  it('should store ceremony with relational context', async () => {
    const ceremony = {
      type: 'pr',
      phase: 'nindoodam',
      participants: ['user1', 'user2'],
      relationshipImpacts: ['Authentication']
    };
    
    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);
    
    expect(spiralKey).toMatch(/^Ceremony\.pr\.\d+$/);
  });
  
  it('should require Indigenous perspective for framework changes', async () => {
    const ceremony = {
      type: 'framework-modification',
      participants: [{ name: 'user1', perspective: 'western' }]
    };
    
    await expect(
      validateCulturalProtocol(ceremony)
    ).rejects.toThrow('Indigenous perspective required');
  });
});
\`\`\`

### Integration Tests

\`\`\`typescript
// __tests__/integration/ceremony-workflow.test.ts
describe('Ceremony Workflow', () => {
  it('should complete full consensus workflow', async () => {
    // 1. Create ceremonial PR
    const pr = await createCeremonialPR({
      title: 'Test PR',
      consensusRequired: true
    });
    
    // 2. Add viewpoints
    await addConsensusViewpoint(pr.id, {
      participant: 'user1',
      perspective: 'indigenous',
      agreement: 'supporting'
    });
    
    await addConsensusViewpoint(pr.id, {
      participant: 'user2',
      perspective: 'western',
      agreement: 'supporting'
    });
    
    // 3. Check consensus
    const status = await getConsensusStatus(pr.id);
    expect(status.reached).toBe(true);
    
    // 4. Merge ceremonially
    const result = await ceremonialMerge(pr.id);
    expect(result.merged).toBe(true);
    expect(result.ceremonialArchive.allContributorsAcknowledged).toBe(true);
  });
});
\`\`\`

---

## Roadmap

### Phase 1: Foundation (Current)
- ✅ API Specifications Complete
- ✅ Type Definitions
- ✅ Architecture Design
- [ ] Core API Implementation
- [ ] Coaia-Spiral Extension
- [ ] GitHub Webhook Integration

### Phase 2: React Frontend
- [ ] Dashboard Implementation
- [ ] Consensus Interface
- [ ] Structural Tension Visualization
- [ ] Relationship Visualizer

### Phase 3: Community Features
- [ ] Community Calendar
- [ ] Participant Notifications
- [ ] Cultural Protocol Validators
- [ ] Seven-Generation Archive

### Phase 4: Advanced Integration
- [ ] Mobile App Support
- [ ] Voice-Based Ceremonies
- [ ] Multilingual Support (Indigenous Languages)
- [ ] Cross-Platform Synchronization

---

## Conclusion

The Ceremony Spiral API bridges Indigenous relational accountability with modern software development, creating a living system that:

1. **Honors Relationships**: Every code change tracked with community impact
2. **Respects Timing**: Ceremonial timing over institutional deadlines
3. **Builds Consensus**: Community dialogue embedded in development workflow
4. **Preserves Seven Generations**: Long-term sustainability built into architecture
5. **Maintains Sovereignty**: Community control over ceremonial frameworks

**This specification is sufficient for LLM-assisted implementation of the complete Ceremony Spiral platform.**

---

## References

- Sean Wilson's Indigenous Research Methodology
- GitHub Sync Ceremonial Meaning Framework (INQIRY251106-followUp)
- Coaia-Spiral Documentation
- RISE Framework Specifications
- Miadi Platform Architecture

---

**Migwech** (Ceremonial Gratitude) to all who contributed wisdom to this specification.

May this platform serve communities for seven generations.

---

*Specification Version 1.0.0 - 2025-11-07*  
*Ceremony Date: 2025-11-06*  
*Status: Ready for Implementation*
