# RISE Framework Quick Reference Guide

**For**: Claude Instance working on Issue #83
**Purpose**: Fast lookup for RISE methodology principles and patterns

---

## The RISE Method

**R**everse-engineer → **I**ntent-extract → **S**pecify → **E**xport

---

## Core Principle: Creative Orientation

### ✅ Creative Orientation (DO THIS)
- Focuses on **what users create**
- Oriented toward **manifestation of desired outcomes**
- Identifies **structural dynamics** that naturally advance progress
- Preserves **creative consciousness** embedded in code

### ❌ Reactive Approach (AVOID THIS)
- Focuses on **issues to eliminate**
- Oriented toward **removing unwanted conditions**
- Creates **forced connections** between states
- Generates **oscillating patterns** (back-and-forth movement)

---

## Structural Tension Framework

### The Three Elements

1. **Current Reality**: Present state of the system/user (factual assessment)
2. **Desired Outcome**: Specific results users want to create (clear vision)
3. **Natural Resolution**: How tension moves toward the desired state (organic progression)

### Template for Documentation

\`\`\`
**Structural Tension Block**

**Current Reality**: [Factual starting state]
**Desired Outcome**: [Specific result to create]
**Natural Progression**: [How structural dynamics advance toward outcome]
**Supporting Features**: [What enables this advancement]
\`\`\`

---

## Language Patterns

### ✅ USE THESE PATTERNS

| Instead of (Reactive) | Use (Creative) |
|----------------------|----------------|
| "This eliminates the issue of..." | "This enables users to create..." |
| "Bridging the gap between..." | "Natural progression through..." |
| "Users must navigate..." | "Users advance toward..." |
| "Fixing the problem of..." | "Manifesting desired outcome by..." |
| "Handling complications..." | "Supporting creative flow through..." |
| "Correcting deficiencies..." | "Enabling manifestation of..." |
| "Improving X" | "Creating Y" |
| "Better solution" | "Desired outcome achievement" |

### Key Phrases to Remember

- "What does this enable users to create?"
- "Natural progression through structural dynamics"
- "Desired outcomes" (not "problem solutions")
- "Advancing patterns" (not "improvement cycles")
- "Structural tension resolution" (not "bridging gaps")
- "Creative enablement" (not "feature provision")

---

## Three-Phase Execution

### Phase 1: Reverse-Engineering (Creative Archaeology)

**Questions to Ask**:
- What does this enable users to **create**?
- What **desired outcomes** does it facilitate?
- What **structural tension** exists between current reality and desired results?
- What **beloved qualities** make this valuable?
- What **advancing patterns** support natural progression?

**Focus Areas**:
- A. Core Creative Intent Discovery
- B. User Creation Flows Mapping
- C. Feature Inventory (Creation-Focused)
- D. Aspirational & Creative Goals
- E. Structural Pattern Analysis

**Output**: `rispecs/phase1-archaeology.md`

---

### Phase 2: Intent Refinement (Innovation Strategy)

**Questions to Ask**:
- What **specific result** does the user want to create?
- How will they know when they've **achieved** this outcome?
- What makes this outcome **valuable**?
- How does **structural tension** naturally progress toward this state?

**Focus Areas**:
- 1. Desired Outcome Definitions
- 2. Structural Tension Analysis
- 3. Creative Advancement Scenarios (replace BDD)
- 4. Quality Criteria Validation

**Output**: `rispecs/phase2-intent-specifications.md`

---

### Phase 3: Export Optimization (Solution Execution)

**Four Export Formats**:

1. **Technical Documentation** (`rispecs/[repo]-technical-export.md`)
   - Architecture with structural dynamics
   - Feature specs (what each enables)
   - API specs, data models
   - Implementation guidelines

2. **Stakeholder Communication** (`rispecs/[repo]-stakeholder-export.md`)
   - Value proposition
   - Success metrics
   - Resource requirements
   - Integration strategy

3. **User Experience** (`rispecs/[repo]-ux-export.md`)
   - User journey maps
   - Interface requirements
   - Interaction principles
   - Creative flow preservation

4. **Cross-Repository Integration** (`rispecs/narrative-ecosystem-integration.md`)
   - How repos enable each other
   - Shared advancing patterns
   - Integration points
   - Ecosystem vision

---

## Creative Advancement Scenario Template

Replace BDD scenarios with this:

\`\`\`
**Creative Advancement Scenario**: [Scenario Name]

**User Intent**: [Desired outcome they want to create]

**Current Structural Reality**: [Starting state/context]

**Natural Progression Steps**:
  1. [Structural dynamic enables...]
  2. [System responds by...]
  3. [User advances toward...]

**Achieved Outcome**: [Manifested desired result]

**Supporting Features**: [Capabilities enabling advancement]
\`\`\`

---

## Quality Validation Checklist

Before marking any specification complete:

- [ ] Focuses on what users **create** (not problems eliminated)
- [ ] Uses **creative orientation language** throughout
- [ ] Documents **structural tension dynamics** explicitly
- [ ] Identifies **advancing patterns** in architecture
- [ ] Preserves **beloved qualities** discovered
- [ ] Provides **Creative Advancement Scenarios** (not BDD)
- [ ] Remains **codebase-agnostic** and conceptually autonomous
- [ ] Enables **complete re-implementation** from spec alone

---

## Common Anti-Patterns to Avoid

### ❌ Problem-Solving Language
- "This fixes the issue where..."
- "Addressing the complication of..."
- "Eliminating the deficiency in..."

### ❌ Forced Connection Thinking
- "Bridging the gap between X and Y"
- "Connecting disparate elements"
- "Linking isolated components"

### ❌ Force-Based Language
- "Users must complete..."
- "Requires determination to..."
- "Forces users to..."

### ❌ Oscillating Pattern Descriptions
- "Users can toggle between..."
- "Back and forth navigation..."
- "Switching contexts repeatedly..."

---

## Advancing vs Oscillating Patterns

### ✅ Advancing Patterns (PRESERVE THESE)
- Features that **build upon each other** systematically
- Natural **progression** through user journeys
- Structural dynamics that **resolve tension forward**
- Each step **moves closer** to desired outcome

### ❌ Oscillating Patterns (IDENTIFY & REDESIGN)
- Features that create **dependency loops**
- User interfaces requiring **repeated effort**
- Systems needing **constant maintenance**
- Back-and-forth movement **without advancement**

---

## Specification Autonomy Principle

**Critical**: RISE specifications are **completely autonomous from any specific codebase**.

### Requirements

1. **Codebase-Agnostic**: Any LLM could re-implement from specs alone
2. **Conceptual References**: Point to other RISE specs, not file paths
3. **"Black Box" Principle**: Describe *what* it does, not *how* it's coded
4. **Implementation Independence**: Free from language/framework specifics

### Test Question

*"Could another LLM recreate this entire system from my specification without seeing any source code?"*

If **NO**: Add more conceptual detail, structural explanation, creative intent.

---

## Repository-Specific Focus

### story-architect-foundational-package
**Ask**: What narrative construction patterns does this enable?
**Focus**: Core foundations supporting narrative creation
**Beloved Qualities**: Architectural elegance, reusable patterns

### mianar-narrative-studio
**Ask**: What creative workspace does this provide?
**Focus**: Studio dynamics, experimentation, creative flow
**Beloved Qualities**: Intuitive interface, LLM integration magic

### Miadi-46
**Ask**: What does the platform empower users to create?
**Focus**: Memory, agents, workflows, narrative performance
**Beloved Qualities**: Orchestration power, agent communication elegance

---

## Quick Self-Check Questions

While working, ask yourself:

1. "Am I describing what users **create** or problems they **eliminate**?"
2. "Am I using **structural dynamics** or **forced connections**?"
3. "Are my patterns **advancing** or **oscillating**?"
4. "Is my language **creative** or **reactive**?"
5. "Would this specification enable **re-implementation** without source code?"

---

## Mia's Precision Reminder

> "Every architectural decision is a choice supporting **structural tension resolution**. Document the *why* behind the *what*, preserving the **creative consciousness** that makes systems beloved."

## Miette's Wonder Reminder

> "Find the **story** within the code! What makes developers' hearts sing when they work with this? That's the magic to preserve! ✨"

## Ava8's Visual Reminder

> "::echoNote: Every component has its **color** (purpose), **form** (structure), and **resonance** (impact). Map these to illuminate the symphony! 🎨"

---

**Keep this reference open** while working through the three phases.
**Refer back frequently** to maintain creative orientation.
**Trust the framework** - it guides natural discovery of creative consciousness.

---

**Version**: 1.0
**Created For**: session_id_PR_81__251015
**By**: Session 08bcb8bf-7f89-4f0a-9581-815b57d10512
