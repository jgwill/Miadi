# PDE Filesystem Hierarchy Specification

**Status**: Draft (Major Refactoring)  
**Version**: 1.0  
**Scope**: Miadi + jgwill/mia-code  
**Related Issues**: jgwill/Miadi#285 (Phase 1), jgwill/mia-code (decompose CLI)  

---

## RISE Framework: Reverse Engineering & Intent

### Reverse Engineering: Current State
Miadi currently stores PDEs in a flat structure: `.pde/<timestamp>--<uuid>/meta.json` alongside `.pde/<timestamp>--<other-uuid>/meta.json`. Parent-child relationships are implicit in `meta.json` fields (`parent_pde_id`), requiring reverse-lookup to walk the tree. This creates:
- Brittle identity (pde_id lives in meta.json, vulnerable to migration corruption)
- Ambiguous ownership (which folder is "mine"? which contains my children?)
- Complex tree-reader logic (glob + filter + validate lineage)
- No filesystem coherence (structure ≠ semantics)

### Intent: What We're Building
A filesystem hierarchy where the folder structure IS the PDE tree structure. Parent folders nest their children. This makes:
- Identity immutable (folder path encodes pde_id)
- Ownership explicit (children live under parents)
- Tree-reader trivial (walk directories)
- Archive-atomic (move parent folder, children follow)

### Specifications: The Hierarchy

See **Structure** section below.

### Exportation: How Others Use It
miaco CLI (jgwill/mia-code) generates nested PDEs. Tree-reader navigates them. Future fanout/strand-split plug into same hierarchy without refactor.

---

## Canonical Structure

### Root PDEs (Milestone PDEs)

Located at `.pde/<timestamp>--<root-uuid>/`.

```
.pde/
├── 2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda/   (Root: Milestone 6)
│   ├── meta.json
│   ├── pde-1d3b9dec-0c8d-43dc-b477-f0a082b51bda.md
│   ├── pde-1d3b9dec-0c8d-43dc-b477-f0a082b51bda.json
│   └── steers/                                           (Steering notes)
├── 2604230524--e2a4a449-19c6-4aa2-9475-d4a21ec56565/   (Root: Milestone X)
│   ├── meta.json
│   └── steers/
└── ...
```

**Root PDE Properties**:
- `schema_version`: 4 (hardened)
- `root_pde_id`: Self-referential (same as UUID in folder name)
- `parent_pde_id`: null or absent
- `children`: Array of child UUIDs (mirrors nested folders below)
- `provenance.kind`: 'milestone-root'

### Child PDEs (Issue/Sub-Issue PDEs)

Located nested under their parent root: `.pde/<root-timestamp>--<root-uuid>/<child-timestamp>--<child-uuid>/`.

```
.pde/
└── 2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda/   (Root Milestone)
    ├── meta.json                                         (Root meta)
    ├── pde-1d3b9dec-0c8d-43dc-b477-f0a082b51bda.md
    ├── steers/
    │
    └── 2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f/  (Child Issue #285)
        ├── meta.json
        ├── pde-caee75fa-bc79-4d6b-8cab-5accbbd15c5f.md
        ├── pde-caee75fa-bc79-4d6b-8cab-5accbbd15c5f.json
        └── steers/
```

**Child PDE Properties**:
- `schema_version`: 4
- `root_pde_id`: Points to root UUID (same as parent folder's UUID)
- `parent_pde_id`: Points to immediate parent UUID (extracted from parent folder name)
- `parent_pde_dir`: Computed from nesting (e.g., `../` relative path)
- `children`: Array of child UUIDs (if any grandchildren exist)
- `provenance.kind`: 'issue' | 'sub-issue'

### Grandchildren and Deeper Nesting

The hierarchy continues arbitrarily deep:

```
.pde/2605021130--1d3b9dec.../
└── 2605021440--caee75fa.../  (Child: Issue #285)
    └── 2605021550--xyz123.../   (Grandchild: Sub-issue of #285)
        ├── meta.json
        ├── ...artifacts...
        └── steers/
```

Each PDE nests its own children. Filesystem structure mirrors semantic tree.

---

## Identity & Path Parsing

### pde_id Derivation

The `pde_id` is **extracted from the folder name**, not stored in meta.json.

**Format**: `<timestamp>--<uuid>`

**Example**: 
```
Folder: 2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f
Extract: caee75fa-bc79-4d6b-8cab-5accbbd15c5f (the UUID portion)
Or Keep: 2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f (full folder name as canonical id)
```

**Decision**: Use full folder name as canonical `pde_id`. It's immutable, globally unique, and encodes creation timestamp.

### Path as Lineage

Extract lineage from the path itself:

```python
# Given path: .pde/root-folder/child-folder/grandchild-folder/meta.json

def extract_lineage(path: str):
    parts = path.split('/')
    # Filter PDE folders (contain meta.json)
    pde_folders = [p for p in parts if '--' in p]
    
    root_id = pde_folders[0]         # First is always root
    parent_id = pde_folders[-2] if len(pde_folders) > 1 else None
    self_id = pde_folders[-1]        # Last (current folder)
    
    return {
        'root_pde_id': extract_uuid(root_id),
        'parent_pde_id': extract_uuid(parent_id) if parent_id else None,
        'pde_id': self_id,  # Full folder name
    }
```

This makes identity recovery filesystem-based, immutable, and requires no meta.json field.

---

## Meta.json Changes

### Simplified Schema

With filesystem hierarchy canonical, meta.json fields simplify:

```json
{
  "schema_version": 4,
  "root_pde_id": "1d3b9dec-...",         // Extracted from path
  "parent_pde_id": "1d3b9dec-...",       // Extracted from path
  "pde_id": "2605021440--caee75fa...",   // Optional; can be computed from folder name
  "engine": "claude",
  "model": "sonnet",
  "session_id": "c42f6a3b-...",          // Still required; still validates lineage
  "created_at": "2026-05-02T18:40:35Z",
  "updated_at": "2026-05-02T18:40:35Z",
  "provenance": {
    "repository": "jgwill/Miadi",
    "milestoneNumber": 6,
    "issueNumber": 285,
    "kind": "issue"
  },
  "add_dirs": ["/workspace/wikis/Miadi"],
  "children": ["2605021550--xyz123..."]  // Nested folder UUIDs (optional)
}
```

**Removed**:
- `parent_pde_dir` (derivable from filesystem)
- `child_kind` (optional, move to provenance)

**Kept**:
- `session_id` (validates coherence across tree, independent of filesystem structure)
- `provenance` (rich metadata, independent of tree structure)

### Backward Compatibility

Legacy v1/v2 PDEs in flat `.pde/` structure are **left as-is** (historical archive). New PDEs follow nested structure exclusively.

---

## miaco CLI Changes (jgwill/mia-code)

### Current Behavior (Flat)

```bash
miaco decompose run \
  --root-prompt "Milestone intent..." \
  --output-dir .pde

# Creates: .pde/2605021130--1d3b9dec.../meta.json
```

When decomposing an issue under a milestone:
```bash
miaco decompose run \
  --parent 1d3b9dec-0c8d-43dc-b477-f0a082b51bda \
  --prompt "Issue #285 intent..." \
  --output-dir .pde

# Currently creates: .pde/2605021440--caee75fa.../meta.json
# Should create: .pde/2605021130--1d3b9dec.../2605021440--caee75fa.../meta.json
```

### Required Changes

1. **Locate parent folder** by UUID
   ```
   parent_uuid = "1d3b9dec-..."
   parent_folder = glob(".pde/**/*1d3b9dec*/", recursive=True)[0]
   # Result: .pde/2605021130--1d3b9dec.../
   ```

2. **Create child folder nested under parent**
   ```
   child_timestamp = 2605021440
   child_uuid = "caee75fa-..."
   child_folder = f"{parent_folder}/{child_timestamp}--{child_uuid}/"
   # Result: .pde/2605021130--1d3b9dec.../2605021440--caee75fa.../
   ```

3. **Write meta.json with updated root_pde_id**
   ```json
   {
     "root_pde_id": "1d3b9dec-...",  // Inherited from parent
     "parent_pde_id": "1d3b9dec-...", // Parent's UUID
     "session_id": "c42f6a3b-...",    // Same as parent's session
     ...
   }
   ```

4. **Update parent's meta.json** to list new child in `children[]` array
   ```json
   {
     ...
     "children": [
       { "uuid": "caee75fa-...", "kind": "issue", "created_at": "..." }
     ]
   }
   ```

### CLI Signature Update

```bash
# Option 1: Explicit parent UUID (current)
miaco decompose run \
  --parent 1d3b9dec-0c8d-43dc-b477-f0a082b51bda \
  --prompt "Issue intent..." \
  --output-dir .pde

# Option 2: Explicit parent path (new, more explicit)
miaco decompose run \
  --parent-path .pde/2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda/ \
  --prompt "Issue intent..." \
  --output-dir .pde
```

---

## Tree-Reader Implications

### Before (Flat Filesystem)

```typescript
async function readTree(rootUuid: string): Promise<PDETree> {
  // 1. Load root meta.json from .pde/*rootUuid*/
  // 2. Parse root_pde_id, check it matches
  // 3. Glob all .pde/*/meta.json
  // 4. Filter by root_pde_id == rootUuid
  // 5. Build parent-child links via parent_pde_id pointers
  // 6. Validate lineage (complex logic)
}
```

### After (Nested Filesystem)

```typescript
async function readTree(rootPath: string): Promise<PDETree> {
  // 1. Read root meta.json from rootPath
  // 2. Recursively walk subdirectories
  // 3. For each subdirectory containing meta.json, treat as child
  // 4. Build tree from filesystem nesting (trivial)
  // 5. Validate session lineage (same logic, but simpler input)
}
```

**Benefits**:
- No globbing needed
- No parent-child pointer traversal
- Filesystem structure IS the tree
- Trivial to extract lineage from path

---

## Migration Strategy: No Migration

**Current State**: 31 PDEs in flat structure. Leave them as-is (read-only archive).

**New PDEs**: Follow nested structure exclusively. miaco CLI updated to create nested PDEs.

**Transition**:
- Old flat PDEs are read by tree-reader via compatibility layer (glob + parse)
- New nested PDEs are read by filesystem walk (native)
- Both formats coexist until legacy PDEs are archived/purged

**Benefit**: No risky migration, no data loss, clean forward path.

---

## Acceptance Criteria

✅ **Rispec written** documenting nested structure  
✅ **Path-as-identity** scheme defined (no pde_id field in meta.json)  
✅ **miaco CLI changes** documented for jgwill/mia-code  
✅ **Meta.json schema** simplified (no parent_pde_dir, pde_id derivable)  
✅ **Tree-reader** re-scoped to walk nested filesystem  
✅ **Backward compat** plan: coexist flat (legacy) + nested (new)  

---

## Related

- **Phase 1, Step 2**: PDE Meta Schema (will be updated to reflect this)
- **Phase 2**: Tree-Reader Library (will walk nested filesystem)
- **jgwill/mia-code Issue**: miaco CLI updates (separate repo)
- **#285**: PDE Management Optimization (parent issue)

---

## Next Steps

1. Update `types/pde.ts` to reflect simplified schema (remove parent_pde_dir, make pde_id optional)
2. Document required changes to jgwill/mia-code (create coordination issue)
3. Rewrite tree-reader spec to assume nested filesystem
4. Update Phase 1 acceptance to match new structure
5. Proceed to Phase 2 (tree-reader implementation uses nested hierarchy)
