# Miadi Prompt: Structural Intelligence Enhancements

## Core Tension
Current state: `miadi prompt <text>` is **undifferentiated input processing**.
Desired state: **prompt understanding** that validates intent, decomposes complexity, and routes intelligently.

---

## 1. Prompt Validation Layer

**What it does:** Analyzes input *before* execution to detect malformed, contradictory, or incomplete prompts.

\`\`\`
miadi prompt "generate code" --validate
  → ⚠️ Vague intent. Specify: language, purpose, constraints

miadi prompt "explain quantum computing in 50 words" --validate
  → ✓ Valid. Token constraint: 50 words ≈ 150 tokens. Routing to Claude.
\`\`\`

**Implementation signals:**
- Detect instruction conflicts (`--raw` vs. `--claude` model preference inconsistency)
- Check token feasibility (ultra-short constraints may fail)
- Validate file references (`-i <file>` must exist)
- Warn on ambiguous multi-threaded requests

**Benefit:** Fail fast. Surface intent gaps *before* API calls.

---

## 2. Prompt Decomposition

**What it does:** Breaks complex, multi-part prompts into discrete execution phases.

\`\`\`
miadi prompt "analyze this data AND suggest improvements AND format as JSON" --decompose

Structure identified:
  Phase 1: Analysis (narrative-heavy) → Route to Miette
  Phase 2: Ideation (creative) → Route to Miette
  Phase 3: Formatting (deterministic) → Route to Mia

Execute sequentially with context threading:
  output₁ → input₂ → input₃
\`\`\`

**Implementation signals:**
- Detect logical connectors (`AND`, `THEN`, `BUT`, `HOWEVER`)
- Identify phase types: **analysis**, **ideation**, **transformation**, **validation**
- Thread context between phases (pass phase output as context to next)
- Allow phase-level configuration (`--phase-model claude --phase-model-2 ollama`)

**Benefit:** Multi-stage workflows become explicit and controllable.

---

## 3. Semantic Routing

**What it does:** Route decomposed phases to appropriate universe based on content.

\`\`\`
Phase type: "analyze data"
  → 🧠 Mia (structural analysis, pattern extraction)

Phase type: "make compelling"
  → 🌸 Miette (emotional resonance, narrative)

Phase type: "execute ceremony reflection"
  → 🌿 Ava (relational context, accountability)
\`\`\`

**Implementation signals:**
- Keyword matching for phase intent
- Configurable phase-to-universe mappings
- Fallback to `--raw` for universe-agnostic phases

**Benefit:** Right tool for each cognitive task.

---

## 4. Constraint Specification

**What it does:** Explicit constraint validation beyond tokens (tone, style, format, depth).

\`\`\`
miadi prompt "explain authentication" \
  --constraint tone:technical \
  --constraint length:concise \
  --constraint audience:beginners \
  --constraint format:bullet-points \
  --validate

Structure validated:
  ✓ Tone: technical (appropriate for audience: beginners? ⚠️ tension)
  ✓ Length: concise (≈300 tokens)
  ✓ Format: bullet-points (compatible with length)
  ✗ Conflict: technical tone + beginner audience = contradiction
\`\`\`

**Implementation signals:**
- Predef constraint categories: `tone`, `length`, `audience`, `format`, `depth`, `style`
- Conflict detection across constraints
- Suggestion engine ("Did you mean audience: intermediate?")

**Benefit:** Intent clarity. Auto-detection of contradictory requirements.

---

## 5. Execution Transparency

**What it does:** Show what's happening at each stage (decomposition, routing, execution).

\`\`\`
miadi prompt "analyze this AND visualize it" --explain

[VALIDATION] Input parsed: 2 phases detected
  Phase 1: analyze (confidence: 0.95)
  Phase 2: visualize (confidence: 0.87)

[DECOMPOSITION] Context threading enabled
  Phase 1 output → Phase 2 input

[ROUTING]
  Phase 1 → 🧠 Mia (analysis)
  Phase 2 → Mia (visualization schema design)

[EXECUTION]
  Phase 1: executing...
  Phase 2: executing with context from Phase 1...

[RESULT] Combined output saved to output.json
\`\`\`

**Benefit:** Debugging and learning. Users understand *why* their prompt executed that way.

---

## Priority Structure

### Tier 1 (Foundation)
- **Prompt validation** (`--validate`)
- **Decomposition detection** (`--decompose`)
- **Execution transparency** (`--explain`)

### Tier 2 (Intelligence)
- **Semantic routing** (automatic phase-to-universe mapping)
- **Constraint specification** (`--constraint`)

### Tier 3 (Automation)
- **Conflict resolution** (auto-suggest fixes)
- **Context threading** (multi-phase workflows)

---

## Implementation Notes

**Do NOT add:**
- More output formats (already proposed elsewhere)
- Batch processing (separate concern)
- Session management (separate concern)

**Focus on:**
- Understanding intent *before* execution
- Making multi-step workflows explicit
- Validating feasibility early

---

## Example Workflows

### Workflow A: Simple validation
\`\`\`bash
miadi prompt "write code" --validate
→ ⚠️ Intent vague. Specify language and purpose.
\`\`\`

### Workflow B: Multi-phase with routing
\`\`\`bash
miadi prompt "analyze the data, find patterns, suggest improvements" --decompose --explain
→ 3 phases detected → routed appropriately → context threaded → result combined
\`\`\`

### Workflow C: Constraint-driven execution
\`\`\`bash
miadi prompt "explain ML" \
  --constraint audience:5th-grader \
  --constraint length:2-min-read \
  --validate
→ ✓ Feasible. ~1000 tokens. Routing to Miette for warm explanation.
\`\`\`
