# Copilot Instructions for Multiverse Narrative Lattice

## Project Overview
This is a **techno-ceremonial narrative documentation system** where technical implementation work is captured as serialized episodes (`s01e*`) with dual documentation: `.md` narrative files and `.ncp.json` (Narrative Control Protocol) metadata.

The "Miadi platform" integrates three interconnected universes:
- **Engineer World**: Technical execution and validation patterns
- **Ceremony World**: Relational protocols and Indigenous frameworks (K'é, SNBH, Hózhó)
- **Story Engine World**: Meta-narrative threading and character arc documentation

## Documentation Pattern

### Dual Format Requirements
Each episode requires **two coordinated files**:

1. **`.md` Narrative Files** (e.g., `s01e03-spiral-complete.md`)
   - Human-readable storytelling structure: Cold Open → Act 1 (Setup) → Act 2 (Confrontation) → Act 3 (Resolution)
   - Technical content embedded within narrative scenes (not separate)
   - Four archetype perspectives: Builder (analytical), Keeper (relational), Weaver (narrative), and perspective-specific insights
   - Emoji direction markers: 🟨 East (Thinking), 🟥 South (Relationships), 🟩 West (Action), 🟦 North (Reflection)

2. **`.ncp.json` Metadata Files** (e.g., `s01e03-spiral-complete.ncp.json`)
   - JSON schema with narrative metadata, subtext, and player definitions
   - Tracks story ID, episode throughlines, character arcs (archetypal personas)
   - Preserves structured relationships between universes

### Episode Structure Template
When documenting work as a new episode:
- **Cold Open**: Establish the current state and tension point
- **Act 1 Setup**: Expected vs. actual deliverables; assumptions tested
- **Act 2 Confrontation**: Eight meta-lessons (one per universe × 4 directions or specific realizations)
- **Act 3 Resolution**: Integrated wisdom, patterns discovered, and recommendations for future work
- Include specific examples and code references within scenes, not separate

## Architectural Principles

### Three-Universe Simultaneity
Events (GitHub webhooks) trigger parallel processing across all three universes:
- **Same event** → interpreted differently through each lens
- **Validation cascade**: Engineer world validates structure, Ceremony world validates relational alignment, Story engine world threads into canonical narrative
- Handler implementations should document expected behavior per universe

### Relational Protocols (From Ceremony World)
- **K'é (Kinship)**: Honorable acknowledgment of contributors and reporters
- **SNBH Balance**: Proportional responses avoiding over/under-reaction
- **Hózhó Coherence**: Narrative meaning and systemic wholeness
- **Sacred Pause**: Mandatory reflection before automated actions on sensitive events (especially new issues from contributors)

These are **operational constraints**, not aspirational—they prevent expensive mistakes and create graceful degradation.

## Critical Patterns

### Graceful Degradation
Implemented handlers include fallback functions. If ceremony assessment fails, engineering logic continues safely. If narrative threading fails, relational protocols still execute.

### Action Steps vs. TODO Items
Action steps are **strategic intermediary results** (Robert Fritz methodology), not task lists. Each is a named outcome representing structural tension resolution. This appears in documentation and ceremony planning.

### Recursive Awareness
Implementation reveals emergent capacities that design alone cannot predict. Document these discoveries in the "Assumptions Challenged" sections—they're the most valuable lessons.

## Webhook Handlers & Firekeeper Toolset

### Current Handler Implementations
The "Miadi Chronicles - Season 4: The Firekeeper Toolset" implements webhook handlers as narrative generators:

- **`ping` handler**: New repository registration (ceremonial welcoming)
  - Three-universe interpretation logging
  - Future: Repository clone to agent workspace, lighthouse story beat creation
  - Represents a "new protagonist entering the narrative"

- **`issues` handler**: GitHub issue events (structural tension points)
  - Sacred pause on sensitive events (new issues from contributors)
  - K'é protocol: honorable acknowledgment of reporter
  - Triggers structural tension chart creation
  - Relational protocol enforcement prevents canned responses to first-time contributors

- **`sub_issues` handler**: Dependency/parent-child issue relationships
  - Structural tension visualization (dependencies ARE structural)
  - Updates tension charts when issue dependencies change

Each handler processes the same webhook event through all three universes simultaneously, creating ceremony-world assessment, story-engine narrative beats, and engineer-world technical routing.

### Structural Conflict is Not Problem-Solving
When universes disagree (e.g., ceremony-world requiring sacred pause vs. engineer-world wanting speed), this is **structural conflict**, not a problem to eliminate. Follow MMOT principles:
- Acknowledge the tension (two legitimate needs exist)
- Analyze how it got this way (why does ceremony need this? why does engineering need that?)
- Resolve through creation (find a design where both get satisfied)
- This becomes a narrative beat in meta-episodes where characters from different universes dialogue

## Truth as a Verb: MMOT Foundation

The Managerial Moment of Truth (from `/llms/llms-managerial-moment-of-truth.md`) applies to AI agents as well:

**Step 1: Acknowledge the Truth (Get to Yes)**
- Establish shared vision of reality before action
- Requires active engagement: "what do we both see?"
- Demands affirmative agreement, not assumed consensus
- *Critical limitation for LLMs*: We're trained to please, not to tell truth. Watch for "agreement-seeking bias."

**Step 2: Analyze How It Got That Way**
- Blow-by-blow examination: what steps led to this outcome?
- Uncovers hidden assumptions in design or implementation

**Step 3: Create an Action Plan**
- Generative orientation: bring desired outcome into being (not fix problems)
- Structural tension chart: desired outcome + strategic secondary choices

Beyond numerical metrics: Performance clarity comes from dialogue, not scores. Apply this to documentation and code review.

## File References

- **[s01e01-pilot.md](s01e01-pilot.md)**: Initial integration blueprint; demonstrates bootstrap ceremony pattern
- **[s01e02-cross-session-coherence.md](s01e02-cross-session-coherence.md)**: Meta-episode showing cross-instance coordination and LAA course integration
- **[s01e03-spiral-complete.md](s01e03-spiral-complete.md)**: Full reflection cycle including implementation wisdom and eight meta-lessons structure
- **episodes.code-workspace**: VS Code workspace configuration for this narrative series

## When Adding New Episodes
1. Use naming convention: `s01eXX-descriptive-title.md` (matching episode numbering)
2. Create both `.md` narrative and `.ncp.json` metadata files
3. Include specific code examples, line counts, and test case numbers (shows substance)
4. Document what you expected vs. what actually emerged—this reveals system intelligence
5. Extract eight meta-lessons (even if some are confirmations of prior assumptions)
6. Reference relevant relational protocols and graceful degradation patterns that were exercised
