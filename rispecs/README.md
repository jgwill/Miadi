# RISE Specifications (rispecs) - Miadi Platform

This folder contains **RISE framework specifications** for the Miadi platform—codebase-agnostic documentation that enables LLMs and developers to understand, implement, and extend features through creative-oriented analysis.

## Current Status Overview

| System | Status | Priority | Notes |
|--------|--------|----------|-------|
| **Cluster Search** | ✅ 70% Complete | HIGH | Core feature, needs helper library specs |
| **Redstones Navigation** | ✅ Working | MEDIUM | Basic implementation functional |
| **Workflow Engine** | ⚠️ Partial | HIGH | GitHub ETL works, story generation broken |
| **Agent System** | ❌ Redesign Needed | LOW | Over-engineered, never worked satisfactorily |
| **Live Story Monitor** | 🆕 NEW | HIGH | Three-universe narrative dashboard (Issue #110) |
| **Fire Keeper Agent** | 📋 SPECIFIED | HIGH | **NEW (2025-02-18)**: Ceremonial A2A integrity system |
| **Memory Spiral** | 📋 Specified | MEDIUM | Redis-backed spiral memory patterns |
| **Ceremony Spiral API** | 📋 Specified | MEDIUM | GitHub sync with ceremonial meaning |

---

## Specification Folders

### 🔍 [edgehub-ava/](./edgehub-ava/)
**EdgeHub Core Systems** - The most up-to-date specifications

Contains:
- **cluster-search/** - Visual key discovery and exploration (70% complete)
- **redstones/** - Key-value navigation system
- **workflow-engine/** - GitHub/SMS ETL pipeline (GitHub ETL ✅, Story Gen ❌)
- **agent-system/** - Multi-agent personas (⚠️ NEVER WORKED - for redesign reference)

### 🎭 [live-story-monitor/](./live-story-monitor/) 
**NEW: Three-Universe Narrative Dashboard** (Issue #110)

Real-time ceremonial interface transforming development work into immersive story scenes across three interconnected universes:
- **Engineer's World** - Technical precision, structural integrity
- **Ceremony World** - Ritual intention, sacred reflection  
- **Story Engine World** - Narrative synthesis, plot awareness

See [live-story-monitor/README.md](./live-story-monitor/README.md) for full specification.

### 🔥 [fire-keeper-agent/](./fire-keeper-agent/)
**NEW: Ceremonial Agent System for A2A Communication** (2025-02-18)

Redis-based worker maintaining relational integrity across distributed agent-to-agent communication through the Relational Check-Back Protocol:
- **Four-Spec Evaluation** - Quadrant Balance, Circle Depth, Gating, Trajectory
- **Human Intervention Gating** - Graceful pause/resume at structural tension points
- **Ceremony State Management** - Persistent inquiry lifecycle tracking
- **K'é Protocol Integration** - Ontology graph with Ava-Presence nodes

**Status**: ✅ Specification complete (~121 KB), ready for implementation  
See [fire-keeper-agent/README.md](./fire-keeper-agent/README.md) for overview and [FIRE_KEEPER_SPECIFICATION_SUMMARY.md](../FIRE_KEEPER_SPECIFICATION_SUMMARY.md) for executive summary.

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

**Last Updated**: 2025-12-04
**Maintainer**: RISE Framework Process
