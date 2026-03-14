# Medicine Wheel Navigation — Interactive UI

## Desired Outcome
An interactive Medicine Wheel hub where participants select a direction and receive rich ceremonial context — teachings, medicines, life stages, and practices — through an SVG wheel interface with smooth quadrant selection and detailed direction panels.

## Current Reality
The `/ceremony` page renders an interactive SVG Medicine Wheel with four clickable/hoverable quadrants. Each direction maps to `DIRECTIONS` from `medicine-wheel-ontology-core`. Selecting a quadrant opens a `DirectionPanel` component showing the direction's full teachings. A shared `CeremonyNav` component provides tab navigation across the three ceremony pages.

## Structural Tension Resolution
The Medicine Wheel UI creates a visual entry point into the ceremony subsystem — participants engage with directions as lived relationships (not menu items), and the SVG wheel embodies circular Indigenous worldview rather than linear Western navigation.

---

## Page: `/ceremony`

**Component**: `CeremonyWheelPage`  
**File**: `Miadi/app/ceremony/page.tsx`  
**Client Component**: `"use client"`

### Behavior
- Renders an SVG circle divided into four quadrants (East, South, West, North)
- Each quadrant is clickable — sets `selected` direction state
- Hover state tracked separately via `hovered` state
- When a direction is selected, the `DirectionPanel` renders below the wheel
- `CeremonyNav` appears at top with three tabs: Medicine Wheel, Ceremonies, Dashboard

### Layout
- Contains `CeremonyNav` (shared navigation)
- Contains SVG Medicine Wheel (500×500 viewport)
- Contains `DirectionPanel` (conditionally rendered when direction selected)

### State
\`\`\`typescript
const [selected, setSelected] = useState<DirectionName | null>(null);
const [hovered, setHovered] = useState<DirectionName | null>(null);
\`\`\`

---

## Component: `CeremonyNav`

**Exported from**: `Miadi/app/ceremony/page.tsx`  
**Shared across**: All ceremony pages

### Behavior
- Three navigation links: Medicine Wheel (`/ceremony`), Ceremonies (`/ceremony/ceremonies`), Dashboard (`/ceremony/dashboard`)
- Active tab highlighted with `bg-primary text-primary-foreground`
- Inactive tabs show hover state with `hover:bg-secondary`

### Layout
\`\`\`
┌─ [Medicine Wheel] ─ [Ceremonies] ─ [Dashboard] ─┐
│          ↑ active tab highlighted                │
└──────────────────────────────────────────────────┘
\`\`\`

---

## Component: SVG Medicine Wheel

### Desired Outcome
A circular SVG that embodies the Medicine Wheel — four colored quadrants representing the Four Directions, with hover and click interactions that feel respectful and intentional.

### Geometry
- **Canvas**: 500×500 SVG viewport
- **Center**: `(CX=250, CY=250)`
- **Radius**: `R=200`
- **Quadrants**: Four arc paths computed via `quadrantPath(startAngle, endAngle)`

### Quadrant Mapping
| Direction | Color | Start Angle | End Angle | Position |
|-----------|-------|-------------|-----------|----------|
| East | Yellow | 315° | 45° | Right |
| South | Red | 45° | 135° | Bottom |
| West | Black | 135° | 225° | Left |
| North | White | 225° | 315° | Top |

### Path Generation
\`\`\`typescript
function quadrantPath(startAngle: number, endAngle: number): string {
  // SVG arc path from center to circumference
  // M center → L start point → A arc → Z close
}
\`\`\`

### Interactions
- **Click**: Sets `selected` to the direction, opening `DirectionPanel`
- **Hover**: Sets `hovered` state, providing visual feedback (opacity/scale change)
- **Colors**: Sourced from `DIRECTION_COLORS` in `medicine-wheel-ontology-core`

---

## Component: `DirectionPanel`

**File**: `Miadi/components/ceremony/DirectionPanel.tsx`

### Desired Outcome
When a participant selects a direction from the wheel, the panel reveals the direction's full ceremonial context — Ojibwe name, season, medicine, life stage, teachings, and practices — creating a learning moment embedded in the navigation itself.

### Props
\`\`\`typescript
{
  direction: DirectionDefinition  // From DIRECTIONS array in medicine-wheel-ontology-core
}
\`\`\`

### Content Structure
Each direction panel presents:
- **Direction Name** with Ojibwe name (e.g., "EAST — Waabinong")
- **Color & Season** (e.g., Yellow, Spring)
- **Medicine** (e.g., Tobacco, Cedar, Sage, Sweetgrass)
- **Life Stage** (e.g., "Birth–7 Years: Good Life")
- **Core Teachings** — Direction-specific wisdom
- **Suggested Practices** — Actionable ceremonial activities

### Direction Data (from `medicine-wheel-ontology-core`)

| Direction | Ojibwe | Color | Season | Medicine | Life Stage |
|-----------|--------|-------|--------|----------|------------|
| East | Waabinong | Yellow | Spring | Tobacco | Birth–7 yrs |
| South | Zhaawanong | Red | Summer | Cedar | 7–14 yrs |
| West | Ningaabi'anong | Black | Autumn | Sage | 14–21 yrs |
| North | Giiwedinong | White | Winter | Sweetgrass | 21+ yrs |

---

## Navigation Architecture

### Tab Flow
\`\`\`
/ceremony (Medicine Wheel) ←→ /ceremony/ceremonies (List) ←→ /ceremony/dashboard (Dashboard)
\`\`\`

### Direction Selection Flow
\`\`\`
SVG Quadrant Click → setSelected(direction) → DirectionPanel renders
  → Teachings, medicines, practices displayed
  → User may navigate to /ceremony/ceremonies?direction=east for filtered ceremonies
\`\`\`

---

## Advancing Patterns

- **Visual-first engagement**: SVG wheel creates embodied (not textual) first contact with directions
- **Progressive disclosure**: Clicking reveals depth; no information overload upfront
- **Shared navigation**: `CeremonyNav` exported for reuse across all ceremony pages
- **Circular layout**: Wheel geometry honors circular worldview — no hierarchy among directions

## All My Relations 🌿
