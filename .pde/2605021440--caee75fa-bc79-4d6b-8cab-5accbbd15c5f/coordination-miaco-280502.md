# Coordination: Miadi PDE Hierarchy ↔ miaco CLI

**Date**: 2026-05-02  
**Related**: jgwill/Miadi#285 (Phase 1), jgwill/mia-code (miaco package)  
**Status**: Blocking Phase 2 implementation  

---

## Context

Miadi is refactoring PDE storage from **flat** (`.pde/*/*.json`) to **nested** (`.pde/root/child/grandchild/`). This aligns filesystem structure with semantic tree structure.

This refactoring **requires changes to miaco CLI** (jgwill/mia-code), which generates PDEs.

---

## Changes Required in jgwill/mia-code

### 1. Parent Folder Location

**Current**: Child PDEs are created flat (`.pde/<timestamp>--<uuid>/`)

**New**: Child PDEs must be nested under parent (`.pde/<root-folder>/<child-folder>/`)

**Implementation**:
```python
# OLD
output_dir = ".pde"
new_pde_folder = f"{output_dir}/{timestamp}--{uuid}/"

# NEW
def locate_parent_folder(parent_uuid: str, base_dir: str) -> str:
    """Find parent folder by UUID in nested structure"""
    import glob
    pattern = f"{base_dir}/**/*{parent_uuid}*/"
    matches = glob.glob(pattern, recursive=True)
    if not matches:
        raise FileNotFoundError(f"Parent PDE {parent_uuid} not found")
    return matches[0]

parent_folder = locate_parent_folder(parent_uuid, ".pde")
child_folder = f"{parent_folder}/{timestamp}--{uuid}/"
```

### 2. Session ID Inheritance

**Current**: Child PDEs may have independent session_ids

**New**: Child PDEs MUST inherit parent's session_id (validates lineage)

**Implementation**:
```python
def create_child_pde(parent_uuid: str, prompt: str, base_dir: str):
    # Load parent meta.json
    parent_folder = locate_parent_folder(parent_uuid, base_dir)
    parent_meta = load_json(f"{parent_folder}/meta.json")
    
    # Child inherits root and session from parent
    child_meta = {
        "root_pde_id": parent_meta["root_pde_id"],
        "parent_pde_id": parent_meta["root_pde_id"],  # In nested structure, parent_pde_id = parent's root_pde_id
        "session_id": parent_meta["session_id"],      # INHERITED (critical)
        "engine": "claude",
        "model": "sonnet",
        "created_at": datetime.utcnow().isoformat(),
        ...
    }
    return child_meta
```

### 3. Parent's children[] Array Update

**Current**: Parent's meta.json is static; has no way to list children

**New**: When creating a child, update parent's meta.json to list the new child

**Implementation**:
```python
def register_child_with_parent(parent_folder: str, child_uuid: str, child_kind: str):
    """Add child to parent's children[] array"""
    parent_meta_path = f"{parent_folder}/meta.json"
    parent_meta = load_json(parent_meta_path)
    
    if "children" not in parent_meta:
        parent_meta["children"] = []
    
    parent_meta["children"].append({
        "uuid": child_uuid,
        "kind": child_kind,  # "issue", "sub-issue", etc.
        "created_at": datetime.utcnow().isoformat()
    })
    
    save_json(parent_meta_path, parent_meta)
```

### 4. CLI Signature (Optional Improvement)

**Current**:
```bash
miaco decompose run --parent <uuid> --prompt "..." --output-dir .pde
```

**Proposed** (backward compat):
```bash
# Option A: UUID (current, still works)
miaco decompose run --parent 1d3b9dec-... --prompt "..." --output-dir .pde

# Option B: Path (new, more explicit for debugging)
miaco decompose run --parent-path .pde/2605021130--1d3b9dec/ --prompt "..." --output-dir .pde

# Both resolve to same nested folder creation
```

---

## Miadi Side (Consuming the Change)

### 1. Tree-Reader Assumptions

Tree-reader will **assume nested structure** from miaco:

```typescript
async function readTree(rootPath: string): Promise<PDETree> {
  // Walk filesystem; don't glob or reverse-lookup
  const root = await fs.promises.readdir(rootPath);
  
  for (const entry of root) {
    const childPath = path.join(rootPath, entry);
    if (fs.lstatSync(childPath).isDirectory() && hasMetaJson(childPath)) {
      // entry is a child PDE folder
      yield buildNode(childPath);
    }
  }
}
```

### 2. Backward Compat Layer

For legacy flat PDEs (31 existing ones), use glob + parse:

```typescript
async function readLegacyTree(rootUuid: string, baseDir: string): Promise<PDETree> {
  // OLD path: glob all .pde/*/meta.json and filter by root_pde_id
  // NEW path: walk nested folders
  
  const legacyPath = await glob(`${baseDir}/**/*${rootUuid}*/meta.json`);
  if (legacyPath.length > 0) {
    // Legacy flat structure, use old logic
    return buildTreeFromMetaJson(legacyPath[0]);
  } else {
    // New nested structure, walk directories
    return buildTreeFromFilesystem(baseDir, rootUuid);
  }
}
```

---

## Coordination Checklist

- [ ] **Miadi**: Write filesystem hierarchy rispec (✅ Done)
- [ ] **Miadi**: Update types/pde.ts to reflect new schema
- [ ] **Miadi**: Update tree-reader spec to walk nested filesystem
- [ ] **jgwill/mia-code**: Create issue documenting miaco CLI changes
- [ ] **jgwill/mia-code**: Implement parent folder location logic
- [ ] **jgwill/mia-code**: Implement session inheritance
- [ ] **jgwill/mia-code**: Implement parent children[] registration
- [ ] **jgwill/mia-code**: Test with Miadi integration
- [ ] **Miadi**: Implement tree-reader Phase 2 assuming nested structure
- [ ] **Integration Test**: Create child PDE via updated miaco, read it with tree-reader

---

## Risk Mitigation

### Risk 1: Miadi Implements Tree-Reader Before miaco CLI Updated
**Mitigation**: Tree-reader has backward compat layer for flat PDEs. Can work with both structures.

### Risk 2: miaco Creates Child with Wrong parent_pde_id
**Mitigation**: Schema validation in tree-reader will catch mismatched root_pde_id. Fail loudly.

### Risk 3: Session ID Mismatch During Decomposition
**Mitigation**: Enforce session_id inheritance at miaco creation time. Validate in tree-reader.

---

## Timeline

**Immediate** (this session):
- Miadi: Rispec written ✅
- Miadi: Update types/pde.ts (pending)

**Next Session** (parallel work):
- Miadi Phase 2: Tree-reader implementation (assumes nested, falls back to flat)
- jgwill/mia-code: CLI changes (nested folder creation, session inheritance)

**Integration**: When both ready, create test PDE via updated miaco → read via tree-reader

---

## Questions for Guillaume

1. **Timeline**: Should miaco CLI changes block Phase 2, or should tree-reader include full backward compat layer?
2. **Legacy PDEs**: Keep the 31 flat PDEs as read-only archive, or migrate them to nested structure later?
3. **CLI Signature**: Keep `--parent <uuid>` only, or add optional `--parent-path` for explicitness?

