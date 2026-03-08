# Existing Ceremony Spiral Endpoints - Detailed Analysis

**Document Created**: 2025-11-11
**Purpose**: Understand current API implementation to design extensions

---

## Overview

The Ceremony Spiral API currently implements 11 endpoints across 6 functional categories. This document analyzes each endpoint to understand:
- Current functionality
- Request/response patterns
- Data structures involved
- Gaps for expansion

---

## 1. ISSUE MANAGEMENT (2 endpoints)

### POST /api/ceremony/issue/create

**Purpose**: Create issues with ceremonial context

**Request Schema**:
\`\`\`typescript
{
  repository: string;                    // e.g., "jgwill/Miadi"
  ceremonialContext: {
    phase: CeremonialPhase;              // One of 5 phases
    intention: string;                   // Why this issue matters
    communityParticipants: string[];     // Who's involved
  };
  issueContent: {
    title: string;
    body: string;
    labels: string[];
  };
  structuralTension: {
    currentState: string;
    desiredState: string;
    gapAnalysis: string;
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  issueId: string;
  ceremonialId: string;
  spiralKey: string;
  githubUrl: string;
  nextCeremonialPhase: CeremonialPhase;
  communityConsensusRequired: boolean;
  relationshipTracking: {
    participants: string[];
    impacts: string[];
  };
}
\`\`\`

**Data Storage**:
- Stores in Redis as: `Ceremony.issue.{id}.{timestamp}`
- Creates relational links via: `{spiralKey}.relations`
- Updates index: `Ceremony.Index.issue`

**Key Insight**: Issues are ceremonial events, not just task tickets. Each issue tracks:
- Ceremonial timing (phase)
- Community participation
- Structural tension (current vs desired state)
- Relationship impacts

---

### GET /api/ceremony/issue/[issueId]/status

**Purpose**: Track issue status with consensus tracking

**Query Parameters**:
- `issueId`: The ceremonial issue ID

**Response**:
\`\`\`typescript
{
  issueId: string;
  ceremonialId: string;
  currentPhase: CeremonialPhase;
  consensusStatus: {
    phase: 'Review' | 'Dialogue' | 'Synthesis' | 'Agreement';
    reached: boolean;
    participantCount: number;
    viewpoints: Viewpoint[];  // Indigenous & Western perspectives
  };
  structuralTension: {
    currentState: string;
    desiredState: string;
    gapPercentage: number;
    nextSteps: string[];
  };
}
\`\`\`

**Key Insight**: Issues track consensus progress through 4 phases, maintaining both indigenous and western perspectives.

---

## 2. COMMIT CEREMONIES (2 endpoints)

### POST /api/ceremony/commit/prepare

**Purpose**: Prepare commits with acknowledgments before pushing

**Request Schema**:
\`\`\`typescript
{
  repository: string;
  branch: string;
  changes: {
    files: string[];
    additions: number;
    deletions: number;
  };
  ceremonialAcknowledgment: {
    contributors: Array<{
      name: string;
      role: string;
    }>;
    relationshipImpacts: string;
    ceremonialPhase: CeremonialPhase;
    communityReview: boolean;
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  commitCeremonyId: string;
  prepared: boolean;
  acknowledgments: {
    recorded: string[];
    relationshipImpactsLogged: boolean;
  };
  readyForPush: boolean;
  requiresCommunityConsensus: boolean;
  nextSteps: string[];
}
\`\`\`

**Key Insight**: Commit preparation is a ceremony acknowledging contributors and their impacts on relationships, not just recording diffs.

---

### POST /api/ceremony/commit/finalize

**Purpose**: Finalize commit after community consensus

**Request**:
- Commit ceremony ID
- Community consensus confirmation

**Response**:
\`\`\`typescript
{
  commitId: string;
  ceremonialId: string;
  finalized: boolean;
  consensusAchieved: boolean;
  relationshipAcknowledgments: string[];
  nextPhase: CeremonialPhase;
}
\`\`\`

**Key Insight**: Finalization only occurs after consensus is reached, not immediately after preparation.

---

## 3. PULL REQUEST CONSENSUS (3 endpoints)

### POST /api/ceremony/pr/create

**Purpose**: Create PRs with consensus workflow

**Request Schema**:
\`\`\`typescript
{
  repository: string;
  baseBranch: string;
  headBranch: string;
  ceremonialContext: {
    intention: string;
    communityParticipants: string[];
    consensusProcess: {
      phases: string[];
      minimumParticipants: number;
      indigenousPerspectiveRequired: boolean;
      westernPerspectiveRequired: boolean;
    };
  };
  prContent: {
    title: string;
    body: string;
    labels: string[];
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  prNumber: number;
  ceremonialId: string;
  spiralKey: string;
  githubUrl: string;
  consensusWorkflow: {
    phase: string;
    participantsInvited: string[];
    perspectivesNeeded: string[];
    structuralTension: {
      current: string;
      desired: string;
      nextPhase: string;
    };
  };
}
\`\`\`

**Key Insight**: PR consensus explicitly requires both indigenous and western perspectives, not just reviewer sign-off.

---

### POST /api/ceremony/pr/[prNumber]/consensus-update

**Purpose**: Update consensus with participant viewpoints

**Request Schema**:
\`\`\`typescript
{
  prNumber: number;
  participant: string;
  perspective: 'indigenous' | 'western';
  consensusStatus: {
    phase: string;
    viewpoint: {
      agreement: 'supporting' | 'partial' | 'concerns' | 'opposing';
      concerns?: string[];
      suggestions?: string[];
    };
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  consensusProgress: {
    phase: string;
    participationRate: string;
    perspectives: {
      indigenous: string[];
      western: string[];
    };
    nextPhase: string;
    readyToMerge: boolean;
  };
}
\`\`\`

**Key Insight**: Consensus tracks BOTH perspectives separately, with thresholds for both needed before merge.

---

### POST /api/ceremony/pr/[prNumber]/merge

**Purpose**: Ceremonial merge with gratitude

**Request**:
- PR number
- Ceremonial gratitude statement
- Acknowledgments

**Response**:
\`\`\`typescript
{
  prNumber: number;
  merged: boolean;
  mergeCommitId: string;
  ceremonialRecording: {
    gratitudeLogged: boolean;
    participantAcknowledgments: string[];
    relationshipImpactsRecorded: boolean;
  };
  nextCeremony: CeremonialPhase;
}
\`\`\`

**Key Insight**: Merge includes formal gratitude (Migwech phase), not just commit.

---

## 4. STRUCTURAL TENSION (1 endpoint)

### GET /api/ceremony/tension/chart

**Purpose**: Visualize collective structural progress

**Query Parameters**:
- `repository`: Which repository
- `timeframe`: Date range
- `phase`: Filter by ceremonial phase

**Response**:
\`\`\`typescript
{
  repository: string;
  timeframe: string;
  structuralTension: {
    currentState: {
      completionPercentage: number;
      description: string;
      gaps: string[];
    };
    desiredState: {
      vision: string;
      milestones: string[];
    };
    tensionGap: number;
    collectiveProgress: {
      byPhase: Record<CeremonialPhase, number>;
      overallPercentage: number;
      nextMilestone: string;
    };
  };
}
\`\`\`

**Key Insight**: Structural tension is visualized as gap between current and desired states, driving collective progress.

---

## 5. CEREMONIAL ARCHIVE (2 endpoints)

### POST /api/ceremony/archive/store

**Purpose**: Store ceremonies with seven-generation preservation

**Request Schema**:
\`\`\`typescript
{
  ceremonyId: string;
  ceremonialData: CeremonyData;
  preservationContext: {
    communityName: string;
    generationContext: string;
    accessibility: boolean;
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  archiveId: string;
  storageKey: string;
  preserved: boolean;
  accessibleFor: "seven-generations";
  relationshipLinks: string[];
}
\`\`\`

**Key Insight**: Archives preserve not just data but relational context for seven generations (permanence).

---

### GET /api/ceremony/archive/retrieve

**Purpose**: Retrieve ceremony history with relational context

**Query Parameters**:
- `pattern`: Search pattern (e.g., "issue", "pr", "commit")
- `timeframe`: Date range
- `phase`: Filter by ceremonial phase
- `participant`: Filter by person

**Response**:
\`\`\`typescript
{
  ceremonies: CeremonyData[];
  relationshipLinks: RelationalConnection[];
  statistics: {
    totalCeremonies: number;
    byPhase: Record<string, number>;
    participants: string[];
  };
}
\`\`\`

**Key Insight**: Archives maintain relational links - ceremonies are not isolated events but interconnected relationships.

---

## 6. GITHUB INTEGRATION (1 endpoint)

### POST /api/ceremony/webhook/github

**Purpose**: Process GitHub events ceremonially

**Request**: GitHub webhook payload (events: issues, pull_request, push, pull_request_review)

**Processing**:
\`\`\`
1. Parse GitHub event
2. Extract ceremonial context
3. Determine ceremonial phase
4. Extract participants
5. Calculate structural impact
6. Create ceremony record
7. Return status
\`\`\`

**Response**:
\`\`\`typescript
{
  processed: boolean;
  ceremonyCreated: boolean;
  ceremonyId?: string;
  phase?: CeremonialPhase;
  participants?: string[];
}
\`\`\`

**Key Insight**: GitHub events are automatically transformed into ceremonies, maintaining ceremonial context for all development activities.

---

## Data Flow Summary

\`\`\`
User Action (Issue, Commit, PR)
    ↓
API Request (with ceremonial context)
    ↓
Store in Ceremonial Spiral (Redis)
    ↓
Create Relational Links
    ↓
Update Indices
    ↓
Return Response with Status/Next Phase
    ↓
(GitHub webhook auto-processes events)
\`\`\`

---

## Type Safety

**Core Interfaces** (from `types/ceremony.ts`):
- `CeremonyData` - Main ceremony record
- `CeremonialPhase` - 5-phase cycle
- `Participant` - Person with role & perspective
- `ConsensusStatus` - 4-phase consensus workflow
- `StructuralTension` - Current vs desired state
- `RelationalConnection` - Links between ceremonies
- `CeremonialContext` - Intention & timing

**All endpoints are fully typed**, enabling:
- Type-safe API generation
- Schema validation
- Clear contracts
- IDE autocompletion

---

## Authentication

All endpoints require:
- **Header**: `Authorization: Bearer {token}`
- **Valid Tokens**:
  - `ITERAX_TOKEN_WRITER` (write operations)
  - `ITERAX_TOKEN_READER` (read operations)
  - `THREEWAY_TOKEN` (both, with writer access)

---

## Expansion Gaps

### Operations Not Yet Covered

1. **Session Management**
   - No session creation/management
   - No temporal containers for multiple ceremonies

2. **Directional Operations**
   - No explicit North/East/South/West/Center operations
   - No directional context routing
   - No direction-specific consensus

3. **Role Management**
   - Participant role is simple (just role name)
   - No role-based permissions
   - No role-specific workflows

4. **Langfuse Integration**
   - No prompt retrieval
   - No evaluation/scoring
   - No trace creation
   - No prompt templates

5. **Reporting & Analytics**
   - Limited to tension chart
   - No participant statistics
   - No consensus rates
   - No phase duration metrics

6. **Relationship Analysis**
   - Links are stored but not analyzed
   - No dependency mapping
   - No impact assessment

---

## Recommendations for Extension

### Tier 1: Session Management (Critical for CustomGPT)
- Create session container concept
- Link ceremonies to sessions
- Track session lifecycle
- Enable session-wide consensus

### Tier 2: Directional Framework (Cultural Foundation)
- Add directional routing
- Implement direction-specific operations
- Map ceremonies to directions
- Create directional contexts

### Tier 3: Enhanced Integration (External Systems)
- Langfuse prompt integration
- Role-based access control
- Advanced reporting
- Third-party webhooks

### Tier 4: Analysis & Insights (Intelligence)
- Relationship dependency analysis
- Pattern recognition
- Predictive metrics
- Community health dashboards

---

**Next**: Document the 4-directions framework and ceremony/session relationship before designing 30-operation expansion.
