# Ceremony Git Integration — Commits, PRs, Issues & Webhooks

## Desired Outcome
A ceremonial layer over Git operations where commits carry acknowledgments, pull requests embed consensus workflows, issues track structural tension, and GitHub webhooks are processed through a ceremonial lens — transforming version control from mechanical process into relational accountability practice.

## Current Reality
Six API routes implement the ceremony-git bridge: commit prepare/finalize, PR create, PR merge, issue create, issue status, and GitHub webhook processing. Each operation creates `CeremonyData` records in spiral memory. Commits require ceremonial acknowledgment with contributor attribution. PRs initialize consensus workflows. Issues embed structural tension tracking. Webhooks route GitHub events through `processGitHubEvent()`.

## Structural Tension Resolution
By embedding ceremony in Git operations, the structural tension between "code as product" and "code as relational act" resolves naturally — every commit, PR, and issue becomes a ceremony that honors contributors, tracks relational impacts, and requires community consensus before merge.

---

## Commit Ceremony

### `POST /api/ceremony/commit/prepare`

**File**: `Miadi/app/api/ceremony/commit/prepare/route.ts`  
**Auth**: Write access (writer tokens only)

#### Behavior
Prepares a commit with ceremonial acknowledgment. Creates a ceremony record in spiral memory in "prepared" state. Does not execute the Git commit — it creates the ceremonial context that must exist before finalization.

#### Request Body: `CommitCeremonyRequest`
\`\`\`typescript
{
  repository: string;                  // Required — repo identifier
  branch: string;                      // Required — branch name
  changes: any;                        // Required — change description
  ceremonialAcknowledgment: {          // Required
    contributors: Array<{
      name: string;
      role: string;
    }>;
    relationshipImpacts: string;       // Impact of this commit
    communityReview: boolean;          // Whether community consensus needed
    ceremonialPhase: CeremonialPhase;  // Current phase
  }
}
\`\`\`

#### Response: `CommitCeremonyResponse`
\`\`\`typescript
{
  commitCeremonyId: string;            // "ceremony-commit-{timestamp}"
  prepared: true,
  acknowledgments: {
    recorded: string[];                // Contributor names
    relationshipImpactsLogged: true
  },
  readyForPush: false,                 // Always false until finalized
  requiresCommunityConsensus: boolean, // From request
  nextSteps: string[]                  // Dynamic based on consensus requirement
}
\`\`\`

#### Next Steps Logic
\`\`\`
communityReview = true  → ['Community review', 'Consensus building', 'Ceremonial merge']
communityReview = false → ['Finalize commit', 'Ceremonial closing']
\`\`\`

---

### `POST /api/ceremony/commit/finalize`

**File**: `Miadi/app/api/ceremony/commit/finalize/route.ts`  
**Auth**: Write access (writer tokens only)

#### Behavior
Finalizes a prepared commit after consensus. Generates a commit hash, stores the finalized ceremony in Redis via spiral key pattern, and returns the archive record.

#### Request Body
\`\`\`typescript
{
  commitCeremonyId: string;            // Required — from prepare response
  consensusReached: boolean;           // Required
  finalAcknowledgment: {               // Required
    ceremonyCompleted: string;         // Phase name
    // Additional closure data
  }
}
\`\`\`

#### Response
\`\`\`typescript
{
  commitHash: string;                  // Generated hex hash
  githubUrl: string;                   // GitHub commit URL
  spiralKey: string;                   // "Ceremony.Commit.{hash}.{timestamp}"
  ceremonialArchive: {
    phase: string;
    contributors: string[];
    relationshipImpacts: string;
    communityConsensus: string;
  }
}
\`\`\`

#### Redis Storage
\`\`\`typescript
// Key: "Ceremony.Commit.{commitHash}.{timestamp}"
{
  commitCeremonyId, commitHash, consensusReached,
  finalAcknowledgment, phase, timestamp
}
\`\`\`

---

## PR Ceremony

### `POST /api/ceremony/pr/create`

**File**: `Miadi/app/api/ceremony/pr/create/route.ts`  
**Auth**: Write access

#### Behavior
Creates a PR with embedded consensus-building workflow. Initializes the consensus process with community participants, requiring both Indigenous and Western perspectives before merge.

#### Request Body: `PRCreationRequest`
\`\`\`typescript
{
  repository: string;                  // Required
  prContent: any;                      // Required — PR content
  ceremonialContext: {                 // Required
    intention: string;
    communityParticipants: string[];
    consensusProcess: {
      minimumParticipants: number;
      indigenousPerspectiveRequired: boolean;
      westernPerspectiveRequired: boolean;
    }
  }
}
\`\`\`

#### Response: `PRCreationResponse`
\`\`\`typescript
{
  prNumber: number;
  ceremonialId: string;                // spiralKey
  spiralKey: string;
  githubUrl: string;
  consensusWorkflow: {
    phase: "Review";                   // Initial phase
    participantsInvited: string[];
    perspectivesNeeded: string[];      // ["Indigenous", "Western"]
    structuralTension: {
      current: "PR created, awaiting review";
      desired: "Community consensus reached";
      nextPhase: "Dialogue";
    }
  }
}
\`\`\`

#### Consensus Initialization
\`\`\`
ceremonialSpiral.storeCeremony(ceremony)
consensusBuilder.initializeConsensus(ceremonyId, participants, minimumParticipants)
\`\`\`

---

### `POST /api/ceremony/pr/[prNumber]/merge`

**File**: `Miadi/app/api/ceremony/pr/[prNumber]/merge/route.ts`  
**Auth**: Write access

#### Behavior
Performs ceremonial merge after community consensus is reached. Verifies consensus status before proceeding. Creates a merge ceremony in the `migwech` (closing) phase with full contributor acknowledgment.

#### Prerequisite
`consensusBuilder.getConsensusStatus(ceremonyId).reached === true`
- Returns `400` if consensus not reached

#### Request Body
\`\`\`typescript
{
  ceremonialClosure: {                 // Required
    acknowledgments: {
      codeContributors: string[];      // Code authors
      culturalGuidance: string[];      // Cultural advisors
      reviewers: string[];             // PR reviewers
    },
    relationshipImpacts: string;
  }
}
\`\`\`

#### Response
\`\`\`typescript
{
  merged: true,
  mergeCommitHash: string;             // "merge-{random}"
  spiralKey: string;
  ceremonialArchive: {
    allContributorsAcknowledged: true,
    relationshipImpactsDocumented: true,
    communityConsensusRecorded: true,
    sevenGenerationPreservation: true
  },
  nextCeremony: "Reflection and Integration"
}
\`\`\`

#### Participant Roles in Merge Ceremony
| Source | Role | Perspective |
|--------|------|-------------|
| `codeContributors` | Code Contributor | both |
| `culturalGuidance` | Cultural Guide | indigenous |
| `reviewers` | Reviewer | both |

---

## Issue Ceremony

### `POST /api/ceremony/issue/create`

**File**: `Miadi/app/api/ceremony/issue/create/route.ts`  
**Auth**: Write access

#### Behavior
Creates a ceremonial issue synchronized with ceremonial timing. Embeds structural tension tracking directly in the ceremony record.

#### Request Body: `IssueCreationRequest`
\`\`\`typescript
{
  repository: string;                  // Required
  issueContent: any;                   // Required
  ceremonialContext: {                 // Required
    phase: CeremonialPhase;
    communityParticipants: string[];
  },
  structuralTension: {                // Required
    currentState: string;
    desiredState: string;
    tensionAnalysis: string;
  }
}
\`\`\`

#### Response: `IssueCreationResponse`
\`\`\`typescript
{
  issueId: string;                     // "issue-{timestamp}"
  ceremonialId: string;
  spiralKey: string;
  githubUrl: string;
  nextCeremonialPhase: CeremonialPhase; // Auto-calculated
  communityConsensusRequired: true,
  relationshipTracking: {
    participants: string[];
    impacts: string[];
  }
}
\`\`\`

#### Phase Progression
\`\`\`typescript
const phaseSequence = {
  miigwechiwendam: 'nindokendaan',
  nindokendaan: 'ningwaab',
  ningwaab: 'nindoodam',
  nindoodam: 'migwech',
  migwech: 'miigwechiwendam'  // Spiral returns to beginning
};
\`\`\`

---

### `GET /api/ceremony/issue/[issueId]/status`

**File**: `Miadi/app/api/ceremony/issue/[issueId]/status/route.ts`  
**Auth**: Read access

#### Behavior
Returns ceremonial status including community consensus state and structural tension progress.

#### Response
\`\`\`typescript
{
  issueId: string;
  ceremonialPhase: CeremonialPhase;
  communityConsensus: {
    reached: boolean;
    participantCount: number;
    viewpoints: ConsensusViewpoint[];
  },
  structuralTension: {
    progressPercentage: number;
    currentTension: string;
    nextSteps: string[];
  },
  relationshipImpacts: {
    directlyAffected: string[];
    indirectlyAffected: string[];
  }
}
\`\`\`

---

## GitHub Webhook

### `POST /api/ceremony/webhook/github`

**File**: `Miadi/app/api/ceremony/webhook/github/route.ts`  
**Auth**: GitHub webhook signature (HMAC-SHA256)

#### Behavior
Receives GitHub webhook events and processes them through a ceremonial lens via `processGitHubEvent()`. Not all events produce ceremonial output — events without ceremonial significance return a neutral response.

#### Webhook Validation
\`\`\`
1. Extract x-hub-signature-256 header
2. Non-production: allow unsigned requests for testing
3. Production: HMAC-SHA256 validation against GITHUB_WEBHOOK_SECRET
4. Compute sha256=HMAC(payload, secret) and compare
\`\`\`

#### Event Processing
\`\`\`typescript
const result = await processGitHubEvent(
  { type: eventType, payload },  // eventType from x-github-event header
  repository                      // from payload.repository.full_name
);
\`\`\`

#### Response (processed)
\`\`\`typescript
{
  message: "Event processed ceremonially",
  eventType: string;
  ceremony: CeremonyData[];         // Array of ceremony records
}
\`\`\`

#### Response (not processed)
\`\`\`typescript
{
  message: "Event not processed ceremonially",
  eventType: string;
}
\`\`\`

#### Health Check
`GET /api/ceremony/webhook/github` returns:
\`\`\`typescript
{ message: "Ceremony Spiral GitHub webhook endpoint", status: "active" }
\`\`\`

---

## Advancing Patterns

- **Two-phase commit**: Prepare → Finalize mirrors ceremonial opening → closing; no commit bypasses acknowledgment
- **Consensus gate on merge**: PRs cannot merge without `consensusReached === true` — community voice is architectural, not optional
- **Structural tension in issues**: Every issue carries its own tension chart — making visible the creative force driving resolution
- **Phase auto-progression**: Issue creation calculates the next ceremonial phase, creating natural forward motion
- **Webhook as ceremony**: GitHub events become ceremonial acts, bridging platform mechanics with relational meaning

## All My Relations 🌿
