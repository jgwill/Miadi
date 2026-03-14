# Structural Tension in Ceremony — Collective Progress Visualization

## Desired Outcome
A structural tension visualization that shows the collective journey toward shared vision — rendering the creative distance between current reality and desired outcome as a living chart that tracks ceremonies, completion percentages, and community contributions over configurable timeframes.

## Current Reality
The `GET /api/ceremony/tension/chart` endpoint retrieves chart data from `structuralTensionTracker` with repository and timeframe parameters. It combines completion percentages, ceremony counts, and collective progress into a `TensionChartData` response. The dashboard renders this data via the `StructuralTensionChart` component.

## Structural Tension Resolution
The tension chart makes structural tension visible and shared — rather than tracking individual tasks, it shows the community's collective movement toward a ceremonial vision. The creative distance itself becomes a creative force, naturally drawing the system forward through ceremony rather than willpower.

---

## API: `GET /api/ceremony/tension/chart`

**File**: `Miadi/app/api/ceremony/tension/chart/route.ts`  
**Auth**: Read access (any valid token)

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `repository` | `string` | `"jgwill/Miadi"` | Repository to track |
| `timeframe` | `"week" \| "month" \| "quarter" \| "all"` | `"month"` | Time window for chart data |

### Response: `TensionChartData`

\`\`\`typescript
{
  repository: string;
  timeframe: string;
  structuralTension: {
    currentState: {
      completionPercentage: number;     // Latest completion %
      description: string;              // Current state narrative
      areasToCreate: string[];            // What remains to be created
    },
    desiredState: {
      vision: string;                   // The shared vision
      milestones: string[];             // Vision milestones
    },
    creativeDistance: number;            // 100 - completionPercentage
    progressChart: {
      dates: string[];                  // Timeline dates
      completionPercentages: number[];  // % at each date
      ceremonies: number[];             // Ceremony count at each date
    },
    collectiveContributions: any;       // Community contribution data
  }
}
\`\`\`

### Data Assembly Flow
\`\`\`
1. structuralTensionTracker.getChartData(repository, timeframe)
   → { dates, completionPercentages, ceremonies }
2. structuralTensionTracker.getCollectiveProgress(repository)
   → collective contribution metrics
3. Calculate currentPercentage from latest completionPercentages entry
4. Compute creativeDistance = 100 - currentPercentage
5. Assemble TensionChartData response
\`\`\`

---

## Structural Tension Model

### Current Reality
Represents where the community stands now:
- **completionPercentage**: Quantified progress (0–100)
- **description**: Human-readable narrative of present reality
- **areasToCreate**: Named areas the community is moving toward — what remains to be created

### Desired Outcome
The vision the community is creating:
- **vision**: The complete ceremonial platform — "Complete Ceremony Spiral platform honoring Indigenous relational accountability"
- **milestones**: Concrete markers of vision manifestation
  - All ceremony API endpoints functional
  - React dashboard with visualizations
  - GitHub webhook processing
  - Community consensus workflows active

### Creative Distance
The creative distance between current reality and desired outcome:
\`\`\`
creativeDistance = 100 - completionPercentage
\`\`\`
This creative distance is not a deficit — it is the structural force that naturally draws the system toward resolution. As ceremonies accumulate and milestones manifest, the distance narrows through creative advancement.

### Progress Chart
Time-series data showing the journey:
- **dates**: Timeline markers
- **completionPercentages**: Progress curve over time
- **ceremonies**: Ceremony frequency — the ceremonial rhythm that drives progress

---

## Service: `structuralTensionTracker`

From `@/lib/ceremonial-spiral`:

| Method | Purpose |
|--------|---------|
| `getChartData(repository, timeframe)` | Time-series progress data (dates, percentages, ceremony counts) |
| `getCollectiveProgress(repository)` | Community contribution metrics |

### Timeframe Behavior
| Value | Window |
|-------|--------|
| `week` | Last 7 days |
| `month` | Last 30 days |
| `quarter` | Last 90 days |
| `all` | Full history |

---

## UI Component: `StructuralTensionChart`

**File**: `Miadi/components/ceremony/StructuralTensionChart.tsx`  
**Used in**: `/ceremony/dashboard`

### Desired Outcome
A visual chart that renders the structural tension — showing the trajectory from current reality toward desired outcome, with ceremony frequency overlaid to reveal the relationship between ceremonial activity and progress.

### Props
Receives `TensionChartData.structuralTension` or equivalent data from the dashboard's `useCeremonySpiral()` hook.

### Visual Elements
- **Progress curve**: Line chart of completion percentages over time
- **Ceremony frequency**: Bar or scatter overlay showing ceremony counts
- **Creative distance indicator**: Visual representation of remaining creative distance
- **Current/desired markers**: Clear labels for where we are and where we're creating toward

---

## Creative Orientation in Tension

### Advancing Pattern
The tension chart embodies creative orientation:
- **Vision-first**: Desired state is defined before measuring current reality
- **Tension as energy**: The creative distance creates natural forward motion — not anxiety about what remains
- **Ceremony as fuel**: Each ceremony moves the completion percentage — relational activity drives technical progress
- **Collective journey**: `collectiveContributions` ensures this is a community metric, not an individual dashboard

### Contrast with Reactive Pattern
| Creative Orientation (This System) | Reactive Approach (Avoided) |
|---|---|
| "Vision: Complete ceremonial platform" | "Bug count: 23 remaining" |
| "Creative distance: 35% remaining" | "Backlog: 47 unresolved tickets" |
| "Ceremonies driving progress" | "Sprint velocity declining" |
| "Collective contributions" | "Individual story points" |

---

## Advancing Patterns

- **Tension as creative force**: The creative distance between current reality and desired outcome naturally advances the system — no willpower needed
- **Ceremony frequency correlation**: Chart reveals how ceremonial activity relates to progress
- **Timeframe flexibility**: Week/month/quarter/all views allow both tactical and strategic perspective
- **Community-centric**: Collective contributions foreground community over individuals
- **Vision permanence**: Desired state milestones remain stable; current reality advances toward them

## All My Relations 🌿
