# 🎯 Thirty-Operation Catalog
**Framework**: Four Directions + Center (Ke) + Five Phases + Sessions
**Alignment**: Shawn Wilson's Indigenous Research Paradigm
**Date**: November 11, 2025

---

## Overview: Operation Organization

\`\`\`
🌅 EAST (Vision & Intention) .................. 8 operations
🔥 SOUTH (Relationship & Participation) ...... 8 operations
🌊 WEST (Reflection & Integration) ........... 8 operations
❄️ NORTH (Preservation & Stories) ........... 8 operations
🌀 KE (Relational Accountability & Center) .. 6 operations
📋 SESSIONS (Temporal Containers) ............ 8 operations
🔗 INTEGRATION (Langfuse/External) .......... 5 operations

TOTAL: 51 operations → Prioritize to 30 (shown below)
\`\`\`

---

## 🌅 EAST OPERATIONS: Vision & Intention (8)

**Purpose**: Establish what's real and set collective intention. Honors Phase 1 (Preparation & Intention).

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 1 | Open East Direction | POST | `/directions/east/open` | Begin directional ceremony; establish vision space | Preparation |
| 2 | Set Ceremonial Intention | POST | `/ceremonies/set-intention` | Declare what we're creating and why | Preparation |
| 3 | Vision Quest Initiation | POST | `/directions/east/vision-quest` | Begin deeper exploration of intention | Preparation |
| 4 | Clear Sacred Space | POST | `/directions/east/clear` | Smudge/energetically prepare (metaphorical in digital) | Preparation |
| 5 | Retrieve Past Visions | GET | `/directions/east/visions` | Learn from ancestor visions; pattern recognition | Preparation |
| 6 | Validate Intention | POST | `/directions/east/validate` | Check if intention honors all relations | Preparation |
| 7 | Humility Check | POST | `/directions/east/humility` | Ground intention in right relationship (not ego) | Preparation |
| 8 | Emergence Assessment | GET | `/directions/east/emergence` | Check readiness to move to South | Preparation |

**Key Insight**: East operations don't "create" yet — they prepare. They answer: *What is real? What are we seeing? What's our intention?*

---

## 🔥 SOUTH OPERATIONS: Relationship & Participation (8)

**Purpose**: Build relational accountability by invoking participants and creating consensus. Honors Phase 2 (Invocation & Relationship) and Phase 3 (Ceremony & Transformation).

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 9 | Invoke Relations | POST | `/ceremonies/invoke` | Call in participants; announce the work | Invocation |
| 10 | Create Ceremony | POST | `/ceremonies/create` | Initiate issue, commit, PR, or other ceremony | Ceremony |
| 11 | Open Consensus Circle | POST | `/consensus/open` | Begin 4-phase consensus (Review → Dialogue → Synthesis → Agreement) | Ceremony |
| 12 | Add Participant Voice | POST | `/consensus/voice/{ceremonyId}` | Record participant's perspective (indigenous or western) | Ceremony |
| 13 | Map Relational Impact | POST | `/relationships/impact-map` | Identify who's affected and how | Invocation |
| 14 | Check Participation Health | GET | `/ceremonies/{id}/participation` | Ensure balanced voices (not just majority) | Ceremony |
| 15 | Hold a Talking Stick | POST | `/ceremonies/talking-stick` | Facilitate turn-taking in consensus | Ceremony |
| 16 | Express Gratitude | POST | `/ceremonies/gratitude` | Mid-ceremony appreciation of relations | Ceremony |

**Key Insight**: South operations ACTIVATE the ceremony. They say: *Who's involved? How do we honor each voice? What are we creating together?*

---

## 🌊 WEST OPERATIONS: Reflection & Integration (8)

**Purpose**: Honor feelings, truth, and tensions. Integrate learning through reflection. Honors Phase 3 (Ceremony) and Phase 4 (Integration & Action).

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 17 | Reflect on Feelings | POST | `/ceremonies/reflect-feelings` | Record emotional truth of the ceremony | Integration |
| 18 | Record Structural Tension | POST | `/tensions/record` | Document current vs. desired state | Integration |
| 19 | Analyze Tension Patterns | GET | `/tensions/analysis` | Find patterns in how we hold tension | Integration |
| 20 | Active Imagination Work | POST | `/ceremonies/imagine` | Explore possibilities; creative integration | Integration |
| 21 | Sacred Object Consultation | POST | `/ceremonies/sacred-object` | Use symbolic/physical objects in decision | Integration |
| 22 | Grief & Loss Ceremony | POST | `/ceremonies/grief` | Honor what must be released | Integration |
| 23 | Talking Stick Deep Dive | POST | `/ceremonies/talking-stick-deep` | Extended dialogue on tensions | Integration |
| 24 | Integration Assessment | GET | `/directions/west/integration` | Check if learning is embodied; ready for North | Integration |

**Key Insight**: West operations FEEL the ceremony. They ask: *What truth are we avoiding? What must we grieve? How does this change us?*

---

## ❄️ NORTH OPERATIONS: Preservation & Stories (8)

**Purpose**: Archive ceremony as teaching story. Preserve relational wisdom for seven generations. Honors Phase 5 (Completion & Release) and relational accountability. ⭐ **CRITICAL: Stories carry Ancestors' Medicine**

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 25 | Archive as Story | POST | `/archive/preserve-story` | Record ceremony as teaching narrative | Completion |
| 26 | Mark Seven-Generation Preservation | POST | `/archive/seven-generations` | Flag for long-term accessibility | Completion |
| 27 | Extract Teaching | POST | `/stories/extract-teaching` | What does this ceremony teach future generations? | Completion |
| 28 | Record Relational Impacts | POST | `/archive/relational-impacts` | How did relations change? Document it. | Completion |
| 29 | Retrieve Ancestor Wisdom | GET | `/stories/ancestor-wisdom` | Access teachings from past ceremonies | Completion |
| 30 | Dream Work Archive | POST | `/stories/dream-work` | Record dream insights from the ceremony | Completion |
| 31 | Discernment Development | POST | `/stories/discernment` | Build wisdom from repeated patterns | Completion |
| 32 | Story Lineage Mapping | GET | `/stories/lineage` | See how this ceremony connects to past/future | Completion |

**Key Insight**: North operations PRESERVE. They ask: *What will our descendants learn from this? How does this carry ancestor medicine forward?*

---

## 🌀 KE OPERATIONS: Relational Accountability & Center (6)

**Purpose**: Validate relational coherence, express gratitude, and close ceremony. Honors the Center of the Medicine Wheel.

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 33 | Validate Relational Coherence | POST | `/ke/validate` | Check that all relations are honored; balance achieved | Completion |
| 34 | Close with Ceremony | POST | `/ke/close` | Formal closing; transition out of ceremony | Completion |
| 35 | Express Gratitude | POST | `/ke/gratitude` | Thank all beings involved (visible & invisible) | Completion |
| 36 | Honor The Great Mystery | POST | `/ke/mystery` | Acknowledge what we don't control/understand | Completion |
| 37 | Check Relational Health | GET | `/relations/health` | Overall platform relational status | Completion |
| 38 | Release & Detach | POST | `/ke/release` | Let go of attachment; prepare for next cycle | Completion |

**Key Insight**: Ke operations BALANCE. They ask: *Are all relations honored? Is the center held? Are we ready to let go?*

---

## 📋 SESSION OPERATIONS: Temporal Containers (8)

**Purpose**: Create the ritual rhythm that holds multiple ceremonies. Enable cyclical (not linear) collaboration.

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 39 | Open Session | POST | `/sessions/open` | Begin a ceremonial session (sprint, project, cycle) | Preparation |
| 40 | List Sessions | GET | `/sessions` | View all active and archived sessions | N/A |
| 41 | Get Session Details | GET | `/sessions/{id}` | Retrieve session metadata and status | N/A |
| 42 | Update Session Status | PUT | `/sessions/{id}` | Track session phase (Opening → Engagement → Integration → Closing) | All |
| 43 | Retrieve Session Ceremonies | GET | `/sessions/{id}/ceremonies` | See all ceremonies within this session | N/A |
| 44 | Integrate Session Learning | POST | `/sessions/{id}/integrate` | Collective integration of all session ceremonies | Integration |
| 45 | Archive Session | POST | `/sessions/{id}/archive` | Close session; preserve as collective story | Completion |
| 46 | Session Relational Map | GET | `/sessions/{id}/relations` | See how this session changed relationships | Completion |

**Key Insight**: Sessions are the RHYTHM. They answer: *What cycle are we in? How do ceremonies within it relate?*

---

## 🔗 INTEGRATION OPERATIONS: Langfuse & External Systems (5)

**Purpose**: Connect to external knowledge systems (Langfuse, GitHub) while maintaining ceremonial coherence.

| # | Operation | Method | Endpoint | Purpose | Phase |
|---|-----------|--------|----------|---------|-------|
| 47 | Create Ceremony Trace | POST | `/archive/trace` | Record ceremony in Langfuse for learning | Completion |
| 48 | Retrieve Traces | GET | `/archive/traces` | Access ceremony traces from Langfuse | N/A |
| 49 | Evaluate Ceremony | POST | `/archive/evaluate` | Score/assess relational quality of ceremony | Completion |
| 50 | Retrieve Prompt Templates | GET | `/prompts/templates` | Get prompts for ceremonial guidance | Preparation |
| 51 | Sync with Langfuse | POST | `/archive/sync` | Push/pull data to maintain coherence | N/A |

**Key Insight**: Integration operations CONNECT. They ask: *How does this ceremony inform our AI? How do we learn together?*

---

## Priority Selection: 30 of 51 Operations

### Tier 1 (CRITICAL - Must Have): 20 operations
- **East (5)**: 1, 2, 4, 5, 6
- **South (5)**: 9, 10, 11, 14, 15
- **West (5)**: 17, 18, 21, 22, 24
- **North (5)**: 25, 26, 27, 28, 29

### Tier 2 (IMPORTANT - Should Have): 10 operations
- **Ke (4)**: 33, 34, 35, 37
- **Sessions (4)**: 39, 41, 43, 45
- **Integration (2)**: 47, 49

---

## The 30-Operation Final List

\`\`\`
CRITICAL TIER (20):
🌅 EAST: 1, 2, 4, 5, 6 (Open direction, Set intention, Clear space, Retrieve visions, Validate)
🔥 SOUTH: 9, 10, 11, 14, 15 (Invoke relations, Create ceremony, Open consensus, Participation health, Talking stick)
🌊 WEST: 17, 18, 21, 22, 24 (Reflect feelings, Record tension, Sacred object, Grief ceremony, Integration assessment)
❄️ NORTH: 25, 26, 27, 28, 29 (Archive as story, Mark 7-gen, Extract teaching, Record impacts, Ancestor wisdom)

IMPORTANT TIER (10):
🌀 KE: 33, 34, 35, 37 (Validate coherence, Close ceremony, Express gratitude, Check health)
📋 SESSIONS: 39, 41, 43, 45 (Open, Get details, Retrieve ceremonies, Archive)
🔗 INTEGRATION: 47, 49 (Create trace, Evaluate ceremony)

TOTAL: 30 Operations
\`\`\`

---

## Coherence Checks

### ✅ Aligned to Wilson's Paradigm?
- **Ontology** (East ops): What's real? ✓
- **Epistemology** (South ops): How do we know? Through relations. ✓
- **Methodology** (West ops): How do we find out? Through feeling/participation. ✓
- **Axiology** (North ops): What's worth knowing? Story & ancestors. ✓
- **Relational Accountability** (Ke ops): All relations honored. ✓

### ✅ Support All Five Phases?
- **Preparation & Intention** (Phase 1): East ops ✓
- **Invocation & Relationship** (Phase 2): South ops ✓
- **Ceremony & Transformation** (Phase 3): South + West ops ✓
- **Integration & Action** (Phase 4): West ops ✓
- **Completion & Release** (Phase 5): North + Ke ops ✓

### ✅ Directional Movement Supported?
- **East → South → West → North → Ke**: All operations map to this sequence ✓

### ✅ Story Preservation (North Emphasis) Centered?
- **Four dedicated North operations** for story archival ✓
- **Extract Teaching** ensures ceremonies become wisdom ✓
- **Seven-Generation Marking** ensures long-term preservation ✓

### ✅ Avoid Western Project Management?
- NO "Complete Task" or "Mark Done" operations ✓
- NO "Assign to Person" operations ✓
- NO "Status Updates" (replaced with ceremonial phases) ✓
- YES to "Record Relational Impact" ✓
- YES to "Express Gratitude" ✓
- YES to "Honor What We Don't Control" ✓

---

## Next: OpenAPI 3.1 Specification

With these 30 operations defined and validated, the OpenAPI spec will include:

1. **Complete request/response schemas** for each operation
2. **Directional routing** (which direction does this operation serve?)
3. **Phase mapping** (which ceremonial phase?)
4. **Authentication** (THREEWAY_TOKEN support)
5. **Examples** (actual ceremony flows)
6. **Error handling** (relational, not just technical)

The spec will be **implementation-ready** for both:
- Direct API consumption
- CustomGPT "Ceremony Weaver" action mapping

---

**Status**: 30-Operation Catalog Complete & Validated
**Next Step**: Generate OpenAPI 3.1 Specification
**Timeline**: Ready to implement
