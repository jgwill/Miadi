# CustomGPT Ceremonial Platform Initiative
**Workspace**: `workspace/customgpt-ceremonial-platform-20251111`
**Date**: November 11, 2025
**Status**: 🔄 Discovery Phase

---

## 🎯 Initiative Overview

This workspace documents the design and implementation of a CustomGPT Ceremonial Platform that will:

1. **Extend the Ceremony Spiral API** with session management and directional context
2. **Create a 30-operation OpenAPI specification** for comprehensive ceremonial workflow management
3. **Build CustomGPT integration** with infrastructure prompts, starter prompts, and custom actions
4. **Honor Indigenous research paradigms** throughout, following Shawn Wilson's relational accountability framework

### Core Principle
> *Knowledge is relational. Technology serves ceremony, not the other way around.*

---

## 📚 Workspace Documents

### Phase 1: Discovery & Analysis (Current)

1. **[01_INITIAL_ASSESSMENT.md](./01_INITIAL_ASSESSMENT.md)** ✅
   - Executive summary of initiative
   - Current state analysis
   - Critical questions needing clarification
   - Work plan and next steps

2. **[02_EXISTING_ENDPOINTS_ANALYSIS.md](./02_EXISTING_ENDPOINTS_ANALYSIS.md)** ✅
   - Detailed analysis of 11 existing endpoints
   - Data flow and type safety review
   - Gap analysis for expansion
   - Recommendations for 30-operation spec

3. **[03_CEREMONY_SESSION_FRAMEWORK.md](./03_CEREMONY_SESSION_FRAMEWORK.md)** 🔄 (Pending)
   - Clarify ceremony vs session relationship
   - Document session lifecycle
   - Define session-ceremony mapping
   - Identify session-level operations

4. **[04_FOUR_DIRECTIONS_FRAMEWORK.md](./04_FOUR_DIRECTIONS_FRAMEWORK.md)** 🔄 (Pending)
   - Define 4 directions + center (Ke)
   - Map to ceremonial phases
   - Identify directional operations
   - Document directional context routing

5. **[05_OPERATION_CATALOG.md](./05_OPERATION_CATALOG.md)** 🔄 (Pending)
   - Complete catalog of 30 operations
   - Organized by category
   - Request/response schemas
   - Authentication & permissions

### Phase 2: OpenAPI Specification

6. **[06_OPENAPI_SPEC_CEREMONIAL.yml](./06_OPENAPI_SPEC_CEREMONIAL.yml)** 🔄 (Pending)
   - Complete OpenAPI 3.1 specification
   - All 30 operations documented
   - Full request/response schemas
   - Authentication examples
   - Langfuse integration examples

### Phase 3: CustomGPT Configuration

7. **[07_CUSTOMGPT_INFRASTRUCTURE.md](./07_CUSTOMGPT_INFRASTRUCTURE.md)** 🔄 (Pending)
   - Infrastructure prompt for CustomGPT
   - System context and capabilities
   - Knowledge base overview
   - Interaction principles

8. **[08_CUSTOMGPT_STARTER_PROMPTS.md](./08_CUSTOMGPT_STARTER_PROMPTS.md)** 🔄 (Pending)
   - 5 starter prompts for users
   - Use case scenarios
   - Expected interactions
   - Response patterns

9. **[09_CUSTOMGPT_ACTIONS.md](./09_CUSTOMGPT_ACTIONS.md)** 🔄 (Pending)
   - Custom action configurations
   - OpenAPI integration
   - GitHub API actions
   - Langfuse API actions

### Phase 4: Implementation Guidance

10. **[10_IMPLEMENTATION_GUIDE.md](./10_IMPLEMENTATION_GUIDE.md)** 🔄 (Pending)
    - Step-by-step implementation
    - Code examples
    - Integration patterns
    - Testing strategies

---

## 🔍 Key Questions Awaiting Clarification

### 1. **Ceremony vs Session Relationship**
   - [ ] Is session a container for ceremonies?
   - [ ] Can ceremonies exist without sessions?
   - [ ] What's the session lifecycle?

### 2. **Four Directions + Center Framework**
   - [ ] Which Indigenous tradition provides the framework?
   - [ ] What does "Ke" represent?
   - [ ] How do directions map to ceremonial phases?
   - [ ] What operations belong in each direction?

### 3. **CustomGPT Specialization**
   - [ ] Which agent responsibilities (if any)?
   - [ ] Integration with GitHub/Langfuse scope?
   - [ ] Priority use cases?
   - [ ] Role-based differentiation?

---

## 📊 Current Progress

\`\`\`
Phase 1: Discovery & Analysis
├── [✅] Initial Assessment (COMPLETE)
├── [✅] Existing Endpoints Analysis (COMPLETE)
├── [⏳] Ceremony/Session Framework (PENDING USER INPUT)
├── [⏳] Four Directions Framework (PENDING USER INPUT)
└── [⏳] Operation Catalog (BLOCKED - waiting for frameworks)

Phase 2: OpenAPI Spec (BLOCKED - waiting for frameworks)
Phase 3: CustomGPT Config (BLOCKED - waiting for frameworks)
Phase 4: Implementation (BLOCKED - waiting for spec)
\`\`\`

---

## 🚨 PRE-LAUNCH STATUS

**READ THIS FIRST**: [README_CURRENT_STATUS.md](./README_CURRENT_STATUS.md)

Key Point: Docs #6-7 (Framework & Operations) are **⚠️ SPECULATIVE** and awaiting validation against actual IAIP/directions framework from local agent resource retrieval.

---

## 🏗️ Architecture Overview

\`\`\`
CustomGPT Ceremonial Platform
│
├─ Infrastructure Prompt
│  └─ Context, capabilities, principles
│
├─ Starter Prompts (5 templates)
│  ├─ Session creation & management
│  ├─ Ceremonial workflow guidance
│  ├─ Consensus facilitation
│  ├─ Structural tension analysis
│  └─ Archive & relationship exploration
│
├─ Custom Actions
│  ├─ Miadi Ceremony API (30 operations)
│  ├─ GitHub API (issues, PRs, commits)
│  └─ Langfuse API (prompts, traces, evals)
│
└─ Knowledge Base (20 files max)
   ├─ This workspace documentation
   ├─ Ceremony Spiral implementation guide
   ├─ Indigenous research paradigm guide
   ├─ Session management patterns
   ├─ Directional framework reference
   └─ CustomGPT usage examples
\`\`\`

---

## 📖 Indigenous Research Paradigm Framework

### Core Principles Being Integrated

**From Shawn Wilson's Research Methodology**:

1. **Relational Accountability**
   - Knowledge belongs to community, not individual
   - Ceremonies document relationships, not tasks
   - Consensus requires multiple perspectives

2. **Circular Time & Spiral Patterns**
   - 5-phase ceremonial cycle
   - 4-phase consensus workflow
   - Seven-generation preservation

3. **Two-Eyed Seeing**
   - Indigenous perspective required
   - Western perspective included
   - Both valued equally in consensus

4. **Community Sovereignty**
   - Communities define their ceremonies
   - Framework serves community values
   - Technology honors cultural protocols

### Integration Points in Platform

- ✅ Existing: Relational links, ceremony types, consensus phases
- ⏳ Needed: Session as relational container
- ⏳ Needed: Directional framework for roles/perspectives
- ⏳ Needed: Explicit paradigm documentation
- ⏳ Needed: Role definitions honoring Indigenous relationships

---

## 🚀 Getting Started (As Developer)

### For Reading Context
1. Start with [01_INITIAL_ASSESSMENT.md](./01_INITIAL_ASSESSMENT.md)
2. Review [02_EXISTING_ENDPOINTS_ANALYSIS.md](./02_EXISTING_ENDPOINTS_ANALYSIS.md)
3. Wait for user clarification on frameworks

### For Implementation (When Frameworks Defined)
1. Review the frameworks documents
2. Create operation catalog
3. Generate OpenAPI spec
4. Develop CustomGPT configurations
5. Create integration guide

### For Testing Integration
1. Deploy API endpoints
2. Configure CustomGPT with actions
3. Test with starter prompts
4. Verify GitHub/Langfuse integration

---

## 📝 Documentation Standards

All documents in this workspace follow:
- **Clear structure** with headers and sections
- **Type-safe examples** showing actual TypeScript/YAML
- **Links to related docs** for easy navigation
- **Status indicators** (✅ Complete, 🔄 In Progress, ⏳ Pending)
- **Actionable recommendations** not just descriptions

---

## 🔗 Related Resources

### In Main Codebase
- `app/api/ceremony/*` - Existing API endpoints
- `lib/ceremonial-spiral.ts` - Core ceremony logic
- `types/ceremony.ts` - Type definitions
- `CEREMONY_SPIRAL_SUMMARY.md` - Implementation overview

### Documentation Standards
- `/CLAUDE.md` - Development guidelines
- `/ACHIEVEMENTS.md` - Project history
- `/NARRATIVE_PRACTICES.md` - Narrative framework

### References
- Shawn Wilson's "Research is Ceremony" (provided in session context)
- Indigenous relational accountability principles
- RISE Framework (from system context)

---

## 💬 Next Steps Awaiting User Input

Please provide clarification on:

1. **Session Relationship**
   - How should sessions relate to ceremonies?
   - What lifecycle should sessions have?

2. **Four Directions Framework**
   - Which tradition (Haudenosaunee, Anishinaabe, Hawaiian, etc.)?
   - What does "Ke" represent?
   - How should they structure operations?

3. **CustomGPT Priorities**
   - Which use cases are most critical?
   - Any specific integrations needed first?
   - User personas for the GPT?

Once provided, we can move forward with:
- Defining all 30 operations
- Creating comprehensive OpenAPI spec
- Building CustomGPT configurations
- Preparing for implementation

---

**Created**: 2025-11-11 @ CustomGPT Ceremonial Platform Initiative
**Version**: 1.0 - Initial Discovery Phase
**Status**: 🟡 Awaiting User Clarification on Key Frameworks
