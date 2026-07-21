# PDE Meta.json v2 Schema Specification

**Status**: Draft  
**Version**: 2.1 (Hardened Lineage)  
**Location**: `types/pde.ts`  
**Related Audit**: `docs/pde-current-state-audit.md`  

---

## RISE Framework: Reverse Engineering & Intent

### Reverse Engineering: Current State
The Miadi codebase carries 31 PDE artifacts across three schema versions (v1/v2/v4). Lineage relationships are implicit in v2 (optional `parent_pde_id` field, no reverse index), making tree-walking require glob + reverse-lookup. v4 PDEs show the path forward with enforced parent-child bidirectional linkage and session lineage purity.

**Key Finding from Audit**: v4 structure (enforced parent_pde_id, children[] array, rich provenance) is the ideal target, but migration must be safe. v2.1 bridges the gap: it hardens v2 with validation while remaining backward-compatible.

### Intent: What We're Building
A schema that:
1. Validates session lineage (all PDEs in tree share session_id)
2. Enforces parent-child consistency (child's parent_pde_id must exist)
3. Prevents orphaned PDEs (null session_id, broken parent refs)
4. Supports forward migration to v4 (children[] array structure)
5. Handles both standalone roots and orchestrated trees

### Specifications: The Structure

See **Types & Validation** section below for detailed Zod schemas and invariants.

### Exportation: How Others Use It
Tree-reader, consume route, and future fanout/strand-split all import from `types/pde.ts`:
```typescript
import { PDEMetaSchema, validateSessionLineage, normalizeLegacyPDE } from '@/types/pde';
```

---

## Domain Model

### Root PDE
A PDE with no parent. May contain 0+ children.

**Fields**:
- `root_pde_id`: String (UUID). Self-referential for root PDEs.
- `parent_pde_id`: Must not be present (validation error if included).
- `children`: Optional array of child UUIDs (v4 style, recommended).
- `provenance.kind`: 'milestone-root' | 'issue-root' | 'none'
- `session_id`: Required (not null). All children must match.

**Example (v4 Root)**:
```json
{
  "schema_version": 4,
  "root_pde_id": "1d3b9dec-...",
  "engine": "claude",
  "model": "opus",
  "session_id": "c42f6a3b-...",
  "created_at": "2026-05-02T15:30:17.067Z",
  "updated_at": "2026-05-02T18:47:22.042Z",
  "children": [
    { "uuid": "caee75fa-...", "kind": "issue", "created_at": "2026-05-02T18:40:35.915Z" }
  ],
  "provenance": {
    "repository": "jgwill/Miadi",
    "milestoneNumber": 6,
    "kind": "milestone-root"
  }
}
```

### Child PDE
A PDE with a parent. Part of a lineage chain.

**Fields**:
- `root_pde_id`: String (UUID). References the root of the tree.
- `parent_pde_id`: String (UUID). Required. Points to direct parent folder.
- `parent_pde_dir`: String. Optional path hint (e.g., `/src/Miadi/.pde/2605021130--1d3b9dec...`).
- `children`: Must be empty or absent (validation error if present).
- `session_id`: Required. Must match parent's session_id.

**Example (v4 Child)**:
```json
{
  "schema_version": 4,
  "root_pde_id": "1d3b9dec-...",
  "parent_pde_id": "1d3b9dec-...",
  "parent_pde_dir": "/src/Miadi/.pde/2605021130--1d3b9dec-...",
  "engine": "claude",
  "model": "sonnet",
  "session_id": "c42f6a3b-...",
  "created_at": "2026-05-02T18:40:35.919Z",
  "updated_at": "2026-05-02T18:40:35.931Z",
  "provenance": {
    "repository": "jgwill/Miadi",
    "issueNumber": 285,
    "kind": "issue"
  }
}
```

---

## Types & Validation

### ProvenanceSchema
Rich metadata about the artifact's origin. Optional, but recommended for tracking.

```typescript
{
  repository?: string;           // "jgwill/Miadi"
  milestoneNumber?: number;      // GitHub milestone number
  milestoneTitle?: string;       // Human-readable milestone name
  issueNumber?: number;          // GitHub issue number
  issueUrl?: string;             // Full GitHub URL
  kind?: 'milestone-root' | 'issue-root' | 'none';  // PDE type
  parentPdeId?: string;          // UUID of parent (for children)
  childPdeId?: string;           // Identifier of child (for roots)
}
```

### ChildEntrySchema
Represents a single child reference in a root PDE's `children[]` array.

```typescript
{
  uuid: string;                  // UUID of the child PDE folder
  kind: 'issue' | 'sub-issue' | 'orchestration' | 'standalone';
  created_at: string;            // ISO 8601 datetime
}
```

### Root PDE Schema (Full Type)
```typescript
{
  schema_version: 1 | 2 | 3 | 4;
  root_pde_id: string;           // UUID, self-referential
  parent_pde_id?: never;         // Must not be present
  parent_pde_dir?: never;        // Must not be present
  engine: 'claude' | 'codex' | 'copilot';
  model: string;                 // "sonnet", "gpt-5.4", etc.
  session_id: string;            // UUID (not null)
  session_id_source?: 'engine' | 'system';
  created_at: string;            // ISO 8601
  updated_at: string;            // ISO 8601
  child_kind?: 'issue' | 'orchestration' | 'milestone';
  children?: ChildEntry[];       // v4 style, optional but recommended
  provenance?: Provenance;
  add_dirs?: string[];           // Cross-repo context paths
}
```

### Child PDE Schema (Full Type)
```typescript
{
  schema_version: 1 | 2 | 3 | 4;
  root_pde_id: string;           // UUID of tree root
  parent_pde_id: string;         // UUID of direct parent (required)
  parent_pde_dir?: string;       // Optional path hint
  engine: 'claude' | 'codex' | 'copilot';
  model: string;
  session_id: string;            // UUID (not null)
  session_id_source?: 'engine' | 'system';
  created_at: string;
  updated_at: string;
  children?: never;              // Must not be present
  child_kind?: string;
  provenance?: Provenance;
  add_dirs?: string[];
}
```

---

## Lineage Invariants (The Rules)

### 1. Session Lineage Purity
**Rule**: All PDEs in a tree must share the same `session_id`.

**Validation**: `validateSessionLineage(pdes: PDEMeta[]): boolean`
- Fails if any PDE has `session_id === null`
- Fails if PDEs have different `session_id` values
- Reflects the fact that a single session produces a coherent tree

**Why**: Session lineage proves that a child PDE was decomposed within the same reasoning context as its parent. Mixed sessions = different cognitive threads, ambiguous provenance.

### 2. Root Consistency
**Rule**: All PDEs in a tree must reference the same `root_pde_id`.

**Validation**: `validateRootConsistency(pdes: PDEMeta[]): boolean`
- Fails if PDEs reference different roots
- Ensures tree structure is acyclic and non-ambiguous

**Why**: Prevents "orphaned" PDEs that claim different roots (would break tree navigation).

### 3. Parent-Child Linkage
**Rule**: If a child PDE references `parent_pde_id`, the parent must exist and be reachable.

**Validation**: `validateParentChildLinkage(parents: Map<string, RootPDE>, children: Map<string, ChildPDE>): boolean`
- For each child, finds parent by UUID
- If parent has `children[]` array, warns if child is not listed (optional, for sanity checks)
- Fails if parent doesn't exist

**Why**: Guarantees tree-reader can navigate upward from any node without encountering null pointers.

### 4. No Null session_id
**Rule**: `session_id` cannot be null or undefined.

**Validation**: At parse time via Zod's `.refine()` on the field
- Throws error if `session_id === null`
- Enforced for all PDEs (root and child)

**Why**: Session lineage is the foundation of provenance. Without it, we can't trace where a PDE came from or validate coherence.

---

## Migration Path: v1/v2 → v2.1 → v4

### Phase 1: v2.1 Hardening (Current)
**Goal**: Validate all existing PDEs against v2.1 schema. Fail loudly if lineage is broken.

1. Parse each PDE's meta.json
2. Apply `normalizeLegacyPDE()` to coerce v1 → v2
3. Run `PDEMetaSchema.parse()` for strict validation
4. If validation fails: log error, document drift
5. If successful: PDE is v2.1-compliant (ready for tree-reader)

**Outcome**: All 31 PDEs are either validated v2.1 or flagged as migration blockers.

### Phase 2: Tree-Reader Integration
**Goal**: Implement tree-reader that assumes v2.1 compliance.

- `readTree(rootUuid)`: Returns a tree structure
- `validateSessionLineage(tree)`: Confirms all nodes share session
- `walkTree(node)`: Traverses tree breadth-first or depth-first
- Assumes: parents exist, sessions are consistent, no cycles

### Phase 3: v4 Full Migration (Future)
**Goal**: Upgrade compliant v2.1 PDEs to v4 (full lineage enforcement).

- Add `children[]` arrays to root PDEs
- Standardize `provenance` object
- Add `add_dirs` for cross-repo context
- Schema version incremented to 4

---

## Usage Examples

### Parse a Root PDE
```typescript
import { RootPDESchema } from '@/types/pde';

const meta = JSON.parse(fs.readFileSync('meta.json'));
const root: RootPDE = RootPDESchema.parse(meta);
// Throws ZodError if invalid
```

### Validate Session Lineage in a Tree
```typescript
import { validateSessionLineage } from '@/types/pde';

const pdes = [rootMeta, childMeta1, childMeta2];
try {
  validateSessionLineage(pdes);
  console.log('✓ Session lineage is pure');
} catch (e) {
  console.error('✗ Lineage broken:', e.message);
}
```

### Migrate a Potentially Broken v1 PDE
```typescript
import { normalizeLegacyPDE } from '@/types/pde';

try {
  const normalized = normalizeLegacyPDE(rawMeta);
  console.log('✓ Migrated to v2.1');
} catch (e) {
  console.error('✗ Migration failed (likely missing session_id):', e.message);
}
```

### Check if a PDE is Root or Child
```typescript
import { RootPDESchema, ChildPDESchema } from '@/types/pde';

const isRoot = RootPDESchema.safeParse(meta).success;
const isChild = ChildPDESchema.safeParse(meta).success;
```

---

## Error Handling

### Validation Errors (Zod)
- **Invalid UUID**: `"Invalid root_pde_id"`, `"Invalid parent_pde_id"`
- **Null session_id**: `"session_id cannot be null; PDE must have valid session lineage"`
- **Root has parent**: `"Root PDE should not have parent_pde_id"`
- **Child has children**: `"Child PDEs should not have children array"`

### Lineage Errors (Custom Validation)
- **Mixed sessions**: `"PDE tree contains mixed session_ids; all PDEs must share same session"`
- **Missing parent**: `"Child X references non-existent parent Y"`
- **Mixed roots**: `"PDE tree contains mixed root_pde_ids"`

### Migration Errors
- **No session_id**: `"Cannot migrate PDE without session_id"`

---

## Backward Compatibility

### v1 PDEs
v1 has minimal fields. `normalizeLegacyPDE()` coerces to v2:
- If `session_id` exists: ✓ Migration succeeds
- If `session_id` is null: ✗ Migration fails (loud error)

### v2 PDEs
v2 PDEs with `parent_pde_id` are children; without, they're roots. Schema validation ensures consistency.

### v4 PDEs
v4 is fully compliant. No migration needed; used as reference implementation.

---

## Related

- **Audit**: `docs/pde-current-state-audit.md`
- **Tree-Reader Spec**: `rispecs/pde/pde-tree-reader.rispec.md` (Phase 2)
- **Consume Route Spec**: `rispecs/pde/pde-consume-route.rispec.md` (Phase 3)
- **Implementation**: `lib/pde/migrate-schema.ts`, `lib/pde/tree-reader.ts`

---

## Acceptance Criteria

✅ **Zod schema defined** in `types/pde.ts`  
✅ **Invariant validators** implemented (session, root, parent-child)  
✅ **Migration helper** `normalizeLegacyPDE()` works for v1/v2  
✅ **Backward compatibility** tested against real PDEs (Chain 5)  
✅ **This rispec** documents all types and rules  

Next: Implement migration utility and test against the audit's target PDEs.
