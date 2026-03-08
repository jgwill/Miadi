# Ceremony Spiral Implementation Guide

## Overview

The Ceremony Spiral API has been implemented to integrate Indigenous relational accountability principles with technical development processes. This implementation honors Sean Wilson's Indigenous research methodology while creating a practical system for ceremonial development workflows.

## What Has Been Implemented

### 1. Type Definitions (`types/ceremony.ts`)

Complete TypeScript type definitions for all ceremony-related data structures:

- `CeremonyData` - Core ceremony information
- `CeremonialPhase` - Five ceremonial phases (miigwechiwendam, nindokendaan, ningwaab, nindoodam, migwech)
- `Participant` - Community participant with perspective (indigenous/western/both)
- `ConsensusStatus` - Consensus tracking (Review, Dialogue, Synthesis, Agreement)
- `StructuralTension` - Gap between current and desired state
- Request/Response types for all API endpoints

### 2. Core Libraries

#### `lib/ceremonial-spiral.ts`

Extension of the existing memory-spiral architecture with ceremonial context:

- **CeremonialSpiral class**
  - `storeCeremony()` - Store ceremony with relational accountability
  - `retrieveCeremonyHistory()` - Retrieve ceremonies with filters
  - `getRelationalConnections()` - Track ceremony relationships
  - Seven-generation preservation built-in

- **ConsensusBuilder class**
  - `initializeConsensus()` - Start consensus workflow
  - `updateConsensus()` - Record viewpoints
  - `getConsensusStatus()` - Check consensus state
  - `validatePerspectives()` - Ensure required perspectives present
  - Automatic phase progression (Review → Dialogue → Synthesis → Agreement)

- **StructuralTensionTracker class**
  - `storeTension()` - Record structural tension
  - `getChartData()` - Get time-series data for visualization
  - `getCollectiveProgress()` - Calculate collective advancement

#### `lib/github-ceremony-processor.ts`

Process GitHub webhook events through ceremonial lens:

- **Event Detection**
  - `isCeremonialEvent()` - Detect ceremonial labels/keywords
  - `extractCeremonialPhase()` - Determine appropriate phase
  - `extractParticipants()` - Identify community members
  - `extractRelationshipImpacts()` - Parse relationship impacts

- **Event Processors**
  - `processIssueOpened()` - Create ceremonial issue
  - `processPROpened()` - Initialize PR consensus
  - `processPRReviewSubmitted()` - Update consensus with review
  - `processPRMerged()` - Create merge ceremony
  - `processCommits()` - Track ceremonial commits

#### `lib/ceremony-spiral-hooks.ts`

React hooks for client-side ceremony access:

- `useCeremonySpiral()` - Load ceremonies with filters
- `useCeremonyTension()` - Get structural tension data
- `useConsensus()` - Track active consensus processes
- `useCreateCeremony()` - Create new ceremonies
- `useUpdateConsensus()` - Update consensus viewpoints

### 3. API Endpoints

All endpoints follow RESTful patterns and return JSON:

#### Issue Management

- `POST /api/ceremony/issue/create` - Create ceremonial issue
- `GET /api/ceremony/issue/[issueId]/status` - Get issue status

#### Commit Ceremonies

- `POST /api/ceremony/commit/prepare` - Prepare commit with acknowledgments
- `POST /api/ceremony/commit/finalize` - Finalize after consensus

#### Pull Request Consensus

- `POST /api/ceremony/pr/create` - Create PR with consensus workflow
- `POST /api/ceremony/pr/[prNumber]/consensus-update` - Update consensus
- `POST /api/ceremony/pr/[prNumber]/merge` - Ceremonial merge

#### Structural Tension

- `GET /api/ceremony/tension/chart` - Get collective progress chart

#### Ceremonial Archive

- `POST /api/ceremony/archive/store` - Store with seven-generation preservation
- `GET /api/ceremony/archive/retrieve` - Retrieve ceremony history

#### GitHub Integration

- `POST /api/ceremony/webhook/github` - Receive and process GitHub webhooks
- `GET /api/ceremony/webhook/github` - Health check

### 4. React Components

#### Dashboard (`app/ceremony/dashboard/page.tsx`)

Main ceremony interface showing:
- Total ceremonies count
- Active consensus processes
- Completed ceremonies
- Structural tension chart
- Ceremonial timeline
- Consensus status

#### Components (`components/ceremony/`)

- **CeremonialTimeline** - Displays ceremonies in circular time
  - Color-coded by phase
  - Shows participants and impacts
  - Consensus status indicators

- **StructuralTensionChart** - Visualizes collective progress
  - Progress bar showing completion %
  - Current state gaps
  - Desired state vision
  - Collective contributions metrics
  - Tension gap calculation

- **ConsensusStatus** - Active consensus processes
  - Phase indicators (Review, Dialogue, Synthesis, Agreement)
  - Participation rates
  - Perspective tracking
  - Ready-to-merge indicators

## Using the Ceremony Spiral

### Creating a Ceremonial Issue

\`\`\`bash
curl -X POST http://localhost:3333/api/ceremony/issue/create \
  -H "Content-Type: application/json" \
  -d '{
    "repository": "jgwill/Miadi",
    "ceremonialContext": {
      "phase": "nindokendaan",
      "intention": "Explore new feature with community",
      "communityParticipants": ["user1", "user2"],
      "timingRationale": "Aligned with community discussion cycle"
    },
    "issueContent": {
      "title": "Implement new feature",
      "body": "Description of the feature...",
      "labels": ["ceremony-aligned", "nindokendaan"]
    },
    "structuralTension": {
      "currentState": "Feature not available",
      "desiredState": "Feature implemented with community input",
      "gapAnalysis": "Need collaborative design process"
    }
  }'
\`\`\`

### Creating a Ceremonial PR

\`\`\`bash
curl -X POST http://localhost:3333/api/ceremony/pr/create \
  -H "Content-Type: application/json" \
  -d '{
    "repository": "jgwill/Miadi",
    "baseBranch": "main",
    "headBranch": "feature/new-feature",
    "ceremonialContext": {
      "intention": "Integrate new feature with ceremony",
      "communityParticipants": ["user1", "user2", "user3"],
      "consensusProcess": {
        "phases": ["Review", "Dialogue", "Synthesis", "Agreement"],
        "minimumParticipants": 3,
        "indigenousPerspectiveRequired": true,
        "westernPerspectiveRequired": true
      }
    },
    "prContent": {
      "title": "Add New Feature (Ceremony 2025-11-07)",
      "body": "This PR honors community input...",
      "labels": ["ceremony-pr", "consensus-required"]
    }
  }'
\`\`\`

### Updating Consensus

\`\`\`bash
curl -X POST http://localhost:3333/api/ceremony/pr/87/consensus-update \
  -H "Content-Type: application/json" \
  -d '{
    "prNumber": 87,
    "participant": "user1",
    "perspective": "indigenous",
    "consensusStatus": {
      "phase": "Dialogue",
      "viewpoint": {
        "agreement": "supporting",
        "concerns": ["Need more documentation"],
        "suggestions": ["Add ceremony notes to PR"]
      }
    }
  }'
\`\`\`

### GitHub Webhook Setup

Configure GitHub webhook to send events to:
\`\`\`
POST https://your-domain.com/api/ceremony/webhook/github
\`\`\`

Events to subscribe:
- issues (opened, closed, labeled)
- pull_request (opened, closed, review_requested, merged)
- issue_comment (created)
- pull_request_review (submitted)
- push (commits)

The processor will automatically:
- Detect ceremonial labels/keywords
- Extract phase and participants
- Store in spiral memory
- Initialize consensus workflows
- Track relational impacts

## Ceremonial Phases

### 1. Miigwechiwendam (Sacred Space Creation)
- Opening ceremony
- Setting intention
- Inviting participants
- **Color**: Purple

### 2. Nindokendaan (Two-Eyed Research)
- Investigation phase
- Both Indigenous and Western perspectives
- Learning and discovery
- **Color**: Blue

### 3. Ningwaab (Knowledge Integration)
- Synthesis of perspectives
- Pattern recognition
- Integration of learnings
- **Color**: Green

### 4. Nindoodam (Creative Expression)
- Implementation phase
- Building and creating
- Technical work with ceremony
- **Color**: Yellow

### 5. Migwech (Ceremonial Closing)
- Gratitude expression
- Acknowledgment of all contributors
- Reflection on impacts
- Seven-generation commitment
- **Color**: Pink

## Accessing the Dashboard

Navigate to: `http://localhost:3333/ceremony/dashboard`

The dashboard provides:
- Real-time ceremony tracking
- Collective progress visualization
- Active consensus monitoring
- Ceremonial timeline in circular time
- Community participation metrics

## Integration with Existing Systems

The Ceremony Spiral integrates with:

- **Memory Spiral** - Extends existing spiral memory patterns
- **Redis** - Uses Upstash Redis for storage
- **GitHub** - Processes webhooks for ceremonial events
- **React/Next.js** - Built with existing UI framework
- **Shadcn UI** - Uses existing component library

## Data Storage

All ceremony data is stored in Redis with:

- **Spiral Keys**: `Ceremony.{type}.{id}.{timestamp}`
- **Consensus Keys**: `Consensus.{ceremonyId}`
- **Tension Keys**: `Tension.{ceremonyId}`
- **Series Keys**: `TensionSeries.{repository}`
- **Index Keys**: `Ceremony.Index.{type}`

## Seven-Generation Preservation

All ceremonies are marked for permanent preservation:
- `sevenGenerationPreservation: true`
- `preservationPeriod: "permanent"`
- Relational links maintained
- Community access preserved

## Next Steps

To fully activate the Ceremony Spiral:

1. **Configure GitHub Webhooks**
   - Add webhook URL to repository settings
   - Select appropriate events
   - Add webhook secret

2. **Test API Endpoints**
   - Use curl commands above
   - Verify data in Redis
   - Check dashboard display

3. **Community Onboarding**
   - Introduce ceremonial phases to team
   - Explain consensus process
   - Practice ceremonial PR workflow

4. **Customize for Community**
   - Adjust phase names if needed
   - Configure perspective requirements
   - Set minimum participant counts

## Support

For questions or issues:
- Review `rispecs/Ceremony_Spiral_API.spec.md`
- Check ceremony dashboard at `/ceremony/dashboard`
- Examine Redis data with pattern `Ceremony.*`

## Migwech (Gratitude)

This implementation honors:
- Sean Wilson's Indigenous research methodology
- Community sovereignty over frameworks
- Circular time and spiral patterns
- Seven-generation thinking
- Relational accountability

May this code serve communities for seven generations.

---

*Implementation completed: 2025-11-07*
*Ceremony Spiral Version: 1.0.0*
