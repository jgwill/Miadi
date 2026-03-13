# RISE Specification: Structural Thinking as Interactive Protocol

## Status: 📋 PROPOSED

**Version**: 0.1.0
**Module**: `@miadi/pde-question-engine` extension
**Last Updated**: 2026-03-07
**Parent Issue**: jgwill/Miadi#193 (`@miadi/pde-question-engine`)
**Related Issue**: jgwill/Miadi#161 (miadi-code)
**Parent Spec**: [pde-structural-thinking-automation.rispec.md](./pde-structural-thinking-automation.rispec.md)
**PDE Reference**: `962db7cb-0933-4c4a-b7e4-b9fea283407d`

---

## R — Reverse Engineering

### Current State

The `pde-structural-thinking-automation.rispec.md` specifies server-side automation of the four question types. Separately, jgwill/Miadi#193 specifies `@miadi/pde-question-engine` as a shared package implementing those question types with SCCP mapping.

Neither addresses the **interactive annotation protocol** — where a human edits the AI-generated questions in-line and the system learns from the corrections.

### What happened (observed use case)

During the Mino-Miigwewin naming session (PDE `962db7cb`), the following workflow occurred:

1. **AI generated structural thinking questions** — four types (information, clarification, implication, discrepancy) applied to a PDE-decomposed prompt
2. **AI appended them to a `.md` file** in the template format:
   \`\`\`xml
   <pde>
     <structuralThinking>
       <informationQuestion>...</informationQuestion>
       <clarificationQuestion>...</clarificationQuestion>
       <implicationQuestion>...</implicationQuestion>
       <discrepencyQuestion>...</discrepencyQuestion>
     </structuralThinking>
   </pde>
   \`\`\`
3. **Human annotated the questions in-line** — adding `*` bullet responses directly under each question
4. **Human corrections revealed structural insights the AI missed:**
   - An information question was flagged as "too complex or vague... or malformed"
   - Medicine Wheel positioning was corrected from "SOUTH" to "~5:30" (EAST-SOUTH boundary)
   - The "kinship web" term was flagged as potential semantic extraction of an Indigenous concept
   - Implication responses pointed to RISE framework evolution (spec lifecycle phases)
5. **AI read the diff**, absorbed corrections, and executed high-confidence actions informed by the human's annotations

### Value observed

The human reported: "it was really valuable to receive content from you like that" — meaning the structured questions format was the value, not the answers. The AI's questions created a scaffold the human could react to, and the reactions became the real knowledge.

---

## I — Intent Extraction

### Primary Intent

Extend `@miadi/pde-question-engine` (jgwill/Miadi#193) to support an **interactive annotation round-trip**:

1. AI generates questions → writes to file in structured format
2. Human annotates in-place → corrections, additions, redirections
3. System reads annotations → extracts learnings, flags corrections, updates understanding
4. Cycle repeats or advances to action

### User Stories

1. **As a human reviewing PDE output**, I see structured questions I can annotate in my editor. My annotations become first-class input — not comments, but corrections to the AI's mental picture.

2. **As the question engine**, I can parse human annotations on my own output, detect which questions were rejected/corrected/expanded, and adjust my structural picture accordingly.

3. **As a future AI instance**, I can read the annotated file and learn: which question formulations worked, which were "malformed," and what the human's corrections revealed about the domain.

### Success Criteria

- [ ] Annotation parsing: detect `* ` bullet responses under `<*Question>` blocks
- [ ] Question quality scoring: track which questions get "malformed" or "vague" feedback
- [ ] Correction extraction: when human provides alternative framing, capture as learning
- [ ] Medicine Wheel position extraction: parse directional corrections (e.g., "~5:30")
- [ ] Round-trip support in `rise-pde-session` skill: generate → sleep → read annotations → revise

---

## S — Specification

### Annotation Format (observed, to be formalized)

\`\`\`markdown
<informationQuestion>
1. AI-generated question text
* Human annotation — correction, answer, or rejection

2. Another AI question
* Human response
* * Nested elaboration
</informationQuestion>
\`\`\`

### Parsing Interface

\`\`\`typescript
interface AnnotatedQuestion {
  type: 'information' | 'clarification' | 'implication' | 'discrepancy'
  original: string                    // AI-generated question
  annotations: string[]               // Human responses (the `*` bullets)
  status: 'accepted' | 'rejected' | 'corrected' | 'expanded'
  corrections?: string[]              // What the human said instead
  learnings?: string[]                // Extracted insights from annotations
}

interface AnnotationRoundTrip {
  pdeId: string
  questions: AnnotatedQuestion[]
  medicineWheelCorrections?: {        // Directional position corrections
    spec: string
    original: string                  // e.g., "SOUTH"
    corrected: string                 // e.g., "EAST-SOUTH (~5:30)"
  }[]
  rejectedTerms?: {                   // Terms flagged as problematic
    term: string                      // e.g., "kinship web"
    reason: string                    // e.g., "potential semantic extraction"
    droppedTo?: string                // e.g., path to IAIP article
  }[]
}
\`\`\`

### Integration with existing specs

| Existing Spec | How this extends it |
|--------------|-------------------|
| `pde-structural-thinking-automation.rispec.md` | Adds interactive round-trip after automated validation |
| jgwill/Miadi#193 (`@miadi/pde-question-engine`) | Adds annotation parsing to the four question types |
| `rise-pde-session` skill | The 25-minute sleep window becomes the annotation window |
| `pde-review-companion` skill | Gains annotation parsing as primary review capability |

---

## E — Export Optimization

### Implementation Priority

1. **Formalize annotation format** — Document the `<*Question>` + `*` bullet pattern as standard
2. **Annotation parser** — Parse annotated `.md` files into `AnnotatedQuestion[]`
3. **Question quality tracker** — Persist which formulations get rejected across sessions
4. **Round-trip in rise-pde-session** — After wake, read annotations before executing
5. **Learning persistence** — `.pde/structural-thinking-workflow` as cross-session memory

### Where learnings accumulate

\`\`\`
.pde/structural-thinking-workflow    ← cross-session learning (when mature)
.pde/{uuid}.md                       ← per-session PDE output
.mino-miigwewin/*/__.md              ← annotated structural thinking (this session's artifact)
\`\`\`

---

*This rispec was born from a lived use case, not a design exercise. The interactive structural thinking protocol was practiced before it was specified — the specification follows the experience.*
