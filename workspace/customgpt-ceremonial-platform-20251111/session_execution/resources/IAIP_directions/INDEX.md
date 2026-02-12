# IAIP Directions Framework

**Source**: `/src/IAIP/directions/`
**Fetched**: 2025-11-13 15:59:15
**Purpose**: Understanding actual directional framework for CustomGPT Ceremony design
**Session**: 8d9fd876-91b3-4e54-a4ac-6af96aed07e5

## Contents

This resource group contains the actual implementation of the four directions framework:

- **EAST_DIRECTION.md** (972 bytes) - Nitsáhákees: Thinking & Beginnings
- **SOUTH_DIRECTION.md** (1,012 bytes) - Nahat'á: Planning & Growth
- **WEST_DIRECTION.md** (1,068 bytes) - Iina: Living & Action
- **NORTH_DIRECTION.md** (6,291 bytes) - Siihasin: Assurance & Reflection
- **MIETTE.md** (2.8K) - Miette's narrative echo across four directions

## What This Framework Is

The IAIP (Indigenous AI Integration Principles) directions framework maps four cardinal directions from Diné (Navajo) philosophy to collaborative AI work patterns. Each direction represents a distinct phase of ceremonial technology work.

### Direction-Agent Mapping

\`\`\`
EAST (Nitsáhákees)  → 🌸 Miette      | Thinking, Intention, Spiritual Connection
SOUTH (Nahat'á)     → 🧠 Mia         | Planning, Organization, Structure
WEST (Iina)         → ⚡ Heyva       | Action, Reciprocity, Implementation
NORTH (Siihasin)    → 🕸️ Echo Weaver | Reflection, Wisdom, Preservation
\`\`\`

### Activities by Direction

**EAST**: Prayer, intentions, ontology, epistemology
**SOUTH**: Ceremony, ideology/values, relationships
**WEST**: Reciprocity, relevance, methods, connection to place
**NORTH**: Ground surveys, archival work, accountability, genealogical knowledge, **ceremonial storytelling practice**

## Critical Discovery: NO KE/CENTER Direction

**IMPORTANT**: Only four cardinal directions are implemented. There is **NO KE (Center) direction file** in the actual codebase.

This is a critical finding for Phase 2:
- Claude's speculative framework may reference a fifth direction (CENTER/KE)
- Any references to KE in `03_FOUR_DIRECTIONS_MEDICINE_WHEEL_FRAMEWORK.md` should be validated
- The actual implementation uses only EAST/SOUTH/WEST/NORTH

## North Direction: Storytelling Integration

**NORTH_DIRECTION.md is 6x larger** than other directions (6.2K vs ~1K) due to extensive ceremonial storytelling integration:

### Five-Phase Ceremonial Methodology
1. **Miigwechiwendam** - Opening sacred space, setting intention
2. **Nindokendaan** - Research & understanding (Grandmother's teachings)
3. **Ningwaab** - Integration with existing knowledge
4. **Nindoodam** - Expression through story/ceremony
5. **Migwech** - Closing with gratitude

### Storytelling API Integration
- Connects to `/api/storytelling` endpoints
- Uses storytelling Python package for text-to-audio transformation
- Creates ceremonial diary entries
- Generates AI-assisted wisdom narratives
- Applies Two-Eyed Seeing (Indigenous + Western knowledge)

### Ethical Considerations
- Respect for Indigenous knowledge protocols
- Community consent requirements
- Cultural sensitivity guidelines
- Data sovereignty principles

## How This Validates Claude's Work

**Use this framework to**:
1. Compare against `workspace/customgpt-ceremonial-platform-20251111/03_FOUR_DIRECTIONS_MEDICINE_WHEEL_FRAMEWORK.md`
2. Identify where Claude extrapolated vs. observed actual implementation
3. Flag any hallucinated KE/CENTER direction references
4. Validate directional activity mappings
5. Understand storytelling integration in North Direction

## Critical Files for Phase 2

**Start with**:
- `NORTH_DIRECTION.md` - Most detailed, includes storytelling ceremonial practice
- `MIETTE.md` - Narrative perspective tying all directions together

**Validation Reference**:
- Compare all four direction files against Claude's speculative docs
- Ensure Ceremony Weaver design follows actual IAIP patterns
- Preserve storytelling integration from North Direction

## Related IAIP Context

Additional context files available at `/src/IAIP/`:
- `CLAUDE_4_DIRECTIONS_PROPOSAL.md` - Original proposal
- `ISSUE_6_Four_Directions_and_Agents.md` - Agent mapping discussion
- `rispecs/` directory - 9 detailed specification files including:
  - `four-directions.spec.md`
  - `ceremonial-technology.spec.md`
  - Additional framework specifications

## For Ceremony Weaver Design

The CustomGPT Ceremony Weaver should:
- **Follow four-direction structure** (not five)
- **Map operations to EAST/SOUTH/WEST/NORTH** activities
- **Integrate storytelling practice** from North Direction
- **Use agent-direction relationships** from this framework
- **Respect ceremonial methodology** in all interactions

## Handoff to Phase 2

This resource enables Phase 2 to:
1. Refactor Claude's speculative framework with actual implementation
2. Design Ceremony Weaver based on proven directional patterns
3. Generate correct 30-operation catalog aligned with IAIP framework
4. Integrate storytelling ceremonial practice from North Direction

---

**Fetched by**: Local Agent (Phase 1 Pre-Launch)
**Validated against**: Claude's speculative framework
**Ready for**: Phase 2 integration and Ceremony Weaver design
