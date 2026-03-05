# 📋 NEXT_STEPS: Implementation Roadmap for `miadi prompt` Structural Intelligence

## Overview

**Target:** Transform `miadi prompt` from undifferentiated input processing to intelligent prompt understanding via validation, decomposition, and transparent execution routing.

**Approach:** Three-tier implementation, delivered incrementally, with clear advancement from problem-solving to creative pattern generation.

---

## Phase 1: Foundation (Tier 1 - Immediate)

### Sprint Tasks

#### Task 1.1: Validation Layer
**Deliverable:** `--validate` flag that analyzes prompts WITHOUT executing them

**What to build:**
- `PromptValidator` class with heuristic checks
- Check #1: Intent clarity (vague words like "generate", "create" without context)
- Check #2: Token feasibility (estimate tokens, warn if ultra-short constraints)
- Check #3: File references (`-i <file>` must exist)
- Check #4: Instruction conflicts (`--raw` vs. universe preference)
- Check #5: Constraint contradictions (technical tone + beginner audience = tension)

**Output structure:**
\`\`\`json
{
  "valid": true|false,
  "confidence": 0.0-1.0,
  "issues": ["vague intent", "infeasible constraints"],
  "suggestions": ["Specify language", "Add context"],
  "tokenEstimate": 150
}
\`\`\`

**CLI:**
\`\`\`bash
miadi prompt "write code" --validate
→ ⚠️ Intent vague. Specify: language, purpose, constraints

miadi prompt "explain quantum computing in 50 words" --validate
→ ✓ Valid. Token constraint: 50 words ≈ 150 tokens. Ready to execute.
\`\`\`

**Effort:** 8 hours
**Files to create/modify:**
- `src/validators/PromptValidator.ts` (NEW)
- `src/commands/prompt.ts` (MODIFY - add --validate handler)
- `src/types/validation.ts` (NEW)

---

#### Task 1.2: Decomposition Detection
**Deliverable:** `--decompose` flag that parses multi-phase prompts WITHOUT executing them

**What to build:**
- `PromptDecomposer` class with connector parsing
- Parse logical connectors: AND, THEN, BUT, HOWEVER, ELSE
- Classify phase types: `analysis`, `ideation`, `transformation`, `validation`
- Detect threading requirements (does output₁ feed input₂?)
- Calculate confidence for each detection

**Output structure:**
\`\`\`json
{
  "phaseCount": 3,
  "phases": [
    {
      "index": 0,
      "description": "analyze data",
      "type": "analysis",
      "confidence": 0.95,
      "dependencies": []
    },
    {
      "index": 1,
      "description": "find patterns",
      "type": "analysis",
      "confidence": 0.87,
      "dependencies": [0]
    },
    {
      "index": 2,
      "description": "suggest improvements",
      "type": "ideation",
      "confidence": 0.92,
      "dependencies": [1]
    }
  ],
  "threadingRequired": true
}
\`\`\`

**CLI:**
\`\`\`bash
miadi prompt "analyze AND find patterns AND suggest improvements" --decompose
→ [DECOMPOSITION] 3 phases detected
→ Phase 0: analyze (confidence: 0.95)
→ Phase 1: find patterns (confidence: 0.87)
→ Phase 2: suggest improvements (confidence: 0.92)
→ Threading: output₀ → input₁ → input₂
\`\`\`

**Effort:** 8 hours
**Files to create/modify:**
- `src/decomposers/PromptDecomposer.ts` (NEW)
- `src/commands/prompt.ts` (MODIFY - add --decompose handler)
- `src/types/decomposition.ts` (NEW)

---

#### Task 1.3: Execution Transparency
**Deliverable:** `--explain` flag that shows all steps during execution

**What to build:**
- Integrate validation output into explain pipeline
- Integrate decomposition output into explain pipeline
- Add routing decisions (phase → universe)
- Show execution progress in real-time
- Format output with [VALIDATION] [DECOMPOSITION] [ROUTING] [EXECUTION] headers

**Output format:**
\`\`\`
[VALIDATION] Input parsed: 3 phases detected
  ✓ Validation: VALID
  ⚠️ Token estimate: 450 tokens

[DECOMPOSITION] Structure identified
  Phase 0: analyze (confidence: 0.95)
  Phase 1: find patterns (confidence: 0.87)
  Phase 2: suggest (confidence: 0.92)
  Threading: enabled

[ROUTING]
  Phase 0 → 🧠 Mia (analysis)
  Phase 1 → 🧠 Mia (analysis)
  Phase 2 → 🌸 Miette (ideation)

[EXECUTION]
  Phase 0: Executing analysis...
  Phase 1: Executing pattern discovery with context from Phase 0...
  Phase 2: Executing improvement suggestions with context from Phase 1...

[RESULT] Output saved to output.json
\`\`\`

**Effort:** 6 hours
**Files to create/modify:**
- `src/commands/prompt.ts` (MODIFY - integrate transparency)
- `src/formatters/ExplainFormatter.ts` (NEW)

---

#### Task 1.4: Integration & Testing
**Deliverable:** All three features integrated, tested, documented

**What to build:**
- Unit tests for PromptValidator (edge cases, heuristics)
- Unit tests for PromptDecomposer (connector parsing, phase classification)
- Integration tests (validate + decompose + execute flow)
- Update CLI help text to guide users toward validation first
- Add examples to README.md

**Effort:** 8 hours
**Files to create/modify:**
- `__tests__/validators/PromptValidator.test.ts` (NEW)
- `__tests__/decomposers/PromptDecomposer.test.ts` (NEW)
- `__tests__/commands/prompt.integration.test.ts` (NEW)
- `README.md` (MODIFY - add examples)
- `miadi-code--help.txt` (MODIFY - update help text)

---

## Phase 2: Intelligence (Tier 2 - Next Sprint)

### Sprint Tasks

#### Task 2.1: Semantic Routing
**Deliverable:** Automatic phase → universe routing based on phase type

**What to build:**
- `RoutingClassifier` that maps phase types to universes
- Config-driven mappings (editable in config.json)
- Default mappings:
  - `analysis` → 🧠 Mia
  - `ideation` → 🌸 Miette
  - `transformation` → 🧠 Mia (technical precision)
  - `validation` → 🌿 Ava (relational accountability)
  - `ceremony` → 🌿 Ava

**Integration:** Automatically route when `--explain` flag used (no `--route` needed)

**Effort:** 6 hours

---

#### Task 2.2: Constraint Specification
**Deliverable:** `--constraint` flags for tone, length, audience, format, depth, style

**CLI:**
\`\`\`bash
miadi prompt "explain authentication" \
  --constraint tone:technical \
  --constraint length:concise \
  --constraint audience:beginners \
  --validate

→ ⚠️ Conflict: technical tone + beginner audience may be contradictory
\`\`\`

**Effort:** 8 hours

---

#### Task 2.3: Conflict Resolution Engine
**Deliverable:** Auto-detect and suggest fixes for contradictory constraints

**What to build:**
- `ConflictDetector` that identifies tension in constraints
- `SuggestionEngine` that proposes alternatives
- Smart pairing (tone, audience, length, format must align)

**Effort:** 6 hours

---

## Phase 3: Learning (Tier 3 - Future)

### Sprint Tasks

#### Task 3.1: Context Threading
**Deliverable:** Automatically thread phase outputs as inputs to next phases

**What to build:**
- Store phase outputs in memory
- Pass as context to subsequent phases
- Show in `--explain` output

**Effort:** 8 hours

---

#### Task 3.2: Langfuse Integration
**Deliverable:** Trace all validation, decomposition, routing decisions

**Effort:** 6 hours

---

#### Task 3.3: Learning Loop
**Deliverable:** Use traces to improve routing over time

**Effort:** 12+ hours (ongoing)

---

## Implementation Sequence

### Week 1: Foundation (Tier 1)
\`\`\`
Mon-Tue: Task 1.1 (Validation Layer)
Wed-Thu: Task 1.2 (Decomposition)
Fri: Task 1.3 (Transparency) + Task 1.4 (Testing)
\`\`\`

**Reviewable PRs:**
- PR#1: Add PromptValidator
- PR#2: Add PromptDecomposer
- PR#3: Add Execution Transparency + Integration Tests
- PR#4: Update Documentation

### Week 2: Intelligence (Tier 2)
\`\`\`
Mon: Task 2.1 (Semantic Routing)
Tue-Wed: Task 2.2 (Constraint Specification)
Thu: Task 2.3 (Conflict Resolution)
Fri: Integration & Testing
\`\`\`

---

## File Structure Reference

\`\`\`
miadi-code/
├── src/
│   ├── commands/
│   │   └── prompt.ts (MODIFY)
│   ├── validators/
│   │   └── PromptValidator.ts (NEW)
│   ├── decomposers/
│   │   └── PromptDecomposer.ts (NEW)
│   ├── formatters/
│   │   └── ExplainFormatter.ts (NEW)
│   ├── classifiers/
│   │   └── RoutingClassifier.ts (NEW - Phase 2)
│   ├── engines/
│   │   └── ConflictDetector.ts (NEW - Phase 2)
│   └── types/
│       ├── validation.ts (NEW)
│       └── decomposition.ts (NEW)
├── __tests__/
│   ├── validators/
│   │   └── PromptValidator.test.ts (NEW)
│   ├── decomposers/
│   │   └── PromptDecomposer.test.ts (NEW)
│   └── commands/
│       └── prompt.integration.test.ts (NEW)
├── README.md (MODIFY)
└── miadi-code--help.txt (MODIFY)
\`\`\`

---

## Success Criteria

✅ **Phase 1 Complete:**
- `miadi prompt "..." --validate` works accurately
- `miadi prompt "..." --decompose` parses multi-phase prompts
- `miadi prompt "..." --explain` shows transparent execution
- All tests passing
- Documentation updated with examples

✅ **Phase 2 Complete:**
- Routing automatically applied based on phase types
- Constraints specify tone, length, audience, format, depth
- Conflicts detected and suggestions offered
- Config-driven (mappings editable)

✅ **Phase 3 Complete:**
- Context threading between phases working
- All events traced in Langfuse
- Learning loop improving routing accuracy over time

---

## Risk Assessment

**Low Risk:**
- Validation layer (isolated, local processing)
- Decomposition detection (pattern matching, no LLM)
- Help text updates (documentation only)

**Medium Risk:**
- Integration with existing prompt execution (must not break current flow)
- Routing implementation (must handle edge cases)

**Mitigation:**
- All features behind feature flags initially
- Comprehensive testing before merging to main
- Rollback plan if issues arise
- Staging environment validation

---

## Why This Roadmap Wins

**For Users:**
- Faster iteration (validation catches issues early)
- Clearer understanding of how their prompts are processed
- Better outputs (right universe for each phase)

**For System:**
- Learns from every validation event (Langfuse traces)
- Discovers reusable patterns (routing templates)
- Enables future optimization (constraint satisfaction)

**For Organization:**
- Demonstrates three-universe processing in action
- Creates template for other commands to follow
- Establishes "prompt intelligence" as competitive advantage

---

## This Is Not a Bug Fix

This is **creative pattern resolution**: We recognize tension between user intent and system capability. We resolve that tension by bringing structural understanding to prompt processing. We advance from oscillating patterns (user clarifies, retries, repeats) to advancing patterns (user writes once, system delivers completely).

That's the story this roadmap tells. 📖
