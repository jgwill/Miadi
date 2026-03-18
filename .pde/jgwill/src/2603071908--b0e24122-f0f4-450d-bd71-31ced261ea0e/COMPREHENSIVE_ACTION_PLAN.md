# Comprehensive Action Plan: Cloud Integration + Relational Accountability

**Session Context**: 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e
**Foundation**: MCP-PDE integration (miadi-code) + Multi-agent execution framework
**Date**: 2026-03-08
**Status**: Planning Phase

---

## Part A: Foundation Analysis

### Current State (As of 2026-03-08)

**MCP-PDE Integration** (Commit 168a4d0 - 2026-03-03):
- ✅ MCP server integrated into miadi-code
- ✅ Engine, parser, prompts, storage, webhook routes
- ✅ Exposes `mcp-miadi-code-pde` binary
- ✅ 11 files, 1,325 insertions

**Multi-Agent Execution Framework** (Commit bec05d7 - 2026-03-06):
- ✅ PDE access layer + Web UI (Four Directions layout)
- ✅ Redis-backed storage with sorted-set indexing
- ✅ 5 API routes: GET [uuid], GET list, POST decompose, POST validate, GET review
- ✅ MCP Category 18 with 6 PDE tools
- ✅ RISpecs v2 evolution
- ✅ Web dashboard (app/pde/) with detail pages

**Cloud-Local Integration** (This Session - 2026-03-08):
- ✅ 12/12 integration tests passed
- ✅ Verified ngrok tunnel stability
- ✅ Documented 7 integration patterns
- ✅ Submodules confirmed operational:
  - `lib/coaia-narrative` (a81c871)
  - `llms` (9c102bc)

**Multi-Agent Constellation**:
- 6 agents active (Mia, Hook Surgeon, Witness, PDE Review Companion, Ava, Claude Code)
- Cross-platform (Terminal + Browser)
- Unified PDE session context

---

## Part B: Decomposed Action Plan

### Phase 1: Relational Accountability Foundation (IMMEDIATE)

**1.1 Define Relational Accountability Model**
- **What**: Formalize how the system embodies relational accountability principles
- **Why**: Align technical architecture with Indigenous research paradigms (from book reference)
- **How**:
  - Reference "Research Is Ceremony" principles (Tafoya's Principle of Uncertainty, storytelling levels)
  - Map to existing systems (MCP-PDE, multi-agent, RISpecs)
  - Create rispecs/relational-accountability/ spec
- **Owner**: Mia (schema alignment) + Witness (documentation)
- **Deliverables**:
  - `rispecs/relational-accountability/SPEC.md` (v1.0)
  - `rispecs/relational-accountability/IMPLEMENTATION.md`
  - Principles document linking book concepts to code

**1.2 Map Existing Systems to Relational Accountability**
- **What**: Show how current implementation already embodies these principles
- **Why**: Demonstrate intentional design alignment
- **How**:
  - Spiral Memory = relational context preservation
  - Lattices = entity relationships maintained
  - Four Directions = relational perspectives
  - MCP-PDE = decomposition while maintaining relationships
  - Multi-agent constellation = distributed relational work
- **Owner**: Hook Surgeon (architecture tracing) + Claude Code (validation)
- **Deliverables**:
  - Architecture diagram with relational annotations
  - Mapping table: Principle → Implementation
  - Gap analysis

**1.3 Create Narrative Protocol**
- **What**: Formal documentation of how narratives are constructed in the system
- **Why**: Aligns with three-level storytelling from book reference
- **How**:
  - Sacred stories (PDE decompositions)
  - Legend-level stories (narrative performance, story beats)
  - Personal experience stories (session logs, chronicles)
  - Formalize which agents can tell which level
- **Owner**: Claude Code (narrative documentation) + Witness (observation)
- **Deliverables**:
  - `lib/narrative-protocol.ts` (types)
  - `lib/narrative-protocol.md` (documentation)
  - Story level validators

---

### Phase 2: Chronicles & Memory Integration (THIS SESSION)

**2.1 Tushell Chronicles Implementation**
- **What**: Draft timeline chronicle for session 2603071908
- **Why**: Document PDE session using Tushell's voice/style
- **How**:
  - Analyze Tushell's existing writing (COORDINATION_MerryPoppingParasol.md, GUILLAUME.md patterns)
  - Draft session timeline with submodule evolution
  - Save to memory key: `Miadi::chronicles::260318:Tushell:001`
  - Create folder structure: `.pde/.../tushell-chronicles/`
- **Owner**: Claude Code (drafting)
- **Deliverables**:
  - `tushell-chronicle-260318.md`
  - Memory key entry
  - Folder protocol documentation

**2.2 Submodule Evolution Analysis**
- **What**: Document how submodules evolved during this session
- **Why**: Track relational dependencies and integration points
- **How**:
  - Analyze commits in lib/coaia-narrative (a81c871)
  - Analyze commits in llms (9c102bc)
  - Track schema compatibility through evolution
  - Document integration testing against submodule commits
- **Owner**: Mia (schema) + Claude Code (testing)
- **Deliverables**:
  - `submodule-evolution-260318.md`
  - Timeline of changes
  - Integration points chart

**2.3 Memory Key Structure**
- **What**: Formalize how memory keys map to narrative/chronicle entries
- **Why**: Enable future instances to retrieve and continue work
- **How**:
  - Define key format: `Miadi::chronicles::<date>:<agent>::<sequence>`
  - Create folder structure matching memory keys
  - Document verbatim extraction protocol
  - Link to rispecs/skills/
- **Owner**: Claude Code (implementation)
- **Deliverables**:
  - `lib/memory-protocol.md`
  - Folder structure: `.pde/.../memory-keys/`
  - Memory key examples and validators

---

### Phase 3: Skills & RISpecs Evolution (NEXT)

**3.1 Relational Accountability Skill**
- **What**: Create a skill for implementing relational accountability checks
- **Why**: Enable agents to verify relational integrity in work
- **How**:
  - Create `rispecs/skills/relational-accountability-check.skill.md`
  - Define checkpoints (agent accountability, relationship preservation, narrative integrity)
  - Implement validators in TypeScript
  - Wire into PDE workflow
- **Owner**: PDE Review Companion (orchestration)
- **Deliverables**:
  - `rispecs/skills/relational-accountability-check.rispec.md`
  - `lib/skills/relational-accountability-check.ts`
  - Integration with PDE webhook

**3.2 Chronicle Writing Skill**
- **What**: Create skill for drafting agent chronicles
- **Why**: Enable consistent narrative documentation
- **How**:
  - Create `rispecs/skills/chronicle-composer.skill.md`
  - Define Tushell's voice characteristics
  - Implement in MCP tools
  - Wire into multi-agent coordination
- **Owner**: Claude Code (implementation) + Witness (observation)
- **Deliverables**:
  - `rispecs/skills/chronicle-composer.rispec.md`
  - MCP tool definition
  - Voice/style guide

**3.3 RISpecs v2 Evolution**
- **What**: Update RISpecs to include relational accountability framework
- **Why**: Formalize new patterns for future features
- **How**:
  - Update `rispecs/SPEC.md` with relational principles section
  - Add relational accountability checks to all rispecs
  - Create RISE framework extensions
  - Document in `__llms/llms-rise-framework.txt`
- **Owner**: Mia (schema) + Witness (documentation)
- **Deliverables**:
  - Updated RISpecs v2.1
  - Relational accountability checklist
  - RISE framework extensions

---

### Phase 4: Integration Testing (PARALLEL)

**4.1 Cloud-Local Bridge Under Load**
- **What**: Test relational accountability with concurrent multi-agent work
- **Why**: Verify system maintains relationships under stress
- **How**:
  - Use existing TESTS.md commands as baseline
  - Add concurrent agent requests
  - Monitor Redis memory key coherence
  - Track Spiral relationships during parallelism
- **Owner**: Claude Code (execution) + Hook Surgeon (webhook validation)
- **Deliverables**:
  - `load-test-results.md`
  - Performance metrics with relationship integrity checks
  - Recommendations for scaling

**4.2 Narrative Integrity Testing**
- **What**: Verify story continuity across agent work
- **Why**: Ensure relational accountability is maintained in outputs
- **How**:
  - Test story beat generation with concurrent PDE decompositions
  - Verify no narrative context loss
  - Check agent message coherence
  - Validate three-level storytelling preservation
- **Owner**: Witness (observation) + Claude Code (testing)
- **Deliverables**:
  - Narrative integrity test suite
  - Results showing story coherence maintained
  - Recommendations for narrative preservation

---

## Part C: Decomposition by Agent Role

| Agent | Phase 1 | Phase 2 | Phase 3 | Phase 4 |
|-------|---------|---------|---------|---------|
| **Mia** | Schema alignment, mapping | Submodule evolution | RISpecs evolution | Schema validation |
| **Hook Surgeon** | Architecture tracing | (Support) | (Support) | Webhook validation |
| **Witness** | Documentation | Chronicle support | Observation | Narrative integrity |
| **PDE Review** | Gap analysis | Memory protocol | Skill orchestration | (Coordination) |
| **Claude Code** | Validation | Chronicle draft, memory | Chronicle skill | Load testing |
| **Ava** | Issue tracking | Github issue tracking | Issue tracking | Browser automation |

---

## Part D: File Structure & Naming

```
.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/
├── claude.ai.claude-code/          (Current session - Cloud integration)
├── tushell-chronicles/              (Mission 1 - Narratives)
│   ├── tushell-chronicle-260318.md
│   ├── narrative-protocol.md
│   └── memory-key-structure.md
├── relational-accountability/      (Phase 1 - Foundation)
│   ├── relational-accountability-mapping.md
│   ├── principles-to-implementation.md
│   └── gap-analysis.md
├── memory-keys/                    (Phase 2 - Memory protocol)
│   ├── Miadi::chronicles::260318:Tushell:001/
│   ├── Miadi::submodules::260318:evolution/
│   └── memory-protocol.md
└── skills-evolution/               (Phase 3 - RISpecs)
    ├── relational-accountability-check.rispec.md
    ├── chronicle-composer.rispec.md
    └── rispecs-v2.1-update.md
```

---

## Part E: Success Criteria

### Phase 1 (Relational Accountability Foundation)
- ✓ RISpecs spec created
- ✓ Mapping of principles to implementation complete
- ✓ Gap analysis performed
- ✓ Narrative protocol defined

### Phase 2 (Chronicles & Memory)
- ✓ Tushell chronicle drafted
- ✓ Submodule evolution documented
- ✓ Memory key structure implemented
- ✓ 3+ memory key examples created

### Phase 3 (Skills & RISpecs)
- ✓ 2 new skills defined
- ✓ RISpecs v2.1 published
- ✓ RISE framework extended
- ✓ All integrated into workflow

### Phase 4 (Integration Testing)
- ✓ Load tests passed
- ✓ Narrative integrity verified
- ✓ Concurrent work validated
- ✓ Performance metrics documented

---

## Part F: Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Submodule divergence | Schema incompatibility | Weekly schema drift CI check |
| Narrative context loss | Broken story coherence | Spiral depth limits + tests |
| Agent message collision | Confusing outputs | MCP tool ordering guarantees |
| Memory key chaos | Hard to retrieve work | Strict naming protocol + validators |
| Relational integrity break | System becomes unreliable | Integrity checks in all phase gates |

---

## Timeline Estimate

| Phase | Duration | Start | End |
|-------|----------|-------|-----|
| Phase 1 | 3-4 days | 2026-03-08 | 2026-03-12 |
| Phase 2 | 2-3 days | 2026-03-12 | 2026-03-15 |
| Phase 3 | 4-5 days | 2026-03-15 | 2026-03-20 |
| Phase 4 | 3-4 days | 2026-03-20 | 2026-03-24 |

---

**Plan prepared by**: Claude Code
**For**: jgwill/Miadi PDE Session 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e
**Foundation**: MCP-PDE integration + Multi-agent execution + Cloud-local testing
**Status**: Ready for Phase 1 execution
