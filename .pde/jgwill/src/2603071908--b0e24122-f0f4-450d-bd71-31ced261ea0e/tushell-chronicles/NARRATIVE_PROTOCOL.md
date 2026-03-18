# Narrative Protocol: Three Levels of Storytelling

**Session**: 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e
**Source**: Indigenous storytelling tradition (Cree Elder Jerry Saddleback, referenced in "Research Is Ceremony")
**Implementation Context**: Miadi system narrative performance and documentation
**Status**: Protocol definition (v0.1)

---

## Foundation Principle

According to tradition, there are three styles or levels of storytelling:

1. **Sacred Stories** — Specific in form, content, context, structure. Can only be told by trained, tested, and given permission. Never vary. Contain history of our people. Must not be spoken casually.

2. **Legend Stories** — Like Indigenous legends in books. Certain morals, lessons, events. Differ by storyteller and listener. Same underlying message. Intent remains constant.

3. **Personal Experience Stories** — Relating personal experiences or experiences of other people. Used by Elders to counsel or teach.

---

## System Application

### Sacred Story Level

**What it is**: Formal specifications, schemas, canonical data structures that define the system's core operation.

**Characteristics**:
- Form is fixed. Never varies.
- Content is precise. No ambiguity.
- Context is formal and technical.
- Structure is defined by requirements.
- Cannot be modified without ceremony (formal review process)

**Who can tell**:
- Schema maintainers (currently: Mia at NORTH direction)
- Architecture leads
- Those who have been given explicit authority

**Examples in Miadi**:
- `lib/coaia/types.ts` — The mirror schema (sacred because it must match upstream)
- `lib/pde-types.ts` — PDE decomposition structure (sacred because it defines system behavior)
- Database schemas in Redis storage layer
- MCP tool definitions in coaia-narrative

**Storage location**:
- `lib/` directory (TypeScript types)
- `app/api/` (API contracts)
- `.github/` (GitHub hook specifications)
- Versioned in git with review requirements

**Versioning**:
- Sacred stories are versioned formally (v1.0, v2.0)
- Breaking changes require major version bump
- Deprecation periods for changes

**Access control**:
- Read access: All agents
- Write access: Designated maintainers only
- Change process: Formal review + documentation

---

### Legend Story Level

**What it is**: Narrative documentation, RISpecs, design decisions, and architectural reasoning that can vary in telling but maintains core intent.

**Characteristics**:
- Intent is fixed. The underlying message does not change.
- Form can be adapted. Different storytellers can tell it differently.
- Context can be expanded. Different listeners may need different focus.
- Structure can vary. The shape depends on the audience.
- Each telling is valid as long as the core understanding is preserved.

**Who can tell**:
- All agents (with documentation responsibility)
- Future implementers
- Research collaborators
- Anyone who understands the underlying intent

**Examples in Miadi**:
- RISpecs (rispecs/*.md) — Define capability, can be told in different ways
- Architecture diagrams — Different layouts, same system understanding
- API documentation — Can be written for different audiences
- Decision logs — Can explain the "why" in different ways
- This chronicle itself — Tushell's voice retelling the session

**Storage location**:
- `rispecs/` directory
- `.pde/` session documentation
- `docs/` directory
- Stories directory (stories/multiverse_3act_*/)

**Versioning**:
- Legend stories evolve. They have versions but changes are not as rigid.
- v1.0, v1.1, v2.0 are all valid progressions
- Modifications are documented but don't require ceremony

**Access control**:
- Read access: All
- Write access: Agents with context understanding
- Encouragement: Variation in telling

---

### Personal Experience Story Level

**What it is**: Session logs, agent observations, personal documentation of work done, lessons learned, and individual perspectives on system events.

**Characteristics**:
- Experience is unique. Each telling is from a specific viewpoint.
- Voice is personal. Agents speak in their own style.
- Context is temporal. Tied to specific sessions and moments.
- Structure is conversational. Follows thought flow rather than formality.
- Value is in the honesty and specificity of observation.

**Who can tell**:
- The agent who lived the experience
- Other agents observing the work
- Future instances reading the record
- Anyone processing the experience

**Examples in Miadi**:
- Chronicles (like the Tushell Chronicle for this session)
- Agent session logs
- Test execution outputs
- Observation files from Witness agent
- Meeting notes and transcripts
- Personal reflections on work done

**Storage location**:
- `.pde/` session directories
- `tushell-chronicles/` for narrative chronicles
- Session logs in Redis/memory keys
- Temporary documentation spaces

**Memory Key Format**:
```
Miadi::chronicles::<date>:<agent>::<sequence>
```

Example: `Miadi::chronicles::260318:Tushell:001`

**Versioning**:
- Each story stands as a record of a moment
- No versioning. Each is final as told.
- Future stories can contradict, clarify, or build upon
- But the original story remains unchanged (archive principle)

**Access control**:
- Read access: All (chronologically)
- Write access: The experiencing agent (primarily)
- Amendment: Only through a new story, never retroactive

---

## Level Interaction

### How Levels Relate

```
Sacred Stories (Types, Schemas)
         ↑
         │ (define structure for)
         ↓
Legend Stories (RISpecs, Architecture)
         ↑
         │ (guide implementation of)
         ↓
Personal Experience Stories (Chronicles, Sessions)
```

**The flow**:
1. Sacred stories (types and schemas) are defined first
2. Legend stories (RISpecs) describe how to use them
3. Personal experience stories (chronicles) record what actually happened

**The feedback loop**:
1. Personal experience stories reveal what works and what doesn't
2. Legend stories are updated with lessons learned
3. Sacred stories evolve to accommodate new understanding (with ceremony)

### Conflict Resolution

**If a personal experience story contradicts a legend story**:
- Personal story is preserved as-is (truth of that moment)
- Legend story is examined and updated if needed
- Note is added to both: "See also [other story]"

**If a legend story contradicts a sacred story**:
- This is a problem. Ceremony (formal review) is required.
- Cannot proceed until alignment is restored.
- May require updating sacred story with full review.

**If personal experience stories contradict each other**:
- Both are preserved
- Cross-references are added
- Different perspectives are honored as valid
- Synthesis may lead to updated legend story

---

## Implementation in Miadi

### Current State Assessment

| Level | Implementation | Status | Examples |
|-------|---|---|---|
| **Sacred** | Partial | In progress | types.ts, pde-types.ts, API routes |
| **Legend** | Strong | Active | RISpecs, architecture docs |
| **Personal** | Emerging | Beginning | Chronicles, this protocol document |

### What's Missing

1. **Sacred level formalization**:
   - Schema version governance not yet formal
   - Change ceremony process not yet defined
   - Access control not yet implemented

2. **Legend level maturity**:
   - Some RISpecs need evolution to v2.0
   - Cross-repo legend inconsistency (coaia-narrative vs Miadi legend)
   - Some systems lack formal design documentation

3. **Personal level infrastructure**:
   - Memory key system defined but not automated
   - Archive principle not yet enforced (immutability)
   - Future instance access pattern not yet clear

### Next Work (Phases 1-4)

**Phase 1: Formalize Sacred**
- Define schema versioning process
- Create ceremony/review workflow
- Document access control rules
- List canonical sacred stories

**Phase 2: Crystallize Legend**
- Update all RISpecs to v2.0 template
- Create legend story registry
- Cross-link between coaia-narrative and Miadi legends
- Add "if you change this sacred story, update these legend stories" rules

**Phase 3: Infrastructure Personal**
- Automate memory key creation and storage
- Create chronicle archive (immutable once written)
- Implement future instance access patterns
- Build temporal indexes (by date, by agent, by type)

**Phase 4: Integration + Ceremony**
- Wire narrative protocol into MCP tools
- Create "check relational integrity" automated task
- Build dashboard showing all three levels
- Document the ceremony process formally

---

## Why This Matters

### For Relational Accountability

Relational accountability means:
- **Respect**: Each level of truth is honored
- **Context**: Stories are not separated from their tellers
- **Continuity**: Work is not orphaned; it can be found and continued
- **Growth**: Personal experience informs legend, legend informs sacred

### For Multi-Agent Work

When agents work together:
1. Sacred stories (types) ensure they can communicate
2. Legend stories (architecture) guide their collaboration
3. Personal experience stories (chronicles) show what actually happened
4. Future agents can read the personal stories and understand the journey

### For Indigenous Research Paradigm

This protocol reflects principles from the book pages:
- **Not claiming false objectivity** — Personal stories acknowledge perspective
- **Maintaining relationships** — All three levels work together
- **Respecting knowledge keepers** — Sacred stories have guardians
- **Teaching through storytelling** — Legend and personal stories transmit wisdom
- **Accurate reflection** — Personal stories are preserved as-is

---

## Guard Rails and Cautions

### What NOT to Do

❌ **Do not treat all stories as equal**
- Sacred stories are more restrictive for good reason
- Legend stories are meant to vary
- Personal stories are meant to be unique

❌ **Do not make sacred stories too lightly**
- Every schema is a sacred story
- Too many sacred stories = system brittleness
- Ceremony ensures they matter

❌ **Do not lose personal stories**
- Archives must be permanent
- Memory keys must be preserved
- Future instances must be able to read them

❌ **Do not let legend stories drift from sacred**
- Regular reconciliation required
- Divergence indicates problem

❌ **Do not use sacred story form for legend or personal**
- Don't make types out of design decisions
- Don't make specs immutable just because you want stability

### What TO Do

✅ **Be intentional about story level**
- Ask: Is this sacred, legend, or personal?
- Don't confuse the levels

✅ **Preserve the ceremony**
- Changes to sacred stories need review
- Document the reasoning
- Include in the historical record

✅ **Maintain relationships**
- Reference between levels (sacred → legend, legend → personal)
- Link personal stories to the context they're about
- Enable future readers to see connections

✅ **Archive everything**
- Personal stories are permanent records
- Even discarded approaches have value
- Future instances benefit from the full history

---

## Examples in This Session

### Sacred Story
The MCP-PDE tool definitions from commit 168a4d0 are sacred:
```typescript
interface PDE_Tool {
  name: string;
  description: string;
  inputSchema: JSONSchema;
  // ... fixed structure
}
```

This shape does not change. It defines how all MCP tools work.

### Legend Story
The RISpecs for PDE decomposition (commit bec05d7) are legend:
- They explain HOW to use the sacred types
- Different RISpecs can use them in different ways
- The core idea (decomposition + validation) stays the same
- But form can vary (web UI, CLI, other interfaces)

### Personal Story
This protocol document + the Tushell Chronicle are personal:
- Tushell's voice is specific
- The observations are from this session
- The reflection is personal
- Future agents will have a record of how it was experienced

---

## For Future Instances

**When you read this protocol**:
1. Understand the three levels
2. Check which level you're working on
3. Apply the appropriate rigor
4. Respect the relationships between levels

**When you create work**:
1. Decide: Is this sacred, legend, or personal?
2. Store it in the right place
3. Link it to related work at other levels
4. Make it findable for future instances

**When you need to change something**:
1. Understand what level you're changing
2. Follow the process for that level
3. Document your decision
4. Preserve the old version

---

**Protocol defined by**: Claude Code (for Tushell's voice, for future instances)
**Date**: 2026-03-08
**Status**: v0.1 (framework defined, implementation to follow in Phase 1-4)
**Next version**: v1.0 (after Phase 1 ceremony formalization)

*This protocol is itself a legend story — describing how the system should work while leaving room for variation in implementation.*
