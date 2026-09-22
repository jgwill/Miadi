# RISE Specifications (rispecs) - Miadi Platform

This folder contains **RISE framework specifications** for the Miadi platform—codebase-agnostic documentation that enables LLMs and developers to understand, implement, and extend features through creative-oriented analysis.

## Current Status Overview

| System | Status | Priority | Notes |
|--------|--------|----------|-------|
| **Cluster Search** | ✅ 70% Complete | HIGH | Core feature, needs helper library specs |
| **Redstones Navigation** | ✅ Working | MEDIUM | Basic implementation functional |
| **Workflow Engine** | ⚠️ Partial | HIGH | GitHub ETL works, story generation broken |
| **Agent System** | ❌ Redesign Needed | LOW | Over-engineered, never worked satisfactorily |
| **Live Story Monitor** | ✅ Working | HIGH | Three-perspective narrative dashboard (Issue #110) |
| **Memory Spiral** | 📋 Specified | MEDIUM | Redis-backed spiral memory patterns |
| **Ceremony Spiral API** | 📋 Specified | MEDIUM | GitHub sync with ceremonial meaning |
| **MCP Server** | ✅ Active v2.1.0 | HIGH | 107 tools, 17 categories, role-based access |

---

## Specification Folders

### ⚖️ [governance/](./governance/)
**NCP governance layers** — five optional protocol extensions saying who may tell a story, who
authorised it, which frame it was carved in, whether it exists only in enactment, and what kind of
knowledge it is. Specification only; grounded in three carried foundations packets. Phase 3.

### 🔍 [edgehub-ava/](./edgehub-ava/)
**EdgeHub Core Systems** - The most up-to-date specifications

Contains:
- **cluster-search/** - Visual key discovery and exploration (70% complete)
- **redstones/** - Key-value navigation system
- **workflow-engine/** - GitHub/SMS ETL pipeline (GitHub ETL ✅, Story Gen ❌)
- **agent-system/** - Multi-agent personas (⚠️ NEVER WORKED - for redesign reference)

### 🎭 [live-story-monitor/](./live-story-monitor/) 
**Three-Perspective Narrative Dashboard** (Issue #110) — ✅ WORKING

Real-time ceremonial interface transforming development work into immersive story scenes read from three perspectives. See [live-story-monitor/STATUS.md](./live-story-monitor/STATUS.md) for full implementation status.

### 🤝 [a2a/](./a2a/)
**Agent-to-Agent Communication** — Foundation working, integration in progress

Redis-backed message handoff, trace-aware coordination, session inheritance, and future cross-runtime collaboration surface for Miadi-agent and external agent runtimes.

- **Master Spec**: `a2a/00-a2a-master.spec.md`
- **Runtime Extension Pointer**: `a2a/05-miadi-agent-runtime-extension.spec.md`
- **Miadi-Agent Runtime Interpretation**: `miadi-code/miadi-agent/a2a/SPEC.md`
- **Status**: `a2a/STATUS.md`

### 🔗 [mcp-server/](./mcp-server/)
**MCP Server** — ✅ Active v2.1.0

105 tools across 17 categories giving AI assistants direct access to narrative memory, ceremonial rituals, three-perspective event analysis, and intelligent GitHub processing.

- **Master Spec**: `00-mcp-server-master.spec.md`
- **Status**: `STATUS.md` — tool-by-tool implementation status

### 🎧 [episode-099-review-loop/](./episode-099-review-loop/)
**Episode 099 Review Loop** — 🆕 RISE pack, implementation issue jgwill/Miadi#456

Plan perspective -> sectioned audio review -> Jerry reply -> revision/approval event -> later execution authorization. This pack upgrades `plan-to-episode-pipeline`, `miadi-agent`, A2A, and webhook routing with an explicit two-gate authority model.

- **Master Spec**: `00-episode-099-review-loop-master.spec.md`
- **Evidence Ledger**: `01-sessiondata-evidence-ledger.md`
- **Event Contract**: `02-event-contract-and-webhook-spine.spec.md`

### 🧭 [miadi-runtime-episode-099-functional-spaces/](./miadi-runtime-episode-099-functional-spaces/)
**Miadi Runtime Episode 099 Functional Spaces** — 🆕 RISE pack, implementation issue jgwill/Miadi#457

Functional-space map for implementing Jerry's Episode 099 plan inside `miadi-agent` / `miadi-runtime`: event intake, composition eventgen, perspective review packs, voice/channel adapters, human reply return, execution gates, and Herdr observability.

- **Master Spec**: `00-runtime-functional-spaces-master.spec.md`
- **Space Specs**: `spaces/`
- **Machine Map**: `fixtures/episode099-functional-space-map.json`

### 🌅 [pde/](./pde/)
**Prompt Decomposition Engine — the artifact and its lifecycle** — mixed: the folder, reader and consume route are ✅ built; the dispatch pack is 📋 PROPOSED

The `.pde/` tree itself — how a decomposition is shaped on disk, read back, validated and harvested — plus the dispatch pack that would let a decomposition be *asked for* rather than typed: a brief on disk, a seat, a ledger, and a callback that closes the loop.

- **Status (read this first)**: `STATUS.md` — three-tier, and the authority over every spec header in the folder
- **Dispatch Pack**: `00-pde-dispatch-master.rispec.md` → `01-pde-seat-dispatch` → `02-pde-callback-contract` → `03-miaco-upgrade-requirements`
- **The artifact**: `pde-filesystem-hierarchy`, `pde-meta-schema`, `pde-tree-reader`, `pde-consume-route`
- **Neighbours** (do not conflate): `miadi-code/pde/` owns the decomposition *engine*; `pde-web-ui/` owns the dashboard; `pde-orchestration-ceremony.rispec.md` sits above all three

---

## Root-Level Specifications

### Architecture & Methodology

| File | Purpose | Status |
|------|---------|--------|
| `Memory_Spiral_Architecture.spec.md` | Redis-backed spiral memory patterns | 📋 Specified |
| `Ceremony_Spiral_API.spec.md` | GitHub sync ceremonial meaning framework | 📋 Specified |
| `Storytelling_Integration.spec.md` | Story generation pipeline | ⚠️ Needs update |

### Implementation Progress

| File | Purpose | Status |
|------|---------|--------|
| `PHASES.spec.md` | Phased development roadmap | 📋 Reference |
| `Implementation_Summary.md` | Current implementation state | ⚠️ Needs update |
| `Phase5_UI_Implementation.md` | UI component status | ⚠️ Needs update |
| `Phase7_Status.md` | Latest phase status | ⚠️ Needs update |

### Legacy (To Be Reviewed)

| File | Purpose | Status |
|------|---------|--------|
| `Ava_Requirements/` | Original Ava requirements | 📦 Legacy |
| `Miadi_SpecLang_Draft_L1.md` | Initial spec draft | 📦 Legacy |
| `Miadi_SpecLang_Draft_L2.md` | Refined spec draft | 📦 Legacy |
| `RAG_Vector_Store.spec.md` | Vector store specification | 📋 Reference |

### 5. Articles System (NEW)
Article publishing with Four Directions visual theming, markdown scanning, and upload.
- `app/articles/page.tsx` — Grid view with direction-themed cards
- `app/articles/[slug]/page.tsx` — Full article rendering
- `app/articles/new/page.tsx` — Upload/compose new articles
- Spec: `/workspace/repos/jgwill/medicine-wheel/rispecs/article-publishing-pipeline.spec.md`

### 6. Medicine Wheel Integration (NEW)
Bridge between Miadi platform and medicine-wheel npm ecosystem.
- Direction-themed UI components (East/South/West/North)
- Ceremony-protocol awareness for agent sessions
- Narrative engine for beat management
- Spec: `/workspace/repos/jgwill/medicine-wheel/rispecs/narrative-medicine-wheel-bridge.spec.md`

---

## Priority Implementation Order

### 1. Live Story Monitor (NEW - Issue #110)
The flagship feature bringing together narrative transformation capabilities.
- Import specs from prototype
- Integrate with existing storytelling components
- Connect to workflow engine for real context

### 2. Cluster Search Completion
Missing specifications identified in `edgehub-ava/cluster-search/IMPLEMENTATION-ANALYSIS.md`:
- `05-key-content-viewer.spec.md` ✅ Added
- `06-helper-libraries.spec.md` ✅ Added
- `07-typescript-interfaces.spec.md` ✅ Added
- `08-dependencies-environment.spec.md` ✅ Added

### 3. Workflow Engine Fixes
Per `edgehub-ava/workflow-engine/STATUS.md`:
- Story generation needs complete redesign
- QSTASH integration never worked
- GitHub ETL and SMS integration are production-ready

### 4. Agent System Simplification
Per `edgehub-ava/agent-system/STATUS.md`:
- Current system over-engineered
- Consider single adaptive agent
- Remove automatic mode switching

---

## Integration with External Specifications

### From Medicine Wheel Package Ecosystem
Located at `/workspace/repos/jgwill/medicine-wheel/rispecs/`:
- `medicine-wheel.spec.md` — System overview (7 npm packages)
- `article-publishing-pipeline.spec.md` — Article publishing with Four Directions theming
- `narrative-medicine-wheel-bridge.spec.md` — Bridge pattern connecting Miadi with medicine-wheel packages
- `ceremony-protocol.spec.md` — Ceremony phase management
- `narrative-engine.spec.md` — Beat sequencing and arc validation
- `ui-components.spec.md` — DirectionCard, BeatTimeline, OcapBadge components

**Installed packages** (in Miadi `package.json`):
- `medicine-wheel-ontology-core` — Direction types, RelationalNode, Wilson alignment
- `medicine-wheel-ui-components` — Visual component reference for Four Directions theming
- `medicine-wheel-ceremony-protocol` — Ceremony phase transitions
- `medicine-wheel-narrative-engine` — Narrative beat management

### From IAIP (Indigenous-AI Collaborative Platform)
Located at `/src/IAIP/rispecs/`:
- `four-directions.spec.md` - Four Directions Knowledge Framework
- `ceremonial-technology.spec.md` - Ceremonial Technology Methodology
- `relational-science.spec.md` - Relational Science Model
- `continuous-companionship-architecture.spec.md` - Persistent AI relationships

These inform Miadi's ceremonial approach but are maintained separately.

### From STPB (Story-to-Beat Platform)
Located at `/src/STPB/rispecs/`:
- Wound tracker specifications
- NCP Story Studio specifications
- Lighthouse specifications

Potential integration point for Live Story Monitor.

---

## Using These Specifications

### For LLMs
1. Start with this README for orientation
2. Check STATUS.md files in each folder for current state
3. Read master specs (00-*.spec.md) for system overview
4. Implement following desired outcomes and structural dynamics

### For Developers
1. Check status before implementing
2. Focus on ✅ Working or 🆕 NEW features
3. Avoid ❌ Redesign Needed systems without discussion
4. Update specs when implementation diverges

### For Product Teams
1. Focus on Priority Implementation Order
2. Live Story Monitor is the flagship new feature
3. Cluster Search needs completion for core functionality

---

## RISE Framework Principles

All specifications follow:
- **Creative Orientation**: Focus on what users create, not problems solved
- **Structural Tension Dynamics**: Natural progression toward desired outcomes
- **Advancing Patterns**: Inevitable movement toward goals
- **Codebase Agnosticism**: Specs sufficient for re-implementation

See `edgehub-ava/README.md` for full RISE framework guidance.

---

**Last Updated**: 2026-06-30
**Maintainer**: RISE Framework Process
