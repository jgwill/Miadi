# 🧠 MIA: Technical Decomposition of `miadi prompt` Improvements

## Current Structure

\`\`\`
miadi prompt "<text>" [--engine] [options]
    ↓
    Execute on engine (Gemini/Claude/Ollama)
    ↓
    Return output
\`\`\`

**Problem:** Linear processing. No structural awareness of prompt quality or intent.

---

## Proposed Architecture

### Layer 1: Validation (Fast Fail)
\`\`\`
Input → Detect Intent → Check Constraints → Validate Feasibility
\`\`\`

**What to check:**
- Is there a measurable outcome specified? (Not just "generate code")
- Token feasibility? (Ultra-short constraints like `--constraint length:10-words`)
- File references exist? (`-i <file>`)
- Conflicting instructions? (`--raw` vs. `--claude`)

**Implementation:** Lightweight regex + heuristics (no LLM call)

### Layer 2: Decomposition Detection
\`\`\`
Input → Parse logical connectors (AND, THEN, BUT) → Identify phases
\`\`\`

**What to extract:**
- Phase boundaries (e.g., "analyze AND format AND suggest")
- Phase types: `analysis`, `ideation`, `transformation`, `validation`
- Threading requirements (does output₁ feed input₂?)

**Implementation:** Pattern matching on connectors, simple state machine

### Layer 3: Semantic Routing
\`\`\`
Phase type → Universe classifier → Route decision
    analysis → 🧠 Mia
    ideation → 🌸 Miette
    ceremony → 🙏 Ava
\`\`\`

**Implementation:** Phase→universe mapping config

### Layer 4: Execution with Transparency
\`\`\`
Show: [VALIDATION] [DECOMPOSITION] [ROUTING] [EXECUTION]
\`\`\`

---

## Data Structures

### PromptValidation
\`\`\`typescript
{
  valid: boolean
  confidence: number
  issues: string[]
  suggestions: string[]
  tokenEstimate: number
}
\`\`\`

### PromptDecomposition
\`\`\`typescript
{
  phaseCount: number
  phases: [{
    index: number
    description: string
    type: 'analysis' | 'ideation' | 'transformation' | 'validation'
    confidence: number
    dependencies: number[]
  }]
  threadingRequired: boolean
}
\`\`\`

### RoutingDecision
\`\`\`typescript
{
  phases: [{
    index: number
    universe: 'engineer' | 'story_engine' | 'ceremony'
    model: string
    reasoning: string
  }]
}
\`\`\`

---

## Minimal Implementation Path

**Tier 1 (this iteration):**
1. Validation layer with `--validate` flag
2. Decomposition detection with `--decompose` flag
3. Execution transparency with `--explain` flag

**Tier 2 (future):**
4. Automatic semantic routing
5. Constraint specification system
6. Conflict resolution engine

---

## CLI Additions

\`\`\`bash
# Validation only (no execution)
miadi prompt "write code" --validate

# Decompose and show routing (no execution)
miadi prompt "analyze AND format" --decompose --explain

# Execute with transparency
miadi prompt "analyze AND format" --explain

# Validate constraints
miadi prompt "explain ML" --constraint audience:5th-grader --constraint length:2-min-read --validate
\`\`\`

---

## Integration Points

- `miadi-code/src/commands/prompt.ts` - Add validation & decomposition pipeline
- `miadi-code/config.json` - Phase→universe mapping config
- `coaia-narrative` - Store decomposition patterns as narrative beats
- `langfuse` - Trace validation/decomposition events

---

## Why This Matters

**Current state:** Every prompt is treated identically → Fragmented outputs, missed routing opportunities

**After:** Every prompt is understood structurally → Coherent multi-phase workflows, intelligent universe routing, clearer intent

**Advancing pattern:** Users learn to craft better prompts through feedback; system learns to route better through traces.
