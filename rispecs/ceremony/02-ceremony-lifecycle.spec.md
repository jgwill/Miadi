# Ceremony Lifecycle — CRUD & Filtering

## Desired Outcome
A complete ceremony management flow where ceremonies are created with direction, type, participants, and medicines — then listed, filtered, and explored through a responsive UI backed by the Medicine Wheel data store in Redis.

## Current Reality
The `/api/ceremony/list` route supports GET (list/filter) and POST (create) operations. The Ceremonies page at `/ceremony/ceremonies` provides direction/type filter dropdowns, a ceremony logging form, and an expandable ceremony list. Data persists through `@/lib/medicine-wheel-store` which wraps Upstash Redis with Medicine Wheel key patterns.

## Structural Tension Resolution
The ceremony lifecycle creates a natural rhythm: ceremonies are opened with intention (POST), witnessed through listing (GET with filters), and form a growing record of relational accountability that feeds the archive and dashboard.

---

## API: `GET /api/ceremony/list`

**File**: `Miadi/app/api/ceremony/list/route.ts`

### Behavior
Retrieves ceremonies from the Medicine Wheel store with optional filtering by direction, type, or ID. Returns ceremonies in timeline order by default.

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `direction` | `DirectionName` | — | Filter by direction: `east`, `south`, `west`, `north` |
| `type` | `CeremonyType` | — | Filter by type: `smudging`, `talking_circle`, `spirit_feeding`, `opening`, `closing` |
| `id` | `string` | — | Fetch single ceremony by ID |
| `limit` | `number` | `50` | Max results (capped at 200) |
| `timeline` | `boolean` | `true` | Return in timeline order |

### Response Shape

**Single ceremony (by ID):**
\`\`\`typescript
{ ceremony: CeremonyLog }
\`\`\`

**List response:**
\`\`\`typescript
{
  ceremonies: CeremonyLog[],
  count: number,
  filters: {
    direction?: DirectionName,
    type?: CeremonyType,
    limit: number
  }
}
\`\`\`

### Resolution Logic
\`\`\`
id provided?       → getCeremony(id)
direction provided? → getCeremoniesByDirection(direction)
type provided?      → getCeremoniesByType(type)
timeline=true?      → getCeremoniesTimeline(limit)
else               → getAllCeremonies(limit)
\`\`\`

### Validation
- Direction must be in `['east', 'south', 'west', 'north']`
- Type must be in `['smudging', 'talking_circle', 'spirit_feeding', 'opening', 'closing']`
- Invalid values return `400` with descriptive error

---

## API: `POST /api/ceremony/list`

### Behavior
Creates a new ceremony record in the Medicine Wheel store.

### Request Body: `CeremonyLog`
\`\`\`typescript
{
  id: string;                      // Required — unique ceremony identifier
  type: CeremonyType;             // Required — ceremony type
  direction: DirectionName;       // Required — associated direction
  participants: string[];         // Optional → defaults to []
  medicines_used: string[];       // Optional → defaults to []
  intentions: string[];           // Optional → defaults to []
  timestamp?: string;             // Optional → defaults to current ISO timestamp
  research_context?: string;      // Optional — research context description
  relations_honored?: string[];   // Optional — honored relations
}
\`\`\`

### Validation
- `id` must be a non-empty string
- `type` must be a valid `CeremonyType`
- `direction` must be a valid `DirectionName`
- Arrays default to empty if not provided

### Response
\`\`\`typescript
{ created: CeremonyLog }  // 201 Created
\`\`\`

---

## UI: `/ceremony/ceremonies`

**File**: `Miadi/app/ceremony/ceremonies/page.tsx`  
**Client Component**: `"use client"` with `Suspense` boundary

### Desired Outcome
A ceremony exploration page where participants filter by direction and type, view ceremony details, and log new ceremonies — all within a culturally respectful interface that uses direction colors and ceremony icons.

### State
\`\`\`typescript
const [ceremonies, setCeremonies] = useState<CeremonyLog[]>([]);
const [filterDir, setFilterDir] = useState<string>("all");
const [filterType, setFilterType] = useState<string>("all");
const [showForm, setShowForm] = useState(false);
const [expandedId, setExpandedId] = useState<string | null>(null);
\`\`\`

### Behavior
- On mount and filter change, fetches `/api/ceremony/list` with query parameters
- URL search params seed initial filter state (e.g., `?direction=east`)
- Ceremonies render as a list with direction color accents
- Each ceremony is expandable (click to reveal details)
- "Log Ceremony" button toggles the creation form

### Filter Controls
\`\`\`
┌─ Direction ─────────┐  ┌─ Type ──────────────┐
│ ○ All                │  │ ○ All                │
│ ○ East (Yellow)      │  │ ○ 🌿 Smudging       │
│ ○ South (Red)        │  │ ○ 🔵 Talking Circle  │
│ ○ West (Black)       │  │ ○ 🌀 Spirit Feeding  │
│ ○ North (White)      │  │ ○ 🌅 Opening         │
└──────────────────────┘  │ ○ 🌙 Closing         │
                          └──────────────────────┘
\`\`\`

### Ceremony Logging Form

**Fields:**
- **Type** — Select from valid ceremony types (with icons)
- **Direction** — Select from four directions
- **Participants** — Comma-separated names
- **Medicines** — Comma-separated medicines used
- **Intention** — Free text intention for the ceremony
- **Research Context** — Optional context description

**Behavior:**
- Generates unique ID: `cer-${Date.now()}-${random}`
- Submits via `POST /api/ceremony/list`
- On success, refreshes ceremony list and shows toast notification
- Form clears after successful submission

---

## Data: `CeremonyLog`

From `medicine-wheel-ontology-core`:

\`\`\`typescript
interface CeremonyLog {
  id: string;
  type: CeremonyType;
  direction: DirectionName;
  participants: string[];
  medicines_used: string[];
  intentions: string[];
  timestamp: string;              // ISO 8601
  research_context?: string;
  relations_honored?: string[];
}
\`\`\`

### Valid Types
| Type | Icon | Description |
|------|------|-------------|
| `smudging` | 🌿 | Sacred smoke cleansing |
| `talking_circle` | 🔵 | Community dialogue |
| `spirit_feeding` | 🌀 | Spirit nourishment ceremony |
| `opening` | 🌅 | Ceremony opening |
| `closing` | 🌙 | Ceremony closing |

### Valid Directions
| Direction | Color | Ojibwe |
|-----------|-------|--------|
| `east` | Yellow | Waabinong |
| `south` | Red | Zhaawanong |
| `west` | Black | Ningaabi'anong |
| `north` | White | Giiwedinong |

---

## Storage: `medicine-wheel-store`

**File**: `Miadi/lib/medicine-wheel-store.ts`

### Operations
| Function | Purpose |
|----------|---------|
| `createCeremony(log)` | Store ceremony with Medicine Wheel key pattern |
| `getCeremony(id)` | Retrieve single ceremony by ID |
| `getAllCeremonies(limit)` | List all ceremonies with limit |
| `getCeremoniesByDirection(dir)` | Filter by direction |
| `getCeremoniesByType(type)` | Filter by ceremony type |
| `getCeremoniesTimeline(limit)` | Timeline-ordered listing |

### Redis Key Patterns
Ceremonies stored using Medicine Wheel key patterns via Upstash Redis adapter, enabling direction-based and type-based queries through key prefix scanning.

---

## Advancing Patterns

- **Filter-first exploration**: Direction and type filters let participants navigate ceremonies relationally (by direction) rather than chronologically only
- **URL-seeded filters**: Navigating from Medicine Wheel page can pre-set direction filter via query params
- **Append-only creation**: Ceremonies are created, not edited — honoring the integrity of ceremonial records
- **Type validation**: Strong typing through `medicine-wheel-ontology-core` prevents invalid ceremony states

## All My Relations 🌿
