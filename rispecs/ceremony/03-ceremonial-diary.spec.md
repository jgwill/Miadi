# Ceremonial Diary — Five-Phase Protocol

## Desired Outcome
A ceremonial diary that captures the full arc of Indigenous research methodology — from intention-setting through embodied walking reflections — creating a living record of ceremonial experience that reveals patterns, generates statistics, and exports as ceremony-honoring documents.

## Current Reality
The `/api/ceremonial-diary` route supports four POST actions (intention, reflection, walking, default entry) and rich GET queries (by participant, phase, entry type, date range, tags). The service layer (`ceremonial-diary-service.ts`) provides statistics, pattern discovery, markdown export, and journey summaries. All operations integrate with the `@/lib/tracer` for observability.

## Structural Tension Resolution
The diary protocol creates a natural ceremonial rhythm: intentions open sacred space, entries document the journey, walking entries honor land-based knowing, reflections close the ceremony, and patterns emerge from the accumulation — each phase building upon the last rather than existing in isolation.

---

## Five Ceremonial Phases

| Phase | Ojibwe Name | English | Diary Action |
|-------|-------------|---------|--------------|
| 1 | Miigwechiwendam | Sacred Space | `intention` — Opens ceremonial space |
| 2 | Nindokendaan | Two-Eyed Research | Default entry — Documents inquiry |
| 3 | Ningwaab | Knowledge Integration | Default entry — Records synthesis |
| 4 | Nindoodam | Creative Expression | Default entry — Captures creation |
| 5 | Migwech | Ceremonial Closing | `reflection` — Closes with gratitude |

**Walking entries** (`walking` action) may occur during any phase — they honor land-based, embodied knowledge-making.

---

## API: `POST /api/ceremonial-diary`

**File**: `Miadi/app/api/ceremonial-diary/route.ts`

### Routing by Action
The `?action=` query parameter routes to specialized handlers:

| Action | Handler | Required Fields |
|--------|---------|-----------------|
| `intention` | `handleCreateIntention` | `intention`, `participant` |
| `reflection` | `handleCreateReflection` | `reflection`, `participant` |
| `walking` | `handleCreateWalkingEntry` | `content`, `participant`, `location` |
| (default) | `handleCreateDiaryEntry` | `content`, `participant`, `phase`, `entryType` |

### Request Bodies

**Default Entry:**
\`\`\`typescript
{
  content: string;           // Required — diary content
  participant: Participant;  // Required — who is writing
  phase: CeremonialPhase;   // Required — which ceremonial phase
  entryType: EntryType;     // Required — type classification
  agent?: string;           // Optional — agent that facilitated
  metadata?: {
    location?: { lat: number; lon: number; name?: string };
    activity?: string;
    weather?: string;
    emotionalTone?: string;
    tags?: string[];
    [key: string]: any;     // Extensible metadata
  }
}
\`\`\`

**Intention Entry:**
\`\`\`typescript
{
  intention: string;         // Required — ceremonial intention
  participant: Participant;  // Required
  agent?: string;
  metadata?: any;
}
\`\`\`

**Reflection Entry:**
\`\`\`typescript
{
  reflection: string;        // Required — closing reflection
  participant: Participant;  // Required
  agent?: string;
  metadata?: any;
}
\`\`\`

**Walking Entry:**
\`\`\`typescript
{
  content: string;           // Required — walking observation
  participant: Participant;  // Required
  location: {                // Required — GPS + optional name
    lat: number;
    lon: number;
    name?: string;
  };
  agent?: string;
  metadata?: any;
}
\`\`\`

### Response Shapes

**Default/Intention/Reflection:**
\`\`\`typescript
{
  success: true,
  entry: DiaryEntry,
  message?: string  // e.g., "Intention set - ceremonial space opened"
}
\`\`\`

**Walking:**
\`\`\`typescript
{
  success: true,
  entry: DiaryEntry,
  message: "Walking reflection captured"
}
\`\`\`

---

## API: `GET /api/ceremonial-diary`

### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `participant` | `string` | Filter by participant |
| `phase` | `CeremonialPhase` | Filter by ceremonial phase |
| `entryType` | `EntryType` | Filter by entry type |
| `startDate` | `string` | Start of date range |
| `endDate` | `string` | End of date range |
| `tags` | `string` | Comma-separated tag filter |
| `limit` | `number` | Max results |
| `stats` | `"true"` | Return statistics (requires `participant`) |
| `patterns` | `"true"` | Return discovered patterns (requires `participant`) |
| `last` | `"true"` | Return most recent entry (requires `participant`) |
| `export` | `"markdown"` or `"summary"` | Export entries as document |

### Response by Mode

**Query (default):**
\`\`\`typescript
{
  success: true,
  entries: DiaryEntry[],
  count: number
}
\`\`\`

**Statistics (`?stats=true&participant=X`):**
\`\`\`typescript
{
  success: true,
  stats: {
    totalEntries: number,
    // Phase distribution, entry type counts, activity metrics
  }
}
\`\`\`

**Patterns (`?patterns=true&participant=X`):**
\`\`\`typescript
{
  success: true,
  patterns: {
    // Recurring themes, emotional trajectories, phase preferences
  }
}
\`\`\`

**Last entry (`?last=true&participant=X`):**
\`\`\`typescript
{
  success: true,
  entry: DiaryEntry
}
\`\`\`

**Export (`?export=markdown`):**
Returns `text/markdown` content with `Content-Disposition: attachment` header.

**Export (`?export=summary`):**
Returns journey summary as `text/markdown`.

---

## Service Layer: `ceremonial-diary-service`

**File**: `Miadi/lib/ceremonial-diary-service.ts`

### Exported Functions

| Function | Purpose |
|----------|---------|
| `createDiaryEntry(content, participant, phase, entryType, metadata, agent)` | Generic entry creation |
| `createIntentionEntry(intention, participant, agent?, metadata?)` | Sacred space opening |
| `createReflectionEntry(reflection, participant, agent?, metadata?)` | Ceremonial closing |
| `createWalkingEntry(content, participant, location, agent?, metadata?)` | Land-based entry |
| `queryDiaryEntries(filters)` | Multi-filter query |
| `getLastDiaryEntry(participant)` | Most recent entry |
| `getDiaryStatistics(participant)` | Aggregated statistics |
| `findDiaryPatterns(participant)` | Pattern discovery |
| `exportToMarkdown(entries, includeMetadata?)` | Markdown export |
| `createJourneySummary(entries)` | Journey narrative |

### Exported Types

| Type | Description |
|------|-------------|
| `DiaryEntry` | Complete diary entry record |
| `CeremonialPhase` | Phase enum (five phases) |
| `EntryType` | Entry classification type |
| `Participant` | Participant identifier |

---

## Data: `DiaryEntry`

\`\`\`typescript
interface DiaryEntry {
  id: string;
  content: string;
  participant: Participant;
  phase: CeremonialPhase;
  entryType: EntryType;
  agent?: string;
  metadata?: {
    location?: { lat: number; lon: number; name?: string };
    activity?: string;
    weather?: string;
    emotionalTone?: string;
    tags?: string[];
    [key: string]: any;
  };
  timestamp: string;  // ISO 8601
}
\`\`\`

---

## Observability

All operations traced via `@/lib/tracer`:

| Trace Key | Event |
|-----------|-------|
| `api.diary.post.req` | POST request received |
| `api.diary.create` | Generic entry creation |
| `api.diary.intention` | Intention entry creation |
| `api.diary.reflection` | Reflection entry creation |
| `api.diary.walking` | Walking entry creation |
| `api.diary.query.success` | Query completed |
| `api.diary.stats` | Statistics retrieved |
| `api.diary.patterns` | Patterns discovered |
| `api.diary.export` | Export generated |

---

## Advancing Patterns

- **Phase-aware entry types**: Intentions and reflections are first-class actions, not generic entries — honoring the ceremonial arc
- **Walking as knowledge**: Location-aware entries recognize that knowledge emerges from land-based movement
- **Pattern discovery**: Accumulated entries reveal recurring themes — the diary teaches back
- **Export as ceremony**: Markdown export creates a ceremony-honoring document, not a data dump
- **Extensible metadata**: Open `[key: string]: any` allows ceremony-specific context without schema changes

## All My Relations 🌿
