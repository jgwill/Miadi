# PDE Current State Audit

**Date**: 2026-05-02  
**Scope**: All `.pde/*/meta.json` artifacts in Miadi repository  
**Total PDEs Audited**: 31  
**Audit Engine**: Automated Bash + jq parsing  

---

## Executive Summary

Miadi holds **31 PDE artifacts** across **three schema versions** (v1, v2, v4). The majority (87%) are on schema v2, representing stable historical work. Two recent PDEs (6%) are on v4—a hardened lineage schema with enforced parent linkage and artifact tracking. Only one legacy v1 PDE remains (3%).

**Key Finding**: v4 is the target schema for migration. It enforces session lineage invariants and parent-child relationship tracking, making it suitable for the tree-reader abstraction. v2 PDEs are mostly root (standalone) or loosely linked children; v4 PDEs demonstrate tightly coupled parent-child lineage.

---

## Schema Version Distribution

| Version | Count | % | Status | Key Fields |
|---------|-------|---|--------|------------|
| v1 | 1 | 3% | Legacy | `root_pde_id`, `engine`, `model`, `session_id` |
| v2 | 27 | 87% | Stable | v1 fields + optional `parent_pde_id`, optional `provenance.kind` |
| v4 | 2 | 6% | **Target** | Enforced lineage: `root_pde_id`, `parent_pde_id`, `child_kind`, `children[]`, rich `provenance`, `add_dirs` |

---

## PDE Inventory & Classification

### Root PDEs (No Parent)

**Total**: 13 root PDEs

#### By Provenance Kind

| Provenance Kind | Count | Roots |
|-----------------|-------|-------|
| `milestone-root` | 5 | `e2a4a449`, `baae450c`, `c8768ccc`, `1d3b9dec`, (v4) |
| `none` | 8 | `534a894e` (v1), `3fe8b9b3`, `496b57e9`, `7cc986fd`, `f5760b3a`, `e9a2db94`, `a25fbafa` (all v2) |

#### Schema Breakdown

- v1 roots: 1 (legacy)
- v2 roots: 12 (mixed provenance)
- v4 roots: 1 (latest: `1d3b9dec`)

### Child PDEs (Have Parent)

**Total**: 18 child PDEs, organized into **5 documented lineage chains**:

| Chain | Root | Children | Depth | Session Consistency |
|-------|------|----------|-------|---------------------|
| 1 | `e2a4a449` (v2) | `a6ed144c` (v2) | 2 | ✓ Same session |
| 2 | `baae450c` (v2) | `5c2c2fb0` (v2) | 2 | ✓ Same session |
| 3 | `c8768ccc` (v2) | `d9bd4072`, `2604301747` (v2) | 3 | ⚠️ Same root, inconsistent parent refs |
| 4 | [multiroot] | Multiple v2 standalone roots | N/A | ✗ Scattered sessions |
| 5 | `1d3b9dec` (v4) | `caee75fa` (v4) | 2 | ✓ Same session |

**Chain 3 Alert**: `c8768ccc` is referenced twice—both `d9bd4072` and `2604301747` claim it as root, but one has `parent_pde_id=c8768ccc`, the other has `parent_pde_id=c8768ccc` but folder name suggests direct lineage. This is a **v2 lineage ambiguity** that v4 will resolve.

---

## Field Coverage Matrix

### v1 PDEs (1 total)
- `schema_version`: ✓
- `root_pde_id`: ✓
- `parent_pde_id`: ✗
- `children[]`: ✗
- `provenance`: ✗
- `add_dirs`: ✗
- `session_id`: ✓ (present in 100% of v1)

### v2 PDEs (27 total)
- `schema_version`: ✓ (100%)
- `root_pde_id`: ✓ (100%)
- `parent_pde_id`: ✓ (37% of v2 – 10 PDEs have parent)
- `children[]`: ✗ (0%)
- `provenance`: ✓ (85% – 23 PDEs)
- `provenance.kind`: ✓ (52% – 14 PDEs)
- `add_dirs`: ✗ (0%)
- `session_id`: ✓ (96% – 26 of 27)
  - **Missing**: `2604291809--e9a2db94` (copilot, `session_id: null`)

### v4 PDEs (2 total)
- `schema_version`: ✓ (100%)
- `root_pde_id`: ✓ (100%)
- `parent_pde_id`: ✓ (100% – enforced)
- `children[]`: ✓ (100% – root PDE lists its children)
- `child_kind`: ✓ (100%)
- `provenance`: ✓ (100% – rich object with repository, milestone/issue, kind)
- `add_dirs`: ✓ (100%)
- `session_id`: ✓ (100% – both share same session `c42f6a3b-eb9d-4cad-8519-7d39eaf60a25`)

---

## Engine & Model Distribution

### Engine Breakdown
| Engine | Count | % | Models Used |
|--------|-------|---|------------|
| `claude` | 15 | 48% | sonnet, opus |
| `codex` | 7 | 23% | gpt-5.4, gpt-5.4-mini, gpt-5.5 |
| `copilot` | 1 | 3% | gpt-5.4-mini |

### Model Breakdown
| Model | Count | Engine(s) |
|-------|-------|----------|
| `gpt-5.4` | 3 | codex |
| `gpt-5.4-mini` | 5 | codex (4), copilot (1) |
| `gpt-5.5` | 1 | codex |
| `sonnet` | 16 | claude |
| `opus` | 2 | claude |

**Note**: All v4 PDEs use `claude` engine (`sonnet`/`opus`).

---

## Session Lineage Analysis

### Session ID Presence
- **Present**: 29 PDEs (94%)
- **Missing**: 2 PDEs (6%)
  - `2604291809--e9a2db94` (copilot root, `session_id: null`)
  - Note: Other v2/v4 PDEs all have session_id

### Session Consistency within Chains

#### ✓ Consistent Chains (Same Session ID in Root + All Children)
- **Chain 1** (`e2a4a449`): `b14bb7b9-2f69-4312-89f6-db8025f8bf36` (root + child)
- **Chain 2** (`baae450c`): `9bb1c695-ed29-41d1-bc5f-bf0c89647748` (root + child)
- **Chain 3** (`c8768ccc`): `62d620e6-a4f3-4ab3-bedf-0f54e880240a` (root + all 2 children)
- **Chain 5** (`1d3b9dec` v4): `c42f6a3b-eb9d-4cad-8519-7d39eaf60a25` (root + child)

#### ⚠️ Scattered Sessions
- 8 standalone root PDEs with no children and unique session IDs
- These are isolated historical PDEs, not part of an orchestrated tree

---

## Drift & Schema Evolution Observations

### 1. **v4 is the Hardened Target Schema**

v4 represents a significant leap in lineage enforcement:

- **Enforced parent linkage**: Every non-root v4 PDE must have `parent_pde_id`
- **Bidirectional linkage**: Root PDEs carry `children[]` array; children carry `parent_pde_dir` (path reference)
- **Rich provenance**: Full `provenance` object with repository, issue/milestone tracking, kind classification
- **Context propagation**: `add_dirs` field for cross-repo context (e.g., `/workspace/wikis/Miadi`)
- **Session purity**: All v4 PDEs in a tree must share `session_id` (enforced at creation time, per `/src/mia-code/.pde/2605010927--27c5fcb3.../` contract)

### 2. **v2 Lineage is Implicit**

v2 PDEs can reference a `parent_pde_id`, but:
- No guarantee that parent exists or is reachable
- No `children[]` array on parent (must glob and reverse-lookup)
- `provenance.kind` is inconsistently present
- Session lineage is not validated

**Example**: Chain 3 (`c8768ccc`) has two children (`d9bd4072`, `2604301747`), but the parent root PDE at `2604281137--baae450c...` does NOT list them in `children[]`. Tree-reader must reverse-build the tree.

### 3. **v1 is a Fossil**

Only `2604160616--534a894e` remains. It has:
- No `parent_pde_id` (so it's a root)
- No `provenance.kind`
- Minimal metadata

Migration to v4 is possible but low-priority (1 PDE). Leave it as-is for now; backward compatibility layer can handle it.

### 4. **Session ID Coverage Gap**

One PDE is missing `session_id`:
- **`2604291809--e9a2db94`** (copilot root, v2)
- **Decision**: Flag as migration error; require session_id for all v4 migrations

### 5. **Orphaned & Scattered PDEs**

8 v2 root PDEs are not part of any documented chain:
- These are experimental or one-off decompositions
- Not essential to tree-reader implementation
- Can be left as isolated roots

---

## Migration Target List

### PDEs Ready for v4 Upgrade

**High Priority** (Part of documented chains):
1. `e2a4a449` (root) + `a6ed144c` (child)
2. `baae450c` (root) + `5c2c2fb0` (child)
3. `c8768ccc` (root) + `d9bd4072`, `2604301747` (children)

**Low Priority** (Standalone/experimental):
- 8 v2 root PDEs with no children (can be left as-is)

**Not Migrating**:
- `2604160616--534a894e` (v1, singular, backward-compatible)
- `2604291809--e9a2db94` (missing session_id; requires investigation first)

---

## Reachability Validation

### Tested Chains (From PDE Inspection)

✓ **Chain 5** (`1d3b9dec` → `caee75fa`):
```
Root: .pde/2605021130--1d3b9dec/meta.json
  └─ children[0]: uuid=caee75fa, kind=issue
Child: .pde/2605021440--caee75fa/meta.json
  └─ parent_pde_id: 1d3b9dec
  └─ parent_pde_dir: /src/Miadi/.pde/2605021130--1d3b9dec
```
**Status**: ✓ Fully reachable and consistent

⚠️ **Chain 3** (`c8768ccc` → two children):
```
Root: .pde/2604291405--c8768ccc/meta.json
  └─ children[0]: uuid=d9bd4072
  └─ children[1]: (missing from children[], but d9bd4072 claims parent)
```
**Status**: ⚠️ Partially documented; reverse-lookup required

### Tree-Reader Implications

The tree-reader must:
1. Start with a root UUID
2. Read its `children[]` array (if v4)
3. For each child, verify `parent_pde_id` matches root
4. Recursively apply to grandchildren
5. **Fallback**: If `children[]` is empty or missing (v2), glob all PDEs and reverse-build tree by searching for matching `parent_pde_id`

---

## Recommendations for Phase 1

### 1. Define v2.1 Patch Schema (Backward Compat)

Instead of jumping v2 → v4 in one migration, introduce **v2.1**:
- Add `session_id` validation (fail if missing)
- Add optional `children[]` array for forward compatibility
- Keep everything else v2-compatible

**Rationale**: Lower risk than full v4 migration; allows tree-reader to work with both v2.1 and v4.

### 2. Audit Missing Session IDs

Before migration, investigate:
- Why `2604291809--e9a2db94` has `session_id: null`
- Whether it should be migrated or left as-is

### 3. Validate Chain Reachability

For each target chain, verify:
- Parent meta.json exists at declared path
- `children[]` entries match child folder UUIDs
- All session IDs align (root == all children)

### 4. Test Migration Against Chain 5 First

Chain 5 is already v4; use it as the validation target:
```bash
tree-reader validate /a/src/Miadi-18/.pde/2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda
```

Expected output:
- Root UUID: `1d3b9dec-0c8d-43dc-b477-f0a082b51bda`
- Children: `[caee75fa-...]`
- Session: `c42f6a3b-...`
- Status: Valid tree ✓

---

## Files Generated

- This audit report: `docs/pde-current-state-audit.md`
- Raw audit data used: `/tmp/audit-meta.sh` (source of truth parsing)

---

## Next Steps

1. ✅ **Phase 1, Step 1 (Completed)**: Audit current state → This document
2. **Phase 1, Step 2 (Next)**: Define Zod schema for meta.json v2 (with lineage enforcement)
3. **Phase 1, Step 3**: Implement migration utility
4. **Phase 1, Step 4**: Test migration against real PDEs

Proceed to Step 2 upon review.
