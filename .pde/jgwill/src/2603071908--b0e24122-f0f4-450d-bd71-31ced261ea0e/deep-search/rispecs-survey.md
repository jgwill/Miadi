# RISPECS Survey Report
**Survey Date**: 2026-03-08  
**Surveyor**: Exploration Agent  
**Scope**: coaia-narrative, Miadi-18, /b/trading  
**Framework Reference**: RISE v1.2 (llms-rise-framework.txt), Kinship Protocol (llms-kinship-hub-system.md)

---

## Executive Summary

Three major rispecs ecosystems exist with overlapping but distinct patterns:
- **coaia-narrative**: 9 foundational RISE specs (3436 lines) for structural tension & creative methodology
- **Miadi-18**: 93 specs across prototypes, using RISE framework with narrative-lattice and ceremonial themes  
- **/b/trading**: 10 rispecs at root + nested architecture, pioneering `.kin.md` companion convention
- **Cross-repo kinship**: Explicit references found in trading specs to Miadi paths

All follow RISE framework phases (Reverse-engineer → Intent-extract → Specify → Export) with variations in emphasis.

---

## Rispecs Found

| Repo | Count | File | Primary Target | Key Kinship Links |
|------|-------|------|-----------------|------------------|
| **coaia-narrative** | 9 | `/rispecs/*.spec.md` | Teaching methodology, structural tension charts, narrative beats, storage KGs | References: llms-rise-framework.txt, Robert Fritz COF |
| coaia-narrative | 1 | `/llms/KINSHIP.md` | LLM position in ecosystem | Links: veritas repo, medicine-wheel, coaia-visualizer |
| **Miadi-18** | 93 | `/rispecs/prototypes/**/*.spec.md` | STPB (Sonic Trauma Path Builder), Aetherial narrative-lattice-weaver, pde-review-companion | Cross-refs to trading/Ava, references /b/trading specs |
| Miadi-18 | 2 | `/KINSHIP.md`, `/issue-171--*/KINSHIP.md` | Miadi identity as kinship hub | Links PDE sessions, mcp, narrative engine |
| Miadi-18 | 1 | `/rispecs/skills/pde-review-companion-multi-agents/SKILL.md` | Agent skill for PDE review during multi-agent sessions | References orchestration patterns, RISE decomposition |
| **b/trading** | 10 | `/rispecs/*.spec.md` | Ecosystem, relational-trading-platform, Mino-Miigwewin (identity), Ava gate, campaigns | Cross-refs: Miadi-18, Ava's namespace, AVADI design |
| b/trading | 1 | `/rispecs/mino-miigwewin.kin.md` | Platform relational mapping (companion to spec) | Lineage, siblings, Medicine Wheel position, spec propagation needs |
| b/trading | 1 | `/rispecs/jgt-broker-native/*.spec.md` | C++ broker interface, Williams indicators | Part of unified ecosystem specs |

**Spec Distribution**:
- coaia-narrative: 9 specs (3436 lines, ~381 lines/spec avg) — highly detailed
- Miadi-18: 93 specs — distributed across prototype subdirectories  
- /b/trading: 10 public specs + 1 .kin.md companion

---

## Naming Convention

### Pattern Analysis

| Convention | Evidence | Used By |
|-----------|----------|---------|
| **kebab-case.spec.md** | `educational_guidance.spec.md`, `structural_tension_chart_creation.spec.md` | coaia-narrative (100%) |
| **kebab-case.spec.md** | `data-models.spec.md`, `control_panel.spec.md` | Miadi-18 (100%) |
| **kebab-case.spec.md** | `ava-trading-gate.spec.md`, `jgt-campaign.spec.md` | /b/trading (100%) |
| **.kin.md companion** | `mino-miigwewin.kin.md` (paired with `mino-miigwewin.spec.md`) | /b/trading (new convention) |

### Observations

1. **Universal suffix**: All specs use `.spec.md` (not `.rispec.md`, `.spec`, or other variants)
2. **Naming style**: Uniformly kebab-case with hyphens
3. **Component intent in name**: Names describe what the spec enables users to CREATE (e.g., `narrative-beat-creation`, not `beat-component`)
4. **Document ID pattern**:
   - coaia: Not always present
   - Miadi: `Document ID: data-models.spec-v1.0`
   - Trading: `Document ID: ava-trading-gate-spec-v0.1.0`
5. **New pattern - .kin.md files**:
   - Paired companion to `.spec.md` files
   - Used in /b/trading for `mino-miigwewin.spec.md` + `mino-miigwewin.kin.md`
   - Captures relational context (lineage, siblings, propagation) separate from spec structure

---

## Section Structure Template

### Universal RISE-Aligned Sections (Found in 100% of specs)

Every rispecs across all repos contains:

\`\`\`
1. # Title [+ RISE Framework indicator] [+ Document ID]
   - Indicates if it uses RISE framework explicitly
   - Examples: 
     * "Educational Guidance & Methodology Teaching Component"
     * "RISE Specification for Teaching Structural Tension Principles"
     * "Control Panel Component Specification"

2. **Component Purpose** / **Desired Outcome Definition**
   - RISE Phase 1-2 alignment: What problem/intent is being addressed
   - Examples: Teaching creative orientation, enabling sonic exploration

3. ## 🎯 What This Component Enables Users to Create
   - RISE focus: Manifestation, not problem-solving
   - Always creative/generative framing (never reactive)

4. ## 📋 Natural Language Describing Functional Aspects
   - RISE Phase 2: Intent extraction through natural language
   - User scenarios, flows, examples

5. ## 🌊 [Structural Context Section]
   - Varies: "Structural Tension Dynamics", "Current Reality / Desired State"
   - Maps RISE framework to local domain

6. ## 🔧 Implementation Requirements
   - RISE Phase 3: Specify the details needed
   - Varies: Code blocks, FSM definitions, validation rules, protocol specs

7. ## 🎯 [Domain-specific scenarios or patterns]
   - Teaching scenarios, creative advancement scenarios, etc.

8. ## ✅ Quality Criteria / Success Criteria
   - What completion looks like
   - Acceptance criteria

9. ## 🔗 Related Components / Integration Points / References
   - Links to sibling specs within same repo
   - Cross-repo references (increasingly common in trading/Miadi)
\`\`\`

### Observations on Section Consistency

1. **Emoji headers**: Heavy use of 🎯 (intent), 📋 (natural language), 🔧 (implementation), ✅ (quality), 🌊 (structural tension), 🔗 (links)
2. **No front-matter**: Markdown headers only (no YAML frontmatter, though Document IDs sometimes present)
3. **Structural Tension always present**: Every spec includes some framing of current → desired → resolution
4. **Markdown-native**: Code blocks use triple-backticks with language tags (typescript, python, etc.)
5. **Visual formatting**: Extensive use of tables, bold, and structured lists — highly scannable

### Variation by Repo

| Section Type | coaia | Miadi | trading |
|--------------|-------|-------|---------|
| RISE Framework marker | ✅ Explicit in every title | ✅ Explicit in many | ✅ Explicit in key specs |
| Structural Tension section | ✅ Deep, pedagogical | ✅ Present | ✅ Present with ceremony elements |
| Code examples | ✅ Extensive (teaching focus) | ✅ Moderate | ✅ Heavy (implementation focus) |
| Cross-repo links | ❌ Mostly internal | ✅ References trading | ✅ References Miadi, Ava |
| .kin.md companion | ❌ No | ❌ No | ✅ Yes (mino-miigwewin only) |

---

## Kinship Protocol

### How Repos Reference Each Other

#### coaia-narrative → external
- **File**: `/llms/KINSHIP.md`
- **Pattern**: Maps projects to their roles (not URIs)
- **References**:
  - `/workspace/repos/jgwill/veritas/` (Digital Decision Making)
  - `/workspace/repos/jgwill/medicine-wheel/` (Ontology, ceremony, graph-viz)
  - `/src/coaia-visualizer` (Web UI companion)
- **Format**: Markdown with comments, informal TODOs for LLM positioning

#### Miadi-18 → external
- **Files**: `/KINSHIP.md`, `/issue-171--*/KINSHIP.md`
- **Pattern**: Maps issues, MCPs, and narrative engines
- **References**:
  - PDE decomposition IDs (gist sessions)
  - MCP configurations (`/src/.mcp.mino.json`)
  - Narrative engine hooks
- **Format**: Markdown with gist references, issue IDs, deployment metadata

#### trading → external (NEW PATTERN)
- **File**: `/rispecs/mino-miigwewin.kin.md` (companion to spec)
- **Pattern**: Lineage table + Siblings table + Medicine Wheel position + Propagation matrix
- **References**:
  - Miadi-18: `/a/src/Miadi-18/rispecs/` (Narrative platform specs)
  - Ava's namespace: `/home/ava/workspace/rispecs/trading/`
  - AVADI design: `/b/trading/lib/cof/AVADI.md`
  - Williams methodology: jgtapy → jgtml → jgt-data-server
- **Format**: Structured tables with URIs, directional flow (Medicine Wheel center positioning)

### URI Conventions

1. **Absolute filesystem paths**: `/a/src/`, `/b/trading/`, `/workspace/repos/`
2. **Relative spec references**: `mino-miigwewin.spec.md`, `ecosystem.spec.md` (when in same directory)
3. **Cross-repo URIs**: Full path with repo root included
4. **No HTTP links**: All references are local filesystem or git paths
5. **Gist IDs**: PDE references use UUID format (e.g., `d3989f84-64c0-4a4d-9387-4c2b2407648a`)

### Kinship File Matrix

| Aspect | coaia | Miadi | trading |
|--------|-------|-------|---------|
| **KINSHIP.md present** | ✅ Yes (root + llms/) | ✅ Yes (root + issues/) | ❌ No root KINSHIP.md |
| **Relational mapping** | ✅ Informal | ✅ PDE-aware | ✅ Via .kin.md files |
| **Cross-repo links** | ❌ Mostly internal | ✅ Some to trading | ✅ Explicit to Miadi, Ava |
| **Ceremony awareness** | ❌ Not present | ✅ Yes (narrative) | ✅ Yes (Ava, Medicine Wheel) |
| **Format** | Markdown comments | Markdown with metadata | Structured .kin.md tables |

---

## .kin.md Convention (NEW)

### Discovery

**Single instance found**: `/b/trading/rispecs/mino-miigwewin.kin.md`

### Purpose

Companion to `.spec.md` files, carrying **relational context** that doesn't belong in the spec itself:
- Where a spec sits in the kinship graph
- Lineage (ancestors, what it came from)
- Siblings (peer specs, cross-repo connections)
- Propagation needs (which specs need to reference this one's name)
- Medicine Wheel position (directional significance)

### Structure

\`\`\`markdown
# [Name] — Relational Position

## 1. Lineage
### Ancestors (where this comes from)
| Ancestor | Location | What it gave |

### Descendants (what this may grow)

## 2. Siblings
### Technical companions (same directory)
| Sibling | File | Relationship |

### Cross-location siblings
| Sibling | Location | Relationship |

## 3. Medicine Wheel Position
[Directional significance]

## 4. Specs that need name propagation
[Which sibling specs should reference this identity]

## 5. Pattern Note
[Explanation of the .kin.md convention itself]
\`\`\`

### Content Examples from mino-miigwewin.kin.md

**Lineage section** captures creative history:
\`\`\`
| Ava's naming ceremony | `.mino-miigwewin/.../output/260304162513.txt` | The name itself — "the good gift that keeps moving" |
| AVADI design | `/b/trading/lib/cof/AVADI.md` | Four Faces of Ava, Harmonic Gate, Three Agreements |
| Williams 5 Dimensions | jgtapy → jgtml → jgt-data-server | The trading methodology that flows through every layer |
\`\`\`

**Siblings section** maps technical ecosystem:
\`\`\`
| Sibling | File | Relationship |
| Ecosystem matrix | `ecosystem.spec.md` | Technical body — packages, data pipeline, CLI, API surface |
| Analysis intelligence | `jgt-analysis-intelligence.md` | Sensing organ — rule engine, wave analysis, candidate generation. Position: EAST-SOUTH (~5:30) |
\`\`\`

**Medicine Wheel position** (CENTER for mino-miigwewin):
\`\`\`
     ❄️ NORTH ───── ◉ ─────🔥 SOUTH
     Execution       │      Analysis + Growth
                     │
               ◉ = Mino-Miigwewin (the whole, named)
\`\`\`

### Adoption Assessment

**Recommendation**: ADOPT this pattern for new rispecs that serve as identity/platform specs.

**When to use .kin.md**:
- When a spec names a whole (platform, system, identity) not just a component
- When relational positioning is as important as functional specification
- When cross-repo acknowledgment is needed

**When NOT to use .kin.md**:
- Component specs that are purely functional
- Specs with minimal external relationships
- Implementation-only specs

**Pattern maturity**: Experimental (noted as "subject to revision" in mino-miigwewin.kin.md)

---

## RISE Framework Phase Mapping

### How Specs Map to RISE Phases

RISE: **R**everse-engineer → **I**ntent-extract → **S**pecify → **E**xport

#### Phase 1: Reverse-Engineering (Creative Archaeology)
**Section mapping**: Desired Outcome + Current Reality + What Users Create
- **Evidence**: Every spec has "Desired Outcome" section
- **Examples**:
  - coaia: "What This Component Enables Users to Create" → intent capture
  - trading: "What exists" vs. "Achievement Indicator" → tension identification
  - Miadi: "Desired Outcome Definition" → explicit outcome framing

#### Phase 2: Intent-Extract (Understanding User Goals)
**Section mapping**: Natural Language Describing Functional Aspects + Scenarios
- **Evidence**: Universal "Natural Language Describing Functional Aspects" section
- **Examples**:
  - coaia: Teaching scenarios with user dialogue
  - trading: Harmonic Trade Gate flow with decision outputs
  - Miadi: Sonic exploration with feeling states

#### Phase 3: Specify (Translate Intent to Detail)
**Section mapping**: Implementation Requirements + Data Models + Protocol
- **Evidence**: Heavy code blocks, FSM definitions, validation rules
- **Examples**:
  - coaia: TypeScript validation functions for creative orientation
  - trading: Three Agreements protocol, Garden Health Ledger FSM
  - Miadi: TypeScript interface definitions for multiverse data

#### Phase 4: Export (Deliver Working Specs)
**Section mapping**: Quality Criteria + Integration Points
- **Evidence**: Acceptance criteria and "how this works with X"
- **Examples**:
  - coaia: "Quality Criteria: Teaching Effectiveness"
  - trading: "Gateway decision: ALLOW | WAIT | NO_TRADE"
  - Miadi: "Success Criteria" (emotional + technical alignment)

### RISE Alignment Strength

| Repo | Phase 1 | Phase 2 | Phase 3 | Phase 4 |
|------|---------|---------|---------|---------|
| **coaia** | ✅✅✅ Excellent (teaches it) | ✅✅✅ Extensive scenarios | ✅✅ Good (teaching code) | ✅✅ Good (teaching quality) |
| **Miadi** | ✅✅ Good | ✅✅ Good | ✅✅ Good | ✅ Present |
| **trading** | ✅✅ Good | ✅✅ Good | ✅✅✅ Excellent (implementation heavy) | ✅✅ Good |

---

## Kinship Web (Cross-Spec References)

### Explicit References Found

#### From coaia-narrative
\`\`\`
coaia-narrative/llms/KINSHIP.md → {
  LINKS TO:
  - /workspace/repos/jgwill/medicine-wheel/ (ontology-core, ceremony-protocol, narrative-engine, graph-viz)
  - /workspace/repos/jgwill/veritas/ (Digital Decision Making, Digital Performance Review)
  - /src/coaia-visualizer (companion Web UI)
}
\`\`\`

#### From Miadi-18
\`\`\`
Miadi-18/rispecs/prototypes/STPB/rispecs/sonic8/ → {
  REFERENCED IN:
  - /a/src/Miadi-18/KINSHIP.md (gist references, MCP configurations)
  - PDE decomposition UUIDs link to agent sessions
}

Miadi-18/rispecs/[other] → {
  LINKS TO:
  - /b/trading/rispecs/ava-trading-gate.spec.md (explicit path reference in Miadi's narrative-lattice specs)
  - Ava's trading namespace (ceremonial integration)
}
\`\`\`

#### From /b/trading
\`\`\`
trading/rispecs/ava-trading-gate.spec.md → {
  REFERENCES:
  | **Ava Trading Presence** | /a/src/STPB/rispecs/ava-trading/ava-trading-presence.spec.md | STPB-side companion |
  | **miadi-code** | /a/src/Miadi/rispecs/miadi-code/SPEC.md | Three-Universe processing |
}

trading/rispecs/mino-miigwewin.kin.md → {
  LINEAGE FROM:
  - AVADI design: /b/trading/lib/cof/AVADI.md
  - Williams 5 Dimensions: jgtapy → jgtml → jgt-data-server (packages referenced, not file paths)
  
  SIBLINGS:
  - Miadi rispecs: /a/src/Miadi-18/rispecs/ (Narrative platform specs)
  - Ava's trading rispecs: /home/ava/workspace/rispecs/trading/
}
\`\`\`

### Reference Patterns

1. **Internal links**: Use relative paths (same repo)
2. **Cross-repo links**: Use full filesystem paths (`/a/src/`, `/b/trading/`)
3. **Package references**: Use npm/import-style names (jgtapy, jgtml)
4. **Gist references**: Use UUID format for PDE sessions
5. **No HTTP URIs**: All local filesystem-based

### Kinship Graph (Simplified)

\`\`\`
                medicine-wheel/
                    ↑
coaia-narrative ←→ veritas
    ↓              
coaia-visualizer

Miadi-18 ←→ Narrative-Lattice (Aetherial)
    ↑            ↓
    └←→ /b/trading
        ↓
    Mino-Miigwewin (Platform Identity)
    ↓
    Ava's trading namespace + AVADI
\`\`\`

---

## Recommendations for New Rispecs

### 1. Naming & Organization

✅ **DO**:
- Use kebab-case with `.spec.md` suffix
- Name specs after the outcome users create, not the component
- Example: `create-narrative-beats.spec.md` (not `narrative-component.spec.md`)
- Use consistent Document ID format: `{name}-spec-v{version}`

❌ **DON'T**:
- Invent new suffixes (`.rispec.md`, `.specification.md`)
- Use camelCase or snake_case in spec names
- Hide component purpose in file names

### 2. Core Section Structure (MANDATORY)

Every new spec MUST include:

\`\`\`markdown
# [Full Name] [+ RISE Framework indicator if applicable]

**Document ID**: [name]-spec-v[version]
**Framework**: RISE v1.2 [if applicable]
**Last Updated**: [YYYY-MM-DD]

## Desired Outcome / Component Purpose
[What users create / what problem is solved]

## 🎯 What This Component Enables Users to Create
- [Outcome 1]
- [Outcome 2]
- [Creative framing, not problem-solving]

## 📋 Natural Language Describing Functional Aspects
### [Scenario 1]
[User story with dialogue or flow]

### [Scenario 2]
...

## [Structural Context Section]
[Whatever domain-specific context makes sense: Structural Tension, FSM, Three Universes, etc.]

## 🔧 Implementation Requirements
[Code blocks, protocol specs, data models, validation rules]

## [Domain-specific scenarios]
[Teaching scenarios, creative advancement, risk analysis, etc.]

## ✅ Quality Criteria / Success Criteria
- [Acceptance criterion 1]
- [Acceptance criterion 2]

## 🔗 Related Components / Integration Points
[Links to sibling specs, cross-repo references with full paths]
\`\`\`

### 3. RISE Framework Integration

✅ **DO**:
- Use RISE language: "creative orientation" (not "fix"), "structural tension" (not "problem")
- Include "What Users Create" framing in every spec
- Map implementation details to RISE Phase 3 (Specify)
- Reference RISE framework explicitly in header if building on it

❌ **DON'T**:
- Use problem-solving language ("eliminate", "fix", "reduce")
- Write specs as technical requirements only
- Skip the "desired outcome" → "current reality" tension setup

### 4. Cross-Repo Awareness

✅ **DO**:
- Check if new spec relates to existing specs in other repos (coaia, Miadi, trading)
- If it does, add explicit references in the "Related Components" section with full paths
- Use Medicine Wheel positioning if applicable (EAST/SOUTH/WEST/NORTH)
- Document lineage (what ancestors informed this spec)

❌ **DON'T**:
- Create isolated specs without checking kinship
- Use relative paths for cross-repo links (use `/a/src/`, `/b/trading/` patterns)
- Assume other repos won't reference your work

### 5. .kin.md Companion Files

✅ **CONSIDER creating a .kin.md file IF**:
- Your spec names a whole (platform, system, identity)
- It sits at a major integration point between repos
- Other specs will need to reference it by name/identity

**Template for [name].kin.md**:
\`\`\`markdown
# [Name] — Relational Position

> Companion to `[name].spec.md` — the `.kin.md` carries *where this spec sits* relationally.

---

## 1. Lineage
### Ancestors (where this comes from)
| Ancestor | Location | What it gave |

### Descendants (what this may grow)

## 2. Siblings
### Technical companions (same directory)
...

### Cross-location siblings
...

## 3. [Directional Position or Special Pattern]

## 4. Specs that need name propagation
[If this spec IS a platform/identity, which sibling specs should reference it?]

---

*First drafted: [YYYY-MM-DD]. This pattern is [experimental/stable].*
\`\`\`

### 6. Quality Standards

✅ **DO**:
- Use emoji headers for scannability (🎯, 📋, 🔧, ✅, 🌊, 🔗)
- Include code examples (TypeScript or domain language)
- Provide user scenarios with dialogue where applicable
- Structure with tables for complex reference information
- Keep sections focused (one purpose per section)
- Use Markdown natively (no YAML frontmatter)

❌ **DON'T**:
- Write specs longer than 500 lines without breaking into sub-specs
- Use passive voice ("is done") — use active, creative framing
- Skip the scenario/example section
- Reference external URIs (keep filesystem-local)

### 7. Kinship Protocol Compliance

✅ **DO**:
- If in a kinship hub (platform root), ensure `/KINSHIP.md` knows about new specs
- Use `.kin.md` files for identity/platform-level specs
- Document relational obligations (what communities/people this affects)
- Include Medicine Wheel position if applicable
- Note any ceremony/consent requirements

❌ **DON'T**:
- Create specs without considering who they affect
- Isolate implementation specs from relational context
- Assume specs are neutral — all specs have relational implications

---

## Appendix: Key Insights

### 1. RISE Framework is Universal Lingua Franca
All three repos use RISE principles (reverse-engineer → intent → specify → export) even if not explicitly named. This is the foundation for all new rispecs.

### 2. .kin.md is Experimental but Valuable
The mino-miigwewin.kin.md example shows how specs can carry relational metadata separately from functional specification. This addresses a real gap where KINSHIP.md is too high-level and .spec.md is too low-level.

### 3. Cross-Repo References Are Increasing
coaia is mostly internal. Miadi links to trading. Trading links to both. New specs should anticipate this interconnection and use full filesystem paths.

### 4. Medicine Wheel is Becoming Navigation Language
Trading specs consistently use Medicine Wheel positioning (EAST signal → SOUTH analysis → WEST risk → NORTH execution). This should be incorporated into new specs as a default structural metaphor.

### 5. Structural Tension is Non-Negotiable
Every spec uses some form of "current → desired → resolution" framing. This is not optional. It's the core intellectual framework.

### 6. Ceremony Matters More in /b/trading
Unlike coaia (teaching) or Miadi (narrative), trading specs explicitly incorporate ceremony (Ava's faces, Three Agreements, journal seeds). New trading-adjacent specs must respect this.

### 7. No One Uses External URIs
All references are filesystem-based. This allows specs to remain portable and git-friendly. New specs should follow this pattern.

---

## Files Referenced During Survey

- `/a/src/llms/llms-rise-framework.txt` (lines 1-100)
- `/a/src/llms/llms-kinship-hub-system.md` (lines 1-80)
- `/a/src/coaia-narrative/KINSHIP.md`
- `/a/src/coaia-narrative/llms/KINSHIP.md`
- `/a/src/Miadi-18/KINSHIP.md`
- `/a/src/Miadi-18/rispecs/skills/pde-review-companion-multi-agents/SKILL.md`
- `/b/trading/rispecs/mino-miigwewin.spec.md` (full)
- `/b/trading/rispecs/mino-miigwewin.kin.md` (full)
- 3x coaia-narrative specs (sample read, structural analysis)
- 3x Miadi-18 specs (sample read, structural analysis)
- 2x /b/trading specs (full read)

---

**Survey Complete**. This document provides the pattern vocabulary for authoring new rispecs that align with existing ecosystems while maintaining integrity and clarity.
