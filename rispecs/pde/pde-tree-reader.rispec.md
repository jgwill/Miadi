# PDE Tree-Reader Specification

**Status**: Draft (Phase 2, Step 1-2)  
**Version**: 1.0  
**Location**: `lib/pde/tree-reader.ts`  
**Related**: 
- `rispecs/pde/pde-filesystem-hierarchy.rispec.md`
- `rispecs/pde/pde-meta-schema.rispec.md`

---

## RISE Framework: Reverse Engineering & Intent

### Reverse Engineering: Current State
Legacy PDE storage in Miadi required glob + reverse-lookup via `parent_pde_id` pointers to build trees. Complex, brittle, required metadata validation. New nested filesystem structure makes the tree structure implicit in folder nesting.

### Intent: What We're Building
A library that reads PDE trees from nested filesystem structure, validates lineage, and exposes tree-walking APIs. Trivial to read, impossible to corrupt (pde_id from path).

### Specifications: The Functions

See **API Reference** section below.

### Exportation: How Others Use It
Consume route (Phase 3), UI (workbench), and future fanout/strand-split use tree-reader to navigate and harvest PDEs.

---

## API Reference

### Core Functions

#### `readTree(rootPath: string, depth?: number): Promise<PDETreeNode>`

Recursively read a PDE tree from nested filesystem structure.

**Input**:
- `rootPath`: Absolute or relative path to PDE root folder (e.g., `.pde/2605021130--1d3b9dec.../`)
- `depth`: (optional) Current depth in tree (defaults to 0)

**Returns**: `PDETreeNode` representing the root of the tree, with nested children

**Behavior**:
1. Read `rootPath/meta.json`, parse and validate via Zod
2. Extract `pde_id` from folder name
3. Recursively scan subdirectories for nested PDE folders (those containing `meta.json`)
4. Build tree structure bottom-up

**Example**:
```typescript
const tree = await readTree('.pde/2605021130--1d3b9dec.../');
console.log(tree.pde_id);          // "2605021130--1d3b9dec..."
console.log(tree.children.length); // N nested children
```

**Errors**:
- Throws if `meta.json` missing or invalid
- Warns (does not throw) if subdirectory contains invalid child PDEs

---

#### `readTreeAuto(folderPathOrUuid: string, baseDir?: string): Promise<PDETreeNode>`

Read tree by path or UUID prefix, with automatic detection and fallback.

**Input**:
- `folderPathOrUuid`: Absolute path (e.g., `.pde/2605021130.../`) OR UUID prefix (e.g., `1d3b9dec`)
- `baseDir`: (optional) Base directory for glob search (defaults to `.pde`)

**Returns**: `PDETreeNode`

**Behavior**:
1. If input looks like path (contains `/` or `.`), try `readTree()` directly
2. If input looks like UUID, glob `baseDir/**/*<uuid>*` to find matching folder
3. If nested structure not found, fall back to `readTreeLegacy()` for flat PDEs
4. Throw if no match found

**Example**:
```typescript
// Read by path
const tree1 = await readTreeAuto('.pde/2605021130--1d3b9dec.../');

// Read by UUID (auto-glob)
const tree2 = await readTreeAuto('1d3b9dec', '.pde');

// Read by UUID prefix (shorter)
const tree3 = await readTreeAuto('1d3b9dec'); // Uses .pde as baseDir
```

---

#### `walkTree(node: PDETreeNode, visitor: (node: PDETreeNode) => Promise<void>): Promise<void>`

Traverse tree in breadth-first order, calling visitor for each node.

**Input**:
- `node`: Root node to start traversal
- `visitor`: Async function called for each node

**Returns**: Promise (resolves when all nodes visited)

**Behavior**:
- Uses queue for breadth-first order (root → children → grandchildren → ...)
- Calls visitor once per node
- Continues even if visitor throws (does not rethrow)

**Example**:
```typescript
const nodes = [];
await walkTree(tree, async node => {
  nodes.push(node.pde_id);
  console.log(`Visiting ${node.pde_id} at depth ${node.depth}`);
});
console.log(`Found ${nodes.length} nodes`);
```

---

#### `harvestArtifacts(folderPath: string): Promise<PDEArtifact[]>`

Collect all artifacts (markdown, JSON, etc.) from a PDE folder.

**Input**:
- `folderPath`: Path to PDE folder

**Returns**: Array of `PDEArtifact` objects

**Artifact Fields**:
- `name`: Filename
- `path`: Full path to artifact
- `kind`: 'markdown' | 'json' | 'other' (determined by extension)
- `size_bytes`: File size

**Behavior**:
- Scans folder (non-recursive)
- Skips directories and `meta.json` (already parsed)
- Classifies by file extension (`.md` → markdown, `.json` → json)
- Continues if stat fails (logs warning)

**Example**:
```typescript
const artifacts = await harvestArtifacts('.pde/2605021130--1d3b9dec.../');
const markdownFiles = artifacts.filter(a => a.kind === 'markdown');
console.log(`Found ${markdownFiles.length} markdown artifacts`);
```

---

#### `validateTree(tree: PDETreeNode): TreeValidation`

Validate tree structure: session lineage, root consistency, parent-child links.

**Input**:
- `tree`: Root node of tree

**Returns**: `TreeValidation` object with validation results

**TreeValidation Fields**:
- `valid`: boolean (true if all checks pass)
- `session_lineage_pure`: All nodes share same session_id
- `root_consistent`: All nodes reference same root_pde_id
- `parent_child_linked`: All children have parents in tree
- `errors`: Array of error messages (empty if valid)
- `warnings`: Array of warnings (orphaned children, etc.)

**Behavior**:
1. Collect all nodes via breadth-first walk
2. Check 1: All session_ids match (lineage purity)
3. Check 2: All root_pde_ids match (root consistency)
4. Check 3: Parent-child linkage (warnings only)

**Example**:
```typescript
const validation = validateTree(tree);
if (!validation.valid) {
  console.error(`Validation failed: ${validation.errors.join(', ')}`);
}
console.log(`Warnings: ${validation.warnings.length}`);
```

---

#### `printTree(node: PDETreeNode, indent?: string): string`

Generate human-readable tree representation.

**Input**:
- `node`: Root node to print
- `indent`: (optional) Indentation prefix (defaults to '')

**Returns**: Formatted tree string

**Format Example**:
```
📦 2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda
   root: 1d3b9dec-0c8d-43dc-b477-f0a082b51bda
   session: c42f6a3b...
   artifacts: 5
   children:
     📄 2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f
        root: 1d3b9dec-0c8d-43dc-b477-f0a082b51bda
        session: c42f6a3b...
        artifacts: 8
```

---

### Helper Functions

#### `extractPDEId(folderPath: string): string`

Extract pde_id from folder name.

**Input**: Path to PDE folder

**Returns**: pde_id (e.g., `"2605021440--caee75fa..."`)

**Throws**: If folder name doesn't match expected format (no `--`)

---

#### `readPDEMeta(metaPath: string): Promise<PDEMeta>`

Read and parse a single `meta.json` file.

**Input**: Path to `meta.json` file

**Returns**: Parsed `PDEMeta` object (Zod-validated)

**Throws**: If file missing, invalid JSON, or fails Zod validation

---

#### `readTreeLegacy(rootUuid: string, baseDir: string): Promise<PDETreeNode | null>`

Read legacy flat-structure PDEs via glob + reverse-lookup.

**Input**:
- `rootUuid`: UUID to search for (substring match)
- `baseDir`: Base directory for glob

**Returns**: `PDETreeNode` if found, `null` if not found

**Behavior**:
- Glob all `baseDir/**/meta.json`
- Parse each, filter by root_pde_id == rootUuid
- Find children via glob, filter by parent_pde_id == rootUuid
- Build tree from pointers (not filesystem structure)

**Use Case**: Backward compatibility with 31 legacy flat PDEs

---

## Type Definitions

### PDETreeNode

```typescript
interface PDETreeNode {
  pde_id: string;              // Extracted from folder name
  root_pde_id: string;         // UUID of root PDE
  parent_pde_id: string | null;// UUID of parent (null for roots)
  session_id: string;          // Session ID (shared across tree)
  kind: 'root' | 'child';      // PDE classification
  depth: number;               // Depth in tree (root=0)
  folder_path: string;         // Absolute path to PDE folder
  meta: PDEMeta;               // Parsed meta.json
  children: PDETreeNode[];     // Nested child PDEs
  artifacts: PDEArtifact[];    // Harvested files
}
```

### PDEArtifact

```typescript
interface PDEArtifact {
  name: string;           // Filename
  path: string;           // Absolute path
  kind: 'markdown' | 'json' | 'other';
  size_bytes: number;
}
```

### TreeValidation

```typescript
interface TreeValidation {
  valid: boolean;
  session_lineage_pure: boolean;
  root_consistent: boolean;
  parent_child_linked: boolean;
  errors: string[];
  warnings: string[];
}
```

---

## Assumptions & Constraints

### Assumptions

1. **Nested Filesystem Structure**: PDEs are organized as `.pde/root/child/grandchild/`
2. **pde_id from Path**: Folder name is canonical pde_id; not stored in meta.json
3. **Session Inheritance**: Child PDEs inherit parent's session_id (enforced at creation by miaco)
4. **meta.json Present**: Every PDE folder contains `meta.json`
5. **Zod Validation**: All meta.json files validate against `PDEMetaSchema`

### Constraints

1. **No Cycles**: Tree structure is acyclic (parent-child relationships are DAG)
2. **Single Root**: Each tree has exactly one root (no multi-root forests)
3. **Immutable Lineage**: Once created, folder structure doesn't change (pde_id immutable)
4. **Read-Only**: Tree-reader does not write or modify PDEs (read-only traversal)

---

## Integration Points

### Phase 3: Consume Route

Consume route (`app/api/pde/consume/route.ts`) will use:
- `readTree()` to load PDE tree
- `validateTree()` to check lineage
- `walkTree()` to collect all artifacts
- `harvestArtifacts()` to extract markdown/JSON for ceremony composition

### #286: Workbench UI

Workbench (`app/pde/workbench/`) will use:
- `readTreeAuto()` to load PDE by UUID
- `printTree()` for tree visualization
- `harvestArtifacts()` to display artifacts in UI

### Future Fanout/Strand-Split

Will use same tree-reader API to navigate arbitrary PDE trees without refactor.

---

## Error Handling

### Critical Errors (Throw)

- Missing `meta.json`
- Invalid JSON in `meta.json`
- Zod validation failure (schema mismatch)
- Folder name doesn't match format

### Warnings (Log, Don't Throw)

- Invalid child PDE folder (skipped during recursion)
- Directory read failure (continues with available children)
- Artifact stat failure (continues with partial artifact list)
- Orphaned child (parent not found in tree)

---

## Testing

### Test Fixtures

- **Chain 5** (v4 nested): Real production PDE tree with root + child
- **Legacy PDEs** (v2 flat): Real production PDEs in old structure

### Test Coverage

- `readTree()`: Nested structure, child discovery, artifact harvesting
- `validateTree()`: Session lineage purity, root consistency
- `walkTree()`: Breadth-first order, visitor execution
- `readTreeAuto()`: Path vs UUID detection, fallback
- `readTreeLegacy()`: Flat structure glob + parse
- Integration: Full workflow (read → validate → walk → print)

---

## Performance Considerations

### Time Complexity

- `readTree()`: O(n) where n = number of PDE folders (recursive traversal)
- `walkTree()`: O(n) (breadth-first traversal)
- `validateTree()`: O(n) (linear scan of all nodes)
- `harvestArtifacts()`: O(m) where m = files in folder (non-recursive)

### Space Complexity

- Tree representation: O(n) (one node per PDE)
- Walk queue: O(w) where w = max width (breadth)

### Optimization Notes

- No caching (tree state mutable by miaco during execution)
- Glob fallback (legacy mode) slower due to `**/*` recursion
- Consider memoizing if called multiple times with same root

---

## Backward Compatibility

### Legacy Flat PDEs

Tree-reader automatically detects and falls back to `readTreeLegacy()` for `.pde/*/*.json` structure. No breaking changes to existing 31 PDEs.

### Migration Timeline

- **Now**: New PDEs created in nested structure (when miaco updated)
- **Future**: Legacy PDEs can be archived (read-only forever)
- **No Data Loss**: All legacy PDEs readable via fallback

---

## Acceptance Criteria

✅ **Core Functions Implemented**
- readTree, readTreeAuto, readTreeLegacy
- walkTree, harvestArtifacts, validateTree
- printTree, extractPDEId, readPDEMeta

✅ **Tests Written**
- Against Chain 5 (real v4 nested PDE)
- Session lineage validation
- Tree traversal
- Backward compat (legacy flat PDEs)

✅ **Documentation Complete**
- This rispec

⏳ **Next: Phase 2, Step 3 — Integration Tests**
- Once miaco@0.9.x lands with nested PDEs

---

## Related

- **Phase 2, Step 1-2**: Tree-reader core + tests (✅ Done)
- **Phase 2, Step 3**: Integration tests (pending miaco@0.9.x)
- **Phase 3**: Consume route using tree-reader
- **#286**: Workbench UI using tree-reader

