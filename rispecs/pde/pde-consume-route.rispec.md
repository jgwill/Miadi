# PDE Consume Route Specification

**Status**: Draft (Phase 3, Step 1-2)  
**Version**: 1.0  
**Location**: `app/api/pde/consume/route.ts`  
**Related**:
- `lib/pde/tree-reader.ts`
- `lib/pde/ceremony-composer.ts`
- `lib/pde/redis-schema.ts`

---

## RISE Framework: Reverse Engineering & Intent

### Reverse Engineering: Current State
PDE trees exist in nested filesystem. Tree-reader navigates them. Artifacts are scattered across folders. No unified view of a completed milestone's work. No persistent record of what was decomposed and composed.

### Intent: What We're Building
An endpoint that consumes a PDE tree end-to-end: validates lineage, harvests artifacts, composes three ceremony perspectives (Engineer/Ceremony/Story), and persists the result to Redis. Single source of truth for what happened in a decomposition session.

### Specifications: The Endpoint

See **API Reference** section below.

### Exportation: How Others Use It
Workbench UI calls consume route to render perspectives. Milestone closure hook calls consume route to archive ceremony. Future fanout/strand-split use same route to consume their results.

---

## API Reference

### POST /api/pde/consume

Consume a PDE tree: read, validate, compose, persist.

**Request**:
```json
{
  "pde_id": "caee75fa-bc79-4d6b-8cab-5accbbd15c5f",
  "folder_path": ".pde/2605021130--1d3b9dec.../2605021440--caee75fa.../",
  "base_dir": ".pde"
}
```

**Required**: One of `pde_id` or `folder_path`  
**Optional**: `base_dir` (defaults to `.pde`)

**Response (Success)**:
```json
{
  "success": true,
  "root_pde_id": "1d3b9dec-0c8d-43dc-b477-f0a082b51bda",
  "session_id": "c42f6a3b-eb9d-4cad-8519-7d39eaf60a25",
  "perspectives": {
    "engineer": "## Engineer View\n\n**PDE Tree Root**: `1d3b9dec...`\n...",
    "ceremony": "## Ceremony View: Relational Accountability\n\n**Root Session**: `c42f6a3b...`\n...",
    "story": "## Story View: Narrative Transformation\n\n**Setting**: A single session...\n..."
  },
  "artifacts_count": 42,
  "redis_key": "pde:consumed:c42f6a3b-eb9d-4cad-8519-7d39eaf60a25",
  "mino_gist_url": "https://gist.github.com/..." or null
}
```

**Response (Error)**:
```json
{
  "success": false,
  "error": "Invalid PDE tree: Session lineage broken..."
}
```

**Status Codes**:
- 200: Success
- 400: Missing required parameter
- 422: PDE tree validation failed
- 500: Internal error (tree-reader, Redis, ceremony composition)

---

### GET /api/pde/consume

Retrieve a previously consumed PDE tree from Redis.

**Query Parameters**:
- `session_id` (required): UUID of session to retrieve

**Response (Success)**:
```json
{
  "success": true,
  "root_pde_id": "1d3b9dec-...",
  "session_id": "c42f6a3b-...",
  "tree_structure": { ... serialized PDETreeNode ... },
  "perspectives": { ... three views ... },
  "artifacts_summary": {
    "total_count": 42,
    "by_pde": {
      "2605021130--1d3b9dec...": 25,
      "2605021440--caee75fa...": 17
    }
  },
  "consumed_at": "2026-05-02T20:30:00Z",
  "mino_gist_url": "https://gist.github.com/..." or null
}
```

**Response (Not Found)**:
```json
{
  "success": false,
  "error": "No consumed tree found for session c42f6a3b-..."
}
```

---

## Implementation Details

### POST Workflow

#### 1. Parse Request
```
Input: pde_id or folder_path + base_dir
Validate: At least one of pde_id or folder_path
Error (400): Missing both
```

#### 2. Read Tree
```
Call: readTreeAuto(pde_id or folder_path, base_dir)
Returns: PDETreeNode (root)
Error (500): Tree not found or invalid
```

#### 3. Validate Lineage
```
Call: validateTree(tree)
Checks:
  - Session lineage pure (all nodes share session_id)
  - Root consistent (all nodes reference same root_pde_id)
  - Parent-child linked (children have parents in tree)
Error (422): Validation fails
```

#### 4. Harvest Artifacts
```
Walk: tree via walkTree()
For each node: Call harvestArtifacts(node.folder_path)
Collect: { pde_id: [artifacts...], ... }
Include: All markdown, JSON, and other files
Exclude: meta.json (already parsed)
```

#### 5. Compose Perspectives
```
Call: composeCeremonyPerspectives(tree, allArtifacts)
Returns: {
  engineer: "## Engineer View...",
  ceremony: "## Ceremony View...",
  story: "## Story View..."
}
Each perspective renders same tree through domain lens
```

#### 6. Persist to Redis
```
Key: pde:consumed:<session_id>
Value: JSON of ConsumedTreeRecord
TTL: 30 days (2,592,000 seconds)
Gist: Optional mino gist export (non-blocking if fails)
```

#### 7. Return Perspectives
```
Response (200):
  - root_pde_id
  - session_id
  - perspectives (three markdown strings)
  - artifacts_count
  - redis_key
  - mino_gist_url (or null if export failed)
```

---

## Ceremony Perspectives

### Engineer View

**Lens**: Technical precision, structure, artifacts

**Contents**:
- Root PDE ID and session
- Artifact inventory (count, types)
- Tree structure (ASCII representation)
- Metadata (created, engine, model)

**Purpose**: For developers/architects understanding what was built

**Example**:
```
## Engineer View: Technical Structure

**PDE Tree Root**: `1d3b9dec...`
**Session**: `c42f6a3b...`
**Depth**: 1

### Artifacts Inventory
- Total files: 42
- Markdown: 25
- JSON: 17
- Other: 0

### Tree Structure
📦 2605021130--1d3b9dec...
   📄 2605021440--caee75fa...
```

### Ceremony View

**Lens**: Relational accountability, phases, kinship

**Contents**:
- Participants (tree reader, decomposer, composer, archivist)
- Lineage narrative (root + children as kinship)
- Ceremony phases (invocation, unfold, gather, compose, archive)
- Accountability (who, when, why, what)

**Purpose**: For keepers/elders honoring the relational process

**Example**:
```
## Ceremony View: Relational Accountability

**Root Session**: `c42f6a3b...`
**Participants**: Tree reader, decomposer, composer, archivist
**Gathering**: 1 child ceremony

### Lineage & Kinship
This ceremony gathers 2 PDE nodes in shared session.
Root holds the original intent; children unfold variations.
All share session `c42f6a3b...` for coherence.

### Ceremony Phases
1. **Invocation**: Root PDE defines the original inquiry
2. **Unfold**: 1 child PDE explores sub-intention
3. **Gather**: Tree-reader collects all artifacts
4. **Compose**: Three perspectives emerge
5. **Archive**: Consumed tree persists to ledger
```

### Story View

**Lens**: Narrative arc, transformation, witness

**Contents**:
- Setting (session, root, children)
- Acts (The Inquiry, The Unfolding, The Gathering)
- Transformation (from question to complete record)
- Witness (all artifacts as evidence)

**Purpose**: For storytellers/scribes weaving narrative meaning

**Example**:
```
## Story View: Narrative Transformation

**Setting**: A single session (`c42f6a3b...`)
**Cast**: One root inquiry and 1 variation

### The Narrative Arc

**Act I — The Inquiry**
A question is asked (Root PDE). The root inquiry carries the original spark.
The decomposer's engine (claude / sonnet) awakens to this possibility.

**Act II — The Unfolding**
The question branches into 1 path exploring a different facet.

**Act III — The Gathering**
All artifacts flow together. 42 artifacts bear witness to inquiry's depth.
Three perspectives emerge—Engineer, Ceremony, and Story.

### Transformation
What began as a question becomes a complete record.
```

---

## Error Handling

### Input Validation Errors (400)

**Missing both pde_id and folder_path**:
```json
{
  "success": false,
  "error": "Missing pde_id or folder_path"
}
```

### Tree Validation Errors (422)

**Session lineage broken**:
```json
{
  "success": false,
  "error": "Invalid PDE tree: Tree contains 2 different session_ids. Expected 1."
}
```

**Root inconsistency**:
```json
{
  "success": false,
  "error": "Invalid PDE tree: Tree contains 2 different root_pde_ids. Expected 1."
}
```

### Internal Errors (500)

**Tree not found**:
```json
{
  "success": false,
  "error": "Could not read PDE tree: nonexistent-uuid"
}
```

**Redis persistence failed**:
```json
{
  "success": false,
  "error": "Failed to persist consumed tree to Redis: Connection refused"
}
```

**Non-blocking**: Mino gist export failures do NOT cause endpoint to fail. Gist is persisted as `null`, ceremony record still returned.

---

## Redis Schema

### Key Format
```
pde:consumed:<session_id>
Example: pde:consumed:c42f6a3b-eb9d-4cad-8519-7d39eaf60a25
```

### Value Structure
```json
{
  "root_pde_id": "1d3b9dec-0c8d-43dc-b477-f0a082b51bda",
  "session_id": "c42f6a3b-eb9d-4cad-8519-7d39eaf60a25",
  "tree_structure": {
    "pde_id": "2605021130--1d3b9dec-...",
    "root_pde_id": "1d3b9dec-...",
    "parent_pde_id": null,
    "session_id": "c42f6a3b-...",
    "kind": "root",
    "depth": 0,
    "folder_path": ".pde/2605021130--1d3b9dec.../",
    "meta": { ... PDEMeta ... },
    "children": [ { ... nested PDETreeNode ... } ],
    "artifacts": [ { name, path, kind, size_bytes } ]
  },
  "perspectives": {
    "engineer": "## Engineer View\n...",
    "ceremony": "## Ceremony View\n...",
    "story": "## Story View\n..."
  },
  "artifacts_summary": {
    "total_count": 42,
    "by_pde": {
      "2605021130--1d3b9dec-...": 25,
      "2605021440--caee75fa-...": 17
    }
  },
  "consumed_at": "2026-05-02T20:30:00.000Z",
  "mino_gist_url": "https://gist.github.com/user/abc123def456" or null
}
```

### TTL
30 days (2,592,000 seconds)

---

## Integration: Milestone Closure Hook

### Workflow

When GitHub issue is closed (milestone-related):

```
1. GitHub webhook → POST /api/workflow/webhook
2. Webhook handler detects action="closed" on issue
3. Extract issue number and milestone number
4. Look up root PDE by milestone number
5. POST to /api/pde/consume with root PDE path
6. GET from Redis to retrieve perspectives
7. Generate milestone ceremony report
8. Optionally: trigger mino gist export, post to GitHub
```

### Hook Implementation (Stub)

Located in `.github-hooks/issues`:

```bash
#!/bin/bash
# Read webhook payload
PAYLOAD=$(cat)
ACTION=$(echo "$PAYLOAD" | jq -r '.action')
ISSUE_NUM=$(echo "$PAYLOAD" | jq -r '.issue.number')
MILESTONE=$(echo "$PAYLOAD" | jq -r '.issue.milestone.number')

if [ "$ACTION" = "closed" ]; then
  # Find root PDE for this milestone
  ROOT_PDE=$(find .pde -name "*$MILESTONE*" -type d | head -1)
  
  if [ -n "$ROOT_PDE" ]; then
    # Consume the tree
    curl -X POST http://localhost:3335/api/pde/consume \
      -H "Content-Type: application/json" \
      -d "{\"folder_path\": \"$ROOT_PDE\"}"
  fi
fi
```

---

## Testing

### Test Cases

#### 1. Consume valid nested PDE
```
Input: Chain 5 root PDE
Expected: 200 response with three perspectives, artifacts_count > 0
```

#### 2. Invalid session lineage
```
Input: Manually broken tree (different session_ids)
Expected: 422 error with lineage validation message
```

#### 3. Missing PDE
```
Input: nonexistent-uuid
Expected: 500 error "Could not read PDE tree"
```

#### 4. GET consumed tree
```
Input: session_id from previous POST
Expected: 200 response with full record from Redis
```

#### 5. Missing session_id
```
Input: GET without session_id parameter
Expected: 400 error "Missing session_id parameter"
```

---

## Performance Considerations

### Time Complexity

- `readTreeAuto()`: O(n) where n = PDE folders to glob
- `validateTree()`: O(n) linear scan of all nodes
- `harvestArtifacts()`: O(m) per node, m = files in folder
- `composeCeremonyPerspectives()`: O(n) tree walk + O(a) artifacts, a = total artifacts
- **Total**: O(n + a) where n = PDE nodes, a = artifacts

### Space Complexity

- Tree representation: O(n)
- Perspectives (markdown): O(n + a) — potentially large
- Redis storage: O(n + a) — persisted 30 days

### Optimization Notes

- Perspectives are markdown (text), not binary — efficient for Redis
- No image artifacts currently (only .md and .json)
- Future: Could compress large trees before Redis storage
- Gist export is non-blocking — doesn't delay response

---

## Integration Points

### Phase 3, Step 3-4: Testing + Hooks
- Implement milestone closure hook (.github-hooks/issues)
- Auto-trigger consume on GitHub issue close
- Export ceremony record to ledger

### #286: Workbench UI
- Workbench loads PDE via tree-reader
- POST to /api/pde/consume to render perspectives
- Display Engineer/Ceremony/Story tabs

### Future: Fanout/Strand-Split
- Same consume route for sub-decompositions
- Re-use three-perspective composition

---

## Acceptance Criteria

✅ **Consume Route Implemented**
- POST endpoint reads tree, validates, composes, persists
- GET endpoint retrieves from Redis
- Both handle errors gracefully

✅ **Ceremony Composer Implemented**
- Engineer view: Technical structure + artifacts
- Ceremony view: Relational accountability + phases
- Story view: Narrative arc + transformation

✅ **Redis Schema Implemented**
- Key format: pde:consumed:<session_id>
- TTL: 30 days
- Mino gist export (stub, non-blocking)

⏳ **Next: Phase 3, Step 3-4**
- Write tests
- Implement milestone closure hook
- UI integration (workbench)
- E2E testing with playwright

---

## Related

- **Phase 3, Step 1-2**: Consume route + ceremony + Redis (✅ Done)
- **Phase 3, Step 3**: Tests (pending)
- **Phase 3, Step 4**: Milestone closure hook (pending)
- **#286**: Workbench UI integration (pending)

