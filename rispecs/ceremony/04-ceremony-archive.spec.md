# Ceremony Archive — Seven-Generation Preservation

## Desired Outcome
A ceremony archive that preserves ceremonial artifacts with seven-generation commitment — retrieving ceremonies with their full relational context (connections between participants, spirits, land, ancestors) and storing new artifacts with preservation metadata that ensures accessibility to future communities.

## Current Reality
The archive subsystem has two routes: `GET /api/ceremony/archive/retrieve` queries historical ceremonies via `ceremonialSpiral.retrieveCeremonyHistory()` with spiral patterns and phase/participant filters, enriching results with relational connections. `POST /api/ceremony/archive/store` persists ceremony artifacts through spiral memory with seven-generation preservation flags. Both routes require Bearer token authentication.

## Structural Tension Resolution
The archive embodies seven-generation thinking in code — each stored ceremony carries not just data but relational links and preservation commitments. Retrieval returns not just ceremony records but the web of connections they created, making the relational nature of knowledge visible and persistent.

---

## API: `GET /api/ceremony/archive/retrieve`

**File**: `Miadi/app/api/ceremony/archive/retrieve/route.ts`  
**Auth**: Read access (any valid token)

### Behavior
Retrieves ceremony history with full relational context. Each ceremony is enriched with its relational connections — the web of relationships it created or honored.

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `spiralPattern` | `string` | `"*"` | Pattern for spiral key matching (glob-style) |
| `phase` | `CeremonialPhase` | — | Filter by ceremonial phase |
| `participant` | `string` | — | Filter by participant name |

### Response Shape
\`\`\`typescript
{
  ceremonies: Array<{
    spiralKey: string;
    type: string;                          // Ceremony type
    phase: CeremonialPhase;
    participants: string[];                // Participant names
    decisions: any[];                      // Extracted decisions
    relationshipImpacts: string[];         // Impact descriptions
    timestamp: Date;
    relationalConnections: RelationalConnection[];
  }>,
  relationalConnections: Array<{
    from: string;                          // Source (spiral key prefix)
    to: string;                            // Target
    relationship: string;                  // Relationship type
  }>
}
\`\`\`

### Data Enrichment Flow
\`\`\`
1. ceremonialSpiral.retrieveCeremonyHistory(spiralPattern, options)
2. For each ceremony → ceremonialSpiral.getRelationalConnections(spiralKey)
3. Merge connections into ceremony records
4. Deduplicate relational connections across all ceremonies
5. Return ceremonies + global relational connections summary
\`\`\`

### Relational Connection Deduplication
Connections are deduplicated by `(from, to)` pair — ensuring the relational web is expressed once per unique relationship, regardless of how many ceremonies referenced it.

---

## API: `POST /api/ceremony/archive/store`

**File**: `Miadi/app/api/ceremony/archive/store/route.ts`  
**Auth**: Write access (writer tokens only)

### Behavior
Stores ceremony artifacts with seven-generation preservation commitment. Creates a `CeremonyData` record in spiral memory and returns the spiral key with preservation metadata.

### Request Body: `CeremonialArchiveRequest`
\`\`\`typescript
{
  ceremonyId: string;                // Required — unique ceremony identifier
  ceremonyType: string;              // Required — type of ceremony
  preservationPeriod: string;        // Preservation timeframe
  artifacts: {
    ceremonialPhases: CeremonialPhase[];   // Phases traversed
    participants: string[];                 // Participant names
    relationshipImpacts: string[];          // Impacts documented
    // Additional artifact data
  }
}
\`\`\`

### Response: `CeremonialArchiveResponse`
\`\`\`typescript
{
  spiralKey: string;                 // Generated spiral memory key
  archived: true,
  preservation: {
    period: string;                  // From request
    sevenGenerationCommitment: true, // Always true
    accessibleTo: "community",       // Community access
    relationalLinks: string[];       // Connected spiral keys
  }
}
\`\`\`

### Storage Flow
\`\`\`
1. Validate required fields (ceremonyType, ceremonyId, artifacts)
2. Build CeremonyData from request:
   - id: ceremonyId
   - type: ceremonyType
   - phase: last phase from artifacts.ceremonialPhases
   - participants: mapped with role "Participant", perspective "both"
   - relationshipImpacts: from artifacts
3. ceremonialSpiral.storeCeremony(ceremony) → spiralKey
4. getRelationalLinks(spiralKey) → connected keys
5. Return spiralKey + preservation metadata
\`\`\`

---

## Data: `CeremonyData`

Core ceremony record stored in spiral memory:

\`\`\`typescript
interface CeremonyData {
  id: string;
  type: string;                      // 'commit' | 'pr' | 'merge' | 'issue' | ceremony types
  phase: CeremonialPhase;
  participants: Array<{
    name: string;
    role: string;                    // 'Participant', 'Code Contributor', 'Cultural Guide', etc.
    perspective: 'indigenous' | 'western' | 'both';
  }>;
  relationshipImpacts: string[];
  structuralTension?: {
    currentState: string;
    desiredState: string;
    tensionPercentage: number;
    nextSteps: string[];
  };
  spiralKey: string;                 // Generated by ceremonialSpiral
  timestamp: Date;
}
\`\`\`

---

## Spiral Memory: `ceremonialSpiral`

### Key Operations

| Method | Purpose |
|--------|---------|
| `storeCeremony(data)` | Persist → returns generated `spiralKey` |
| `retrieveCeremonyHistory(pattern, options?)` | Query by spiral pattern + filters |
| `getRelationalConnections(spiralKey)` | Map relational web from a ceremony |

### Spiral Key Pattern
Keys follow a hierarchical pattern: `Ceremony.{Type}.{Hash}.{Timestamp}`
- e.g., `Ceremony.Commit.a1b2c3d.1720000000000`

### Relational Connections
Each ceremony generates connections of the form:
\`\`\`typescript
{
  from: string;              // Source spiral key prefix
  to: string;                // Target entity/key
  relationshipType: string;  // Type of relationship
}
\`\`\`

---

## Seven-Generation Preservation

### Desired Outcome
Every archived ceremony carries an explicit commitment to seven-generation accessibility — current decisions honor seven generations back and seven forward.

### Implementation
- `sevenGenerationCommitment: true` — Always set in archive response
- `accessibleTo: "community"` — Community access by default
- `relationalLinks` — Connected ceremonies form a web of accountability
- `preservationPeriod` — Caller specifies desired preservation timeframe

### Creative Orientation
The archive creates rather than preserves — each stored ceremony adds to the relational web, enriching future retrievals with deeper context. The archive grows in meaning over time.

---

## Advancing Patterns

- **Retrieval enriches**: GET returns ceremonies with their relational web, not just flat records
- **Global connection map**: Deduplicated `relationalConnections` array shows the full web of relationships across ceremonies
- **Spiral key as identity**: Each ceremony has a unique spiral key that serves as its relational address in the memory web
- **Write-once integrity**: Archive store creates records; the spiral memory maintains ceremonial integrity over time
- **Seven-generation default**: Preservation commitment is architectural, not optional

## All My Relations 🌿
