# PDE Orchestration Ceremony: Miadi ↔ MiaCO Partnership

**Version**: 1.0  
**Framework**: RISE (Reverse Engineering, Intent, Specifications, Exportation)  
**Scope**: Miadi platform + mia-co (miaco) CLI orchestration as integrated system  
**Focus**: What this partnership enables users to create through distributed PDE decomposition and execution
**STATUS**: Not sure of its relation with `../pde/` and `../pde-web-ui/` and `../miadi-code/pde` and is starting to be confusing to have many places.  All needs consolidations.
---

## Creative Intent

**Desired Outcome**: Users create complete research and development ceremonies by launching a single milestone decomposition that cascades into parallel inquiry chains, each executed with full session continuity, artifact collection, and narrative synthesis.

**Structural Tension**:
- **Current Reality**: Miadi decomposes milestones into child PDEs; miaco executes steers on demand; no integrated orchestration loop. Users manually stitch: launch decompose → shell-loop `miaco steer` → harvest artifacts → compose narratives.
- **Desired State**: Miadi launches, miaco orchestrates parallel execution, Miadi harvests and synthesizes without manual intervention.
- **Natural Progression**: Session lineage + artifact contracts → parallel execution becomes safe → narrative composition becomes reliable.

---

## System Boundaries

### What Miadi Creates
- **Decomposition Intent**: Milestone → issue → inquiry PDEs via `decompose` command
- **Consumption Ceremony**: Reads completed PDE trees, composes Engineer/Ceremony/Story perspectives
- **Narrative Artifacts**: mino gists, ceremony reports, redis consumed-tree records

### What MiaCO Executes
- **Inquiry Chains**: `clarify` → `formulate-qmd-queries` → `qmd-inquiry-decompose`
- **Raw Artifact Output**: clarifications, qmd queries, enrichment results
- **Lineage Hardening**: meta.json session continuity across continuations and fallbacks

### What Flows Between Them
- **Input**: Root PDE UUID + `meta.json` with session_id, parent lineage, children schema
- **Output**: Raw inquiry artifacts + updated `meta.json` + optional `pde-context-state.json`
- **Contract**: Session lineage persists; artifacts are machine-readable; no terminal scraping required

---

## Advancing Pattern: The Five-Phase Loop

### Phase 1: Decomposition (Miadi-Owned)
**What This Enables**: Users articulate milestone scope and split into researchable inquiries  
**Current Reality**: Milestone, no child structure  
**Natural Progression**: User runs `decompose` → generates parent + issue + inquiry PDEs  
**Achieved State**: PDE tree with declared children, shared session_id across all

**Implementation**: `app/api/decompose` or gh webhook → creates `.pde/<uuid>/meta.json` with `children[]`, `session_id`

---

### Phase 2: Foundation Delivery (MiaCO-Owned)
**What This Enables**: Structured inquiry output that Miadi can consume without scraping  
**Current Reality**: Miaco executes steers; output lives in terminal logs  
**Natural Progression**: 
1. Canonical inquiry chain produces: `pde-clarifications.md`, `pde-qmd-queries.json`, `pde-inquiry-enrichment.md`
2. Meta.json refreshes with session continuity: `session_id` persists, `parent_pde_id` stable, `children[]` tracks branches
3. Tests prove Miadi reads output cleanly

**Achieved State**: Miadi has parseable artifacts + unbroken session lineage  
**Implementation**: miaco stores artifacts to `.pde/<uuid>/artifacts/`; refreshes `meta.json` per continuation

---

### Phase 3: Parallel Execution (Future Expansion: MiaCO Tree Fanout)
**What This Enables**: All issue/inquiry chains run concurrently instead of serial shell-loops  
**Current Reality**: User shells `miaco steer --pde <child1>`, waits, then `miaco steer --pde <child2>`  
**Natural Progression**: `miaco tree fanout --pde <root>` dispatches all children in parallel, collects status JSON  
**Achieved State**: All children complete, each with artifacts + updated meta.json

**Later Expansion**: Not Phase 2 blocker. Miadi unblocks without this.

---

### Phase 4: Consumption (Miadi-Owned)
**What This Enables**: Miadi reads completed PDE trees and transforms into ceremony perspectives  
**Current Reality**: Artifacts scattered; composition manual  
**Natural Progression**:
1. `app/api/pde/consume` walks tree using tree-reader
2. Harvests per-child artifacts
3. Composes Engineer/Ceremony/Story views via medicine-wheel perspective engine
4. Persists consumed-tree to redis `pde:consumed:<uuid>`
5. On milestone close, exports as mino gist

**Achieved State**: Complete weave (decomposition→execution→composition) captured and exportable  
**Implementation**: `lib/pde/tree-reader.ts` + `app/api/pde/consume/route.ts` + medicine-wheel integration

---

### Phase 5: Narrative Synthesis (Miadi-Owned)
**What This Enables**: Users create publishable ceremony records—stories of research emergence  
**Current Reality**: Artifacts exist; narrative assembly manual  
**Natural Progression**: Consumption artifacts + narrative engine → `pde-context-layer.md` (human) + ceremony report (artifact)  
**Achieved State**: Milestone closure generates complete narrative artifact chain

**Implementation**: `lib/pde/narrative-composer.ts` + mino gist export

---

## Data Flow: Session Lineage Contract

```
Miadi Decompose
├─ Creates: root PDE UUID
├─ Allocates: session_id (shared across all descendants)
├─ Generates: children[] array
└─ Stores: .pde/<root-uuid>/meta.json

      ↓

MiaCO Steer (Child 1)
├─ Reads: root session_id, parent_pde_id from .pde/<child-uuid>/meta.json
├─ Maintains: session_id unchanged (critical contract)
├─ Produces: clarifications, qmd queries, enrichment
├─ Refreshes: meta.json with completion state, timestamp, artifact_paths
└─ Stores: .pde/<child-uuid>/artifacts/*

      ↓

MiaCO Steer (Child 2, 3, ... N)
├─ Same lineage contract
└─ All siblings share root session_id

      ↓

Miadi Consume
├─ Reads: root meta.json + all children meta.json
├─ Validates: session_id continuity (all descendants have root session_id)
├─ Collects: artifacts from all children
├─ Composes: Engineer/Ceremony/Story perspectives
├─ Persists: redis pde:consumed:<root_session_id>
└─ Exports: mino gist + ceremony report
```

**Critical Invariant**: Every PDE in tree carries `session_id` = root session_id. Breakage here = provenance fracture.

---

## Specification: Miadi Tree-Reader

**What This Does**: Universal reader for any PDE tree, abstraction layer hiding future fanout complexity

**Behavior**:
```typescript
interface PDETreeReader {
  // Read root and all descendants
  readTree(rootUuid: string): Promise<{
    root: PDEMetadata,
    children: PDEMetadata[],
    allArtifacts: ArtifactManifest[]
  }>;

  // Validate session continuity
  validateSessionLineage(tree: PDETree): {
    valid: boolean,
    violations: string[]
  };

  // Walk tree breadth-first
  walkTree(root: string, visitor: (meta: PDEMetadata) => void): void;

  // Collect artifacts from all children
  harvestArtifacts(tree: PDETree): {
    clarifications: string[],
    qmdQueries: object[],
    enrichment: string[]
  };
}
```

**Implementation Location**: `lib/pde/tree-reader.ts`

**Why This Abstraction**:
- Current: reads static meta.json + artifacts from disk
- Future fanout: reads aggregate JSON from `miaco tree fanout` without code change
- Preserve advancing pattern: interface doesn't change as execution model evolves

---

## Specification: Miadi Consume Route

**What This Does**: Entry point for PDE tree consumption, orchestrates composition ceremony

**Endpoint**: `POST /api/pde/consume`  
**Input**: `{ rootUuid: string, milestone_issue_id?: number }`

**Behavior**:
1. Tree-reader validates tree exists and session lineage is unbroken
2. Harvest artifacts from all children
3. Via medicine-wheel narrative engine: compose Engineer/Ceremony/Story perspectives
4. Generate `pde-context-state.json` (machine-readable synthesis) + `pde-context-layer.md` (narrative)
5. Persist consumed-tree record to redis: `pde:consumed:<root_session_id>` with lineage chain
6. Return: `{ status: 'consumed', perspectives: {...}, redisKey: '...', narrativeUrl: '...' }`

**Implementation Location**: `app/api/pde/consume/route.ts`

**Error Handling**:
- Tree not found → 404
- Session lineage broken → 422 (Unprocessable Entity, provenance error)
- Missing child artifacts → 400 (incomplete execution)
- Narrative composition fails → 500 (composition error, not data error)

---

## Contract Enforcement: Session_id Propagation

**MiaCO Responsibility**:
- Read `session_id` from input `meta.json`
- Pass `--session-id <uuid>` to all execution commands
- Write back unchanged to output `meta.json`
- Tests prove session_id persists across `continue --steps` and fallback paths

**Miadi Responsibility**:
- Allocate session_id during decomposition (one per milestone root)
- Validate during consumption: every child meta.json has `session_id` == root session_id
- Fail loudly if lineage breaks: "PDE <child-uuid> has mismatched session_id, provenance corrupted"
- Document in ceremony report which session_id bound the execution

**Test Fixtures** (MiaCO-Owned):
```json
{
  "fixture_name": "session_continuity_across_continue",
  "root_meta.json": { "session_id": "abc-123", "pde_id": "root-uuid" },
  "child_1_step1.meta.json": { "session_id": "abc-123", "step": "clarify" },
  "child_1_step2.meta.json": { "session_id": "abc-123", "step": "formulate-qmd-queries" },
  "assertion": "all session_id values == 'abc-123'"
}
```

---

## Advancing Pattern: Why This Works

1. **Foundation First** (Phase 2): MiaCO delivers parseable artifacts + lineage hardening
   - Miadi can consume today without waiting for fanout
   - Risk reduced: consume route only reads what exists

2. **Abstraction Layer** (Tree-Reader): Miadi codes against reader interface, not file layout
   - Future fanout changes internals, reader adapts
   - No consumer route rewrite needed

3. **Session Continuity**: Every expansion (fanout, strand-split) inherits session_id propagation
   - Provenance stays unbroken regardless of execution topology

4. **Incremental Delivery**: Phases 1-2 complete milestone-6; phases 3-5 extend without friction
   - Each phase builds on previous
   - No feature cut or rework

---

## Success Metrics (Miadi View)

✅ **Foundation Unblocked**: MiaCO delivers raw artifacts + lineage; Miadi can generate pde-context-state.json  
✅ **Session Lineage Validated**: Root session_id threads through all descendants; consume route validates  
✅ **Tree Reader Works**: Arbitrary PDE trees read without terminal scraping  
✅ **Consume Route Ships**: `POST /api/pde/consume` returns ceremony perspectives + mino export  
✅ **Narrative Synthesis**: Engineer/Ceremony/Story views compose from artifacts  
✅ **Milestone-6 Closes**: Optimal PDE management spec complete; tree-reader, consume, lineage validation, Redis schema live  

---

## Anti-Patterns This Avoids

❌ **Tight Coupling**: Miadi hardcodes miaco file paths → fanout breaks it  
✅ **Abstraction**: Tree-reader hides layout → fanout changes internals only

❌ **Terminal Scraping**: Miadi parses `miaco steer` stdout → brittle, unreliable  
✅ **Machine-Readable Artifacts**: MiaCO produces JSON/YAML files → parsing is deterministic

❌ **Session Lineage Ambiguity**: No contract; miaco may allocate new session_id per steer  
✅ **Explicit Contract**: Every command propagates root session_id; tests prove it

❌ **Premature Fanout**: Block Miadi on `miaco tree fanout` before basics work  
✅ **Foundation-First**: Miadi ships against current meta.json; fanout is later enhancement

---

## Reference

**Blocks**: jgwill/Miadi#281 (Optimal PDE Management), jgwill/Miadi#283 (PDE Consumption)  
**Depends On**: jgwill/mia-code#45 (MiaCO Foundation + Lineage Hardening)  
**Framework**: RISE v1.2 (Creative Orientation, Structural Tension, Advancing Patterns)  
**Ceremony**: Miadi milestone-6 first action-step, dependent on manifest-lineage contract
