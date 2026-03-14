# Ceremony Dashboard — Collective Progress Interface

## Desired Outcome
A dashboard that presents the ceremony subsystem's living state — total ceremonies, active consensus processes, and structural tension — through widgets that honor collective progress over individual metrics, with a ceremonial timeline showing the community's journey.

## Current Reality
The `/ceremony/dashboard` page uses the `useCeremonySpiral()` hook to fetch ceremony data and renders three core components: `StructuralTensionChart`, `CeremonialTimeline`, and `ConsensusStatus`. The layout uses a responsive grid with summary cards showing total ceremonies and active consensus count. `CeremonyNav` provides tab navigation shared with the other ceremony pages.

## Structural Tension Resolution
The dashboard creates a single point of awareness for the ceremony subsystem — making visible the structural tension between current reality and shared vision, the rhythm of ceremonial activity over time, and the state of community consensus processes.

---

## Page: `/ceremony/dashboard`

**File**: `Miadi/app/ceremony/dashboard/page.tsx`  
**Client Component**: `"use client"`

### Behavior
- Fetches ceremony data via `useCeremonySpiral()` hook
- Displays loading state with spinner while data loads
- Renders summary cards and three visualization components
- `CeremonyNav` active on "dashboard" tab

### Layout Structure
\`\`\`
┌──────────────────────────────────────────────────────────────┐
│  [Medicine Wheel]  [Ceremonies]  [Dashboard ←active]         │
├──────────────────────────────────────────────────────────────┤
│  Ceremony Spiral Dashboard                                   │
│  Honoring Indigenous relational accountability in technical   │
│  development                                                 │
├───────────────┬──────────────────┬───────────────────────────┤
│ Total         │ Active           │ (third card)              │
│ Ceremonies    │ Consensus        │                           │
│ {count}       │ {count}          │                           │
├───────────────┴──────────────────┴───────────────────────────┤
│                                                               │
│  StructuralTensionChart                                      │
│  [progress visualization]                                     │
│                                                               │
├───────────────────────────────────┬──────────────────────────┤
│  CeremonialTimeline               │  ConsensusStatus         │
│  [ceremony events over time]      │  [active consensus]      │
└───────────────────────────────────┴──────────────────────────┘
\`\`\`

### Grid Layout
- **Top row**: 3 summary cards in `lg:grid-cols-3`
- **Middle**: Full-width `StructuralTensionChart`
- **Bottom**: Two-column layout with timeline and consensus

---

## Hook: `useCeremonySpiral`

**File**: `Miadi/lib/ceremony-spiral-hooks.ts`

### Desired Outcome
A React hook that provides ceremony data to dashboard components with loading state management.

### Returns
\`\`\`typescript
{
  ceremonies: CeremonyLog[];   // All ceremony records
  loading: boolean;            // Data loading state
}
\`\`\`

---

## Component: Summary Cards

Built with `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` from `@/components/ui/card`.

### Total Ceremonies Card
- **Title**: "Total Ceremonies"
- **Description**: "All ceremonial events"
- **Value**: `ceremonies.length` rendered as large bold number

### Active Consensus Card
- **Title**: "Active Consensus"
- **Description**: "Ongoing community dialogue"
- **Value**: Count of ceremonies with active consensus workflows

---

## Component: `StructuralTensionChart`

**File**: `Miadi/components/ceremony/StructuralTensionChart.tsx`  
**Spec**: `06-structural-tension-ceremony.spec.md`

### Desired Outcome
Visualize the structural tension between current reality and desired outcome, showing how ceremonial activity drives collective progress over time.

### Data Source
Fetches from `GET /api/ceremony/tension/chart` or receives data through props from the dashboard.

### Visual Elements
- Progress trajectory (completion % over time)
- Ceremony frequency overlay
- Creative distance indicator
- Current state and desired state labels

---

## Component: `CeremonialTimeline`

**File**: `Miadi/components/ceremony/CeremonialTimeline.tsx`

### Desired Outcome
A chronological view of ceremonial events — showing the community's ceremonial rhythm as a timeline of ceremonies with their directions, types, and participants.

### Props
Receives ceremony array from `useCeremonySpiral()`.

### Behavior
- Renders ceremonies in chronological order
- Each event shows direction color, type icon, timestamp
- Participants listed for each ceremony
- Direction-colored accents using `DIRECTION_COLORS`

---

## Component: `ConsensusStatus`

**File**: `Miadi/components/ceremony/ConsensusStatus.tsx`

### Desired Outcome
A live view of active consensus processes — showing which PRs are in community dialogue, what phase each is in, and participation rates.

### Behavior
- Lists active consensus workflows
- Shows current phase (Review/Dialogue/Synthesis/Agreement)
- Displays participation rate and perspective balance
- Highlights workflows ready for merge

---

## Dashboard Dependencies

| Dependency | Source | Purpose |
|------------|--------|---------|
| `useCeremonySpiral` | `@/lib/ceremony-spiral-hooks` | Data fetching hook |
| `CeremonialTimeline` | `@/components/ceremony/` | Timeline visualization |
| `StructuralTensionChart` | `@/components/ceremony/` | Tension visualization |
| `ConsensusStatus` | `@/components/ceremony/` | Consensus tracking |
| `Card` components | `@/components/ui/card` | UI card primitives |
| `CeremonyNav` | `../page` (ceremony hub) | Shared navigation |

---

## Loading State

### Behavior
While `useCeremonySpiral().loading` is true:
- Container renders with `CeremonyNav` (navigation always available)
- Center-aligned spinner with "Loading ceremonies..." text
- Minimum height ensures no layout shift when data arrives

---

## Advancing Patterns

- **Collective metrics**: Total ceremonies and active consensus foreground community activity over individual productivity
- **Three-panel synthesis**: Structural tension + timeline + consensus create a complete ceremonial awareness
- **Shared navigation**: `CeremonyNav` maintains consistent navigation across all ceremony pages
- **Loading-first UX**: Navigation stays functional during data load — participants are never lost
- **Vision-centered**: Structural tension chart keeps the shared vision visible and central

## All My Relations 🌿
