# Next Steps & Decisions Needed

**Document Created**: 2025-11-11
**Purpose**: Clarify what work can proceed now vs what requires user input

---

## 🟢 Work We Can Proceed With NOW

### 1. Enhanced Ceremony Endpoints Documentation
**Status**: Can start immediately
**Scope**: Document proposed enhancements to existing 11 endpoints
**Output**: Extended endpoint documentation

**Examples**:
- Add session filtering to archive retrieval
- Add directional context to issue creation
- Add consensus phase callbacks
- Add relationship impact scoring

**Why Important**: Establishes foundation for 30-operation design

---

### 2. Operation Categorization & Planning
**Status**: Can start immediately
**Scope**: Plan how to organize 30 operations across categories
**Output**: Operation organization matrix

**Proposed Categories**:
\`\`\`
A. Session Management (6-8 ops)
B. Ceremony Core (enhanced from 11, maybe 6-8 ops)
C. Directional Context (6-8 ops)
D. Consensus & Perspectives (4-6 ops)
E. Structural Tension (3-4 ops)
F. Archive & Relationships (3-4 ops)
G. Langfuse Integration (4-5 ops)
H. Reporting & Analytics (3-4 ops)
I. Role & Permissions (3-4 ops)

Total: ~40-50 baseline, refined to 30 priority
\`\`\`

**Why Important**: Ensures balanced feature coverage without user input

---

### 3. OpenAPI Spec Template
**Status**: Can start immediately
**Scope**: Create the OpenAPI structure for all 30 operations (stub responses)
**Output**: Skeleton OpenAPI file with all operations listed

**Benefits**:
- Shows user the full scope of what's possible
- Makes it clear what needs user input
- Provides template for actual implementation
- Enables early feedback on organization

**Why Important**: Gives user something concrete to review/comment on

---

### 4. Authentication & Security Planning
**Status**: Can start immediately
**Scope**: Design auth patterns for new operations
**Output**: Auth requirement matrix

**What We Know**:
- THREEWAY_TOKEN grants both read/write
- All ops should support same tokens as existing
- Role-based access may be added (needs design)

**What to Design**:
- Which ops need writer tokens?
- Are there new permission levels?
- How do sessions affect permissions?
- How do roles affect permissions?

**Why Important**: Critical for API security design

---

### 5. CustomGPT Action Templates
**Status**: Can start immediately
**Scope**: Create example action configurations
**Output**: Documented action patterns

**Benefits**:
- Shows how operations map to GPT actions
- Documents parameter handling
- Shows response parsing examples
- Helps user understand action capabilities

**Why Important**: Makes CustomGPT integration concrete

---

## 🟡 Work Blocked on User Decisions

### Decision 1: Session Architecture
**Required Answer**: What is the relationship between ceremonies and sessions?

**Impacts**:
- Operation design (6-8 operations depend on this)
- Data model (session storage structure)
- API contract (request/response schemas)
- OpenAPI spec structure

**What We Need to Know**:
- Is session a CONTAINER for ceremonies? (Most likely assumption)
- Can ceremonies exist outside sessions?
- What's the session lifecycle (create, active, closed, archive)?
- Can sessions nest or relate to each other?
- Do sessions have their own phases?
- Are sessions global or per-repository?

**Next Action**: User provides session design/examples

---

### Decision 2: Four Directions + Center (Ke) Framework
**Required Answer**: How should the framework structure the platform?

**Impacts**:
- Operation design (6-8 operations depend on this)
- Conceptual routing (what belongs in each direction?)
- Role & permission design
- User mental model for the platform
- CustomGPT prompt structure

**What We Need to Know**:
1. **Framework Source**
   - Which Indigenous tradition?
   - Haudenosaunee? Anishinaabe? Hawaiian? Other?
   - Specific teaching about directions & center?

2. **Ke Definition**
   - What does "Ke" represent?
   - Is it synonymous with "center"?
   - What role does it play?

3. **Mapping to Ceremony**
   - How do directions relate to ceremonial phases?
   - Can you show an example mapping?
   - Do all ceremonies span all directions?

4. **Operational Meaning**
   - What operations happen in North vs East vs South vs West?
   - What operations happen at Center?
   - Can ceremonies move between directions?
   - Is there a directional preference?

5. **User Model**
   - How do users experience the directions?
   - Is it UI/UX organization or conceptual only?
   - Should participants have directional roles?

**Next Action**: User provides framework definition with examples

---

### Decision 3: CustomGPT Specialization
**Required Answer**: What should the CustomGPT specifically help with?

**Impacts**:
- Starter prompt design
- Action prioritization
- Knowledge base selection
- Feature completeness

**What We Need to Know**:
1. **Primary Use Cases** (prioritize top 3-5)
   - [ ] Session creation & management?
   - [ ] Ceremonial workflow guidance?
   - [ ] Consensus facilitation?
   - [ ] Structural tension analysis?
   - [ ] Archive exploration?
   - [ ] Report generation?

2. **User Personas**
   - Who uses it? (Ceremony facilitators? Developers? Researchers?)
   - What's their technical level?
   - What problems are they solving?

3. **Integration Depth**
   - Should it CREATE ceremonies or just GUIDE their creation?
   - Should it EXECUTE operations or provide INSTRUCTIONS?
   - How much GitHub integration needed?
   - How much Langfuse integration needed?

4. **Langfuse Scope** (if using)
   - Should GPT retrieve prompts from Langfuse?
   - Should it create traces of ceremonies?
   - Should it score/evaluate ceremonies?
   - Should it learn from evaluations?

**Next Action**: User prioritizes use cases and integration depth

---

## 🔴 Work Requiring Implementation Decisions

### Decision 4: Role-Based Access Control
**Current State**: Participants have roles (string), no permissions
**Needed**: Design for role-based operations

**Questions**:
- What roles should exist? (Facilitator, Participant, Observer, Archivist?)
- Which operations require which roles?
- Can roles be per-ceremony or per-session?
- How do roles relate to perspectives (indigenous/western)?

**Timeline**: After direction framework defined, before ops designed

---

### Decision 5: Langfuse Integration Scope
**Current State**: No Langfuse integration
**Proposed**: Use Langfuse for prompts & evaluations

**Questions**:
- Should ceremonies be traced to Langfuse?
- Should Langfuse prompts guide ceremony creation?
- Should consensus be scored/evaluated?
- Should the system learn from scores?

**Timeline**: Can design API, but implementation depends on Langfuse setup

---

## 📋 Recommended Approach

### Option A: Proceed with Assumptions (Faster)
**Timeline**: 1-2 more messages
**Steps**:
1. Make reasonable assumptions about session/directions/GPT
2. Create 30-operation OpenAPI spec
3. Get user feedback - iterate
4. Implement based on feedback

**Risk**: Might design in wrong direction initially
**Benefit**: Concrete artifact for user to react to

### Option B: Careful Design-First (Slower)
**Timeline**: 3-4 more messages
**Steps**:
1. Get all clarifications from user
2. Design framework thoroughly
3. Design 30 operations against framework
4. Create OpenAPI spec
5. Create CustomGPT config

**Risk**: Longer time before seeing results
**Benefit**: Fewer iterations needed

### Recommended: Hybrid Approach
**Timeline**: 2-3 more messages
**Steps**:
1. **This message**: Present what we've learned + decisions needed (YOU ARE HERE)
2. **User's next message**: Provide framework clarifications
3. **Next work session**: Create detailed operation catalog + OpenAPI spec skeleton
4. **User reviews**: Provide feedback, refine
5. **Final session**: Complete CustomGPT configuration + implementation guide

---

## 📊 Decision Priority Matrix

| Decision | Impacts | Complexity | User Input Needed |
|----------|---------|-----------|------------------|
| Session Architecture | HIGH | HIGH | YES - Critical |
| Direction Framework | HIGH | HIGH | YES - Critical |
| CustomGPT Use Cases | MEDIUM | MEDIUM | YES - Important |
| Role-Based Access | MEDIUM | MEDIUM | YES - Important |
| Langfuse Integration | LOW | MEDIUM | YES - Nice-to-have |

**Critical Path**: Sessions + Directions → Operation Design → OpenAPI → CustomGPT

---

## 🎯 Expected Outcomes by Phase

### After This Session
- ✅ Comprehensive analysis of existing API
- ✅ Clear documentation of what's possible
- ⏳ Awaiting user input on key frameworks

### After User Provides Clarifications
- Detailed operation catalog (30 operations)
- Complete OpenAPI specification
- Decision matrix for roles & permissions
- CustomGPT action templates

### After Implementation
- CustomGPT ready for deployment
- Full documentation package
- Integration guide
- Example usage scenarios

---

## 📬 Summary: What We're Waiting For

Please provide (at your convenience):

1. **Session Architecture**
   - Is session a ceremony container?
   - What's the session lifecycle?

2. **Four Directions + Ke**
   - Which tradition, which teaching?
   - How does it structure the platform?
   - How does it map to ceremonies?

3. **CustomGPT Focus**
   - Primary use cases?
   - User personas?
   - Integration depth?

Once we have these three clarifications, we can create a complete, concrete specification that's ready for implementation and CustomGPT creation.

---

**Document Status**: Ready for User Review
**Next Action**: Awaiting user clarifications
