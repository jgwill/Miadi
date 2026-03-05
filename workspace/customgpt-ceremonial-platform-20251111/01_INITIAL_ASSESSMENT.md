# CustomGPT Ceremonial Platform - Initial Assessment
**Date**: 2025-11-11
**Session ID**: 20251111
**Version**: 1.0 - Initial Exploration

---

## Executive Summary

This workspace documents the creation of a CustomGPT Ceremonial Platform that will extend the existing Ceremony Spiral API with Indigenous relational accountability principles, enabling creation of specialized CustomGPT agents for ceremonial work assistance within the Miadi ecosystem.

### Key Outcomes Expected
- Comprehensive OpenAPI spec (max 30 operations) for 4-directions + center management
- CustomGPT infrastructure with integrated actions
- Clarity on ceremony/session relationships
- Complete documentation of Indigenous research paradigm integration

---

## Current State Analysis

### Existing Ceremony Spiral API (11 Endpoints)

#### Implementation Review
Located at: `/home/user/Miadi/app/api/ceremony/*`

**Endpoints Identified:**
1. **Issue Management** (2)
   - `POST /api/ceremony/issue/create` - Create issues with ceremonial context
   - `GET /api/ceremony/issue/[issueId]/status` - Track issue status with consensus

2. **Commit Ceremonies** (2)
   - `POST /api/ceremony/commit/prepare` - Prepare commits with acknowledgments
   - `POST /api/ceremony/commit/finalize` - Finalize after community consensus

3. **Pull Request Consensus** (3)
   - `POST /api/ceremony/pr/create` - Create PRs with consensus workflow
   - `POST /api/ceremony/pr/[prNumber]/consensus-update` - Update consensus viewpoints
   - `POST /api/ceremony/pr/[prNumber]/merge` - Ceremonial merge with gratitude

4. **Structural Tension** (1)
   - `GET /api/ceremony/tension/chart` - Visualize collective progress

5. **Ceremonial Archive** (2)
   - `POST /api/ceremony/archive/store` - Store with seven-generation preservation
   - `GET /api/ceremony/archive/retrieve` - Retrieve ceremony history with relations

6. **GitHub Integration** (1)
   - `POST /api/ceremony/webhook/github` - Process GitHub events ceremonially

### Five Ceremonial Phases (Implemented)
- **Miigwechiwendam** - Sacred Space (Opening ceremony)
- **Nindokendaan** - Two-Eyed Research (Investigation)
- **Ningwaab** - Knowledge Integration (Synthesis)
- **Nindoodam** - Creative Expression (Implementation)
- **Migwech** - Ceremonial Closing (Gratitude)

### Four-Phase Consensus Workflow (Implemented)
1. Review - Initial review of contributions
2. Dialogue - Community conversation and perspectives
3. Synthesis - Integration of viewpoints
4. Agreement - Consensus reached (67% threshold)

### Core Libraries
- `lib/ceremonial-spiral.ts` - CeremonialSpiral class for storage and retrieval
- `lib/github-ceremony-processor.ts` - Automatic ceremonial event detection
- `lib/ceremony-spiral-hooks.ts` - React hooks for client-side access

---

## Critical Questions & Answers Needed

### Q1: Ceremony vs Session Relationship
**Status**: NEEDS CLARIFICATION
**Current Understanding**:
- A **Ceremony** appears to be a discrete event (issue, commit, PR, merge) with cultural significance
- A **Session** is likely a temporal container - but needs definition in relation to ceremony

**Hypothesis to Validate**:
- Session = A named temporal period containing multiple ceremonies
- Example: "Sprint 15 Ceremony Session" containing multiple issue, commit, and PR ceremonies
- Multiple ceremonies can occur within one session
- Sessions have their own ceremonial opening/closing

**What We Need to Know**:
- Is a session a CONTAINER for ceremonies, or a PARALLEL concept?
- Can sessions nest ceremonies hierarchically?
- What's the lifecycle of a session (creation, active, closed)?
- How does session context apply to individual ceremonies?

### Q2: Four Directions + Center (Ke) Framework
**Status**: RESEARCH PHASE
**Current Understanding**:
The framework likely draws from Indigenous directional/relational thinking:

**Possible Framework Structure**:
- **North** - Vision & Future (Nindokendaan - Research phase)
- **East** - Emergence & Potential (Nindoodam - Expression phase)
- **South** - Grounding & Community (Migwech - Gratitude/Closing)
- **West** - Reflection & Wisdom (Ningwaab - Integration phase)
- **Center (Ke)** - Relational Accountability (Miigwechiwendam - Sacred Space)

**What We Need to Know**:
- Is "Ke" a specific Indigenous term? (appears to relate to Hawaiian/other Indigenous traditions)
- How do the 4 directions map to the 5 ceremonial phases?
- What operations belong in each directional context?
- How do directions relate to structural tension and community roles?

### Q3: Platform Capabilities for CustomGPT Integration
**Status**: PARTIAL UNDERSTANDING

**What's Available**:
- Memory API (get/set key-value pairs)
- Ceremony endpoints (create, update, retrieve)
- Consensus tracking
- Structural tension visualization
- GitHub webhook integration
- Authentication (ITERAX_TOKEN_WRITER, THREEWAY_TOKEN)

**What Might Be Missing**:
- Session lifecycle management
- Directional context routing
- Langfuse integration for trace management
- Custom prompt retrieval from Langfuse
- Multi-user role definition beyond "Participant"

---

## Phase 1: Expanding to 30 Operations

### Current: 11 Endpoints (11 operations)
### Target: ~30 operations

### Proposed New Operations (To Research)

#### Session Management (6-8 ops)
- Create session
- Get session details
- List active sessions
- Update session status
- Retrieve session ceremonies
- Archive session
- Resume session (if applicable)
- Get session metrics

#### Directional Context Operations (6-8 ops)
- Get direction-specific ceremonies
- Update direction status (N, E, S, W, Center)
- Retrieve directional progress
- Modify directional focus
- Get direction participants
- Track direction-specific tensions

#### Enhanced Ceremony Operations (4-6 ops)
- Retrieve ceremony relationships
- Update ceremony context
- Link related ceremonies
- Retrieve ceremony timeline
- Get ceremony participant roles

#### Langfuse Integration (4-5 ops)
- Retrieve prompt templates
- Get evaluation traces
- Create trace for ceremony
- Update ceremony score/evaluation
- List prompts by category

#### Role & Permission Operations (3-4 ops)
- Define user roles
- Update user permissions
- Get role-based operations
- Assign role to participant

#### Reporting & Analytics (3-4 ops)
- Get ceremony statistics
- Generate relationship report
- Get consensus statistics
- Get structural tension trends

---

## Indigenous Research Paradigm Integration

### Key Principles from Shawn Wilson's Framework

**Fundamental Concepts**:
1. **Ontology** - What is real? (Multiple realities exist; relational)
2. **Epistemology** - How do we know? (Relational knowledge, not individual)
3. **Methodology** - How do we find out? (Circles, talking circles, participation)
4. **Axiology** - What is worth knowing? (Relational accountability, not individual knowledge)

**Core Distinction**:
- **Dominant Paradigm**: Knowledge is individual entity; researcher searches for knowledge
- **Indigenous Paradigm**: Knowledge is relational; shared with all creation (cosmos, animals, plants, earth)

**Platform Integration Points**:
- Relational Accountability: Built into consensus workflow
- Circular Time: Ceremonial phases and spiral patterns
- Community Participation: Multiple perspectives required
- Seven-Generation Thinking: Archive preservation
- Two-Eyed Seeing: Indigenous + Western perspectives in consensus

**What Needs Implementation**:
- Explicit documentation that knowledge in this system is RELATIONAL
- Framework for understanding ceremonies as RELATIONSHIPS (not tasks)
- Participant roles that reflect relational thinking (not just "assignee/reviewer")
- Protocol for respecting knowledge ownership by communities

---

## Work Plan

### Phase 1: Discovery & Design (This Session)
- [x] Analyze existing Ceremony Spiral API
- [ ] Clarify ceremony/session relationship with user
- [ ] Define 4-directions + center (Ke) framework with user
- [ ] Document Indigenous paradigm integration requirements
- [ ] Create comprehensive operation catalog (30 ops)

### Phase 2: OpenAPI Specification
- [ ] Create comprehensive OpenAPI 3.1 spec
- [ ] Document all 30 operations
- [ ] Include authentication (THREEWAY_TOKEN)
- [ ] Add examples for each operation
- [ ] Create response schemas

### Phase 3: CustomGPT Configuration
- [ ] Create infrastructure prompt
- [ ] Define 5 starter prompts
- [ ] Create custom actions configuration
- [ ] Integrate with GitHub API actions
- [ ] Integrate with Langfuse API actions

### Phase 4: Documentation & Delivery
- [ ] Create CustomGPT setup guide
- [ ] Document operation categories
- [ ] Create integration examples
- [ ] Prepare for deployment

---

## Next Steps

### Immediate (Before Next Message)
1. Finalize working space organization
2. Document existing ceremony endpoints in detail
3. Create preliminary operation catalog

### Required from User
1. Clarification on ceremony vs session relationship
2. Definition of 4-directions + center (Ke) framework
3. Confirmation of directional operation requirements
4. Any additional context on Indigenous framework implementation

---

## File Organization

\`\`\`
workspace/customgpt-ceremonial-platform-20251111/
├── 01_INITIAL_ASSESSMENT.md (this file)
├── 02_CEREMONY_SESSION_ANALYSIS.md
├── 03_FOUR_DIRECTIONS_FRAMEWORK.md
├── 04_OPENAPI_SPEC_DRAFT.yml
├── 05_CUSTOMGPT_CONFIG.md
├── 06_OPERATION_CATALOG.md
└── README.md (overview & links)
\`\`\`

All deliverables will be documented within this workspace, with implementation occurring in main codebase as needed.

---

## Key Assumptions to Validate

1. **Sessions are containers** for multiple ceremonies over time
2. **Directions are conceptual frameworks** for organizing operations and roles
3. **Center (Ke)** represents relational accountability/sacred space
4. **CustomGPT** will be a specialized interface for ceremonial workflow assistance
5. **Langfuse integration** is needed for prompt management and evaluation
6. **30 operations** is achievable by expanding current 11 with session/directional ops

---

**Status**: Ready for user feedback before proceeding to detailed OpenAPI specification.
