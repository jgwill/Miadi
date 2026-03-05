# Terminology Browser Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the NCP terminology documentation browser.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Understanding of NCP vocabulary** through organized, accessible reference material.

### How They'll Know They've Achieved This

- They can quickly find definitions for any NCP term
- Concepts are organized by category
- Relationships between terms are visible
- Examples clarify abstract concepts

### What Makes This Valuable

Terminology is the foundation of structural understanding. Without shared vocabulary, discussion of narrative structure becomes imprecise.

---

## Structural Tension Dynamics

### Current Reality
Users encounter NCP terms (perspectives, dynamics, narrative functions) without clear definitions.

### Desired Outcome
Every term has a precise, accessible definition with context for application.

### Natural Progression
Browse → Find → Understand → Apply (in story context)

---

## Component Architecture

### File Location
`pages/Terminology.tsx`

### Route
`/docs/*`

---

## Layout Structure

\`\`\`
┌─────────────────────────────────────────────┐
│ NCP Terminology                             │
│ Reference guide for NCP v1.1 schema         │
├─────────────────────────────────────────────┤
│                                             │
│ ═══════ Perspectives ═══════                │
│                                             │
│ ┌──────────────┐ ┌──────────────┐          │
│ │ Objective    │ │ Main Char    │          │
│ │ Context:OS   │ │ Context:MC   │          │
│ │ POV: they    │ │ POV: i       │          │
│ └──────────────┘ └──────────────┘          │
│ ┌──────────────┐ ┌──────────────┐          │
│ │ Influence    │ │ Relationship │          │
│ │ POV: you     │ │ POV: we      │          │
│ └──────────────┘ └──────────────┘          │
│                                             │
│ ═══════ Dynamics ════════                   │
│                                             │
│ ┌────────┐ ┌────────┐ ┌────────┐           │
│ │Resolve │ │Growth  │ │Approach│           │
│ └────────┘ └────────┘ └────────┘           │
│ ┌────────┐ ┌────────┐ ┌────────┐           │
│ │Style   │ │Limit   │ │Driver  │           │
│ └────────┘ └────────┘ └────────┘           │
│                                             │
│ ═══════ Narrative Functions ═══════         │
│                                             │
│ ┌─────────────────────────────────────────┐│
│ │ About Narrative Functions               ││
│ │ (Explanatory text block)                ││
│ │                                         ││
│ │ Examples: Obtaining, Becoming...        ││
│ │ See full schema for complete list       ││
│ └─────────────────────────────────────────┘│
└─────────────────────────────────────────────┘
\`\`\`

---

## Feature Specifications

### 1. Header Section

**Elements**:
- Title: "NCP Terminology" (h1)
- Subtitle: "Reference guide for the Narrative Context Protocol v1.1 schema."

**Styling**:
\`\`\`css
text-3xl font-bold text-white mb-4
text-slate-400 text-lg
\`\`\`

---

### 2. Perspectives Section

**Data Source**: `PERSPECTIVES_LIST` from constants

\`\`\`typescript
const PERSPECTIVES_LIST = [
  { appreciation: "Objective Story Throughline", context: "Objective Story", pov: "they" },
  { appreciation: "Main Character Throughline", context: "Main Character", pov: "i" },
  { appreciation: "Influence Character Throughline", context: "Influence Character", pov: "you" },
  { appreciation: "Relationship Story Throughline", context: "Relationship Story", pov: "we" }
];
\`\`\`

**Card Elements**:
- Title: `p.appreciation`
- Context badge: `Context: ${p.context}` (gray background)
- POV badge: `POV: ${p.pov}` (indigo, bordered)

**Layout**:
\`\`\`css
grid grid-cols-1 md:grid-cols-2 gap-4
\`\`\`

**Card Styling**:
\`\`\`css
bg-slate-900 border border-slate-800 p-6 rounded-xl
\`\`\`

**Badge Styling**:
\`\`\`css
/* Context badge */
bg-slate-800 text-slate-400 px-2 py-1 rounded text-xs

/* POV badge */
bg-indigo-900/30 text-indigo-400 px-2 py-1 rounded border border-indigo-900/50 text-xs
\`\`\`

---

### 3. Dynamics Section

**Data Source**: `DYNAMICS_LIST` from constants

\`\`\`typescript
const DYNAMICS_LIST = [
  "Main Character Resolve", 
  "Main Character Growth", 
  "Main Character Approach", 
  "Problem-Solving Style", 
  "Story Limit", 
  "Story Driver", 
  "Story Outcome", 
  "Story Judgment"
];
\`\`\`

**Layout**:
\`\`\`css
grid grid-cols-2 md:grid-cols-3 gap-3
\`\`\`

**Item Styling**:
\`\`\`css
bg-slate-900/50 border border-slate-800 p-4 rounded-lg 
text-sm text-slate-300 hover:text-white transition-colors cursor-default
\`\`\`

---

### 4. Narrative Functions Section

**Type**: Explanatory info block (not a list)

**Content**:
\`\`\`
Narrative Functions are the engines of conflict. 
A narrative function is a process that shapes the story's meaning.

Examples: Obtaining, Becoming, Future, Past, Faith, Disbelief, Logic, Feeling

See full schema definition for complete Enum list (Universe, Physics, Psychology, Mind...).
\`\`\`

**Styling**:
\`\`\`css
/* Container */
bg-slate-900 rounded-xl p-8 border border-slate-800

/* Title */
text-xl font-bold text-cyan-400 mb-4

/* Body */
text-slate-400 mb-4 leading-relaxed

/* Inline examples */
font-mono text-slate-300

/* Schema reference */
p-4 bg-slate-950 rounded-lg border border-slate-800 text-sm font-mono text-slate-500
\`\`\`

---

## Section Headers

**Styling**:
\`\`\`css
/* Perspectives */
text-xl font-bold text-indigo-400 mb-6 border-b border-slate-800 pb-2

/* Dynamics */
text-xl font-bold text-pink-400 mb-6 border-b border-slate-800 pb-2

/* Narrative Functions */
text-xl font-bold text-cyan-400 mb-4
\`\`\`

---

## Page Layout

**Container**:
\`\`\`css
h-full overflow-y-auto bg-slate-950 p-8 custom-scrollbar
\`\`\`

**Content**:
\`\`\`css
max-w-4xl mx-auto space-y-12
\`\`\`

---

## Future Enhancements (Phase 2)

- Searchable terminology with autocomplete
- Expandable sections with detailed definitions
- Links to story examples demonstrating each term
- Interactive relationship diagrams
- Custom terminology mapping for other frameworks (Hero's Journey, Save the Cat!)

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to understand what "Dynamics" means in NCP.

**Current Reality**: They see the term in their story data but don't know what it represents.

**Natural Progression**:
1. User navigates to `/docs`
2. Scrolls to Dynamics section
3. Sees the eight dynamics listed
4. Understands these are binary choices about story direction
5. Returns to story studio with clearer understanding

**Resolution**: Term has concrete meaning for future application.

**Supporting Features**: Organized sections, clear labels, contextual examples

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the terminology browser adequately?**

This spec provides:
1. Complete data sources
2. Layout structure for all sections
3. Styling patterns
4. Content for each area
5. Future enhancement roadmap

The terminology browser succeeds when users can **find definitions quickly** and **understand concepts in context**.

---

## Related Specifications

- [app.spec.md](./app.spec.md) - Routing context
- [ncp-schema.spec.md](./ncp-schema.spec.md) - Full enum definitions
- [home-page.spec.md](./home-page.spec.md) - Navigation entry point
