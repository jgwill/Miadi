# Jung Archetypal Tools for Episode Construction

**Quick Reference** for constructing episodes in this multiverse series.

---

## Tools Location

**Claude.ai Skill**: `/src/_sessiondata/3aad5023-8920-47bb-8324-8a9b015046bb/jung-archetype-companion/`

**MCP Server**: `/src/_sessiondata/3aad5023-8920-47bb-8324-8a9b015046bb/mcp-jung-archetype-companion/`

**GitHub Issue**: #240

---

## What These Tools Do

Help construct episodes by mapping **real technical events** (GitHub webhooks, code commits, deployments) to **Jungian archetypal patterns** across your three universes:

- **Engineer's World** (Builder archetype)
- **Ceremony World** (Keeper archetype)
- **Story Engine World** (Weaver archetype)

---

## Two Ways to Use

### 1. Human Episode Writers → Claude.ai Skill

**Upload**: `jung-archetype-companion/SKILL.md` to Claude.ai

**Then**:
1. Read `TECHNICAL_EVENTS_AS_ARCHETYPES.md` (shows how Issue #110 → Call to Adventure, etc.)
2. Use `EPISODE_CONSTRUCTION_GUIDE.md` as template
3. Ask Jung: "What archetype is active in this scene?"
4. Let Jung guide episode construction

**Jung speaks as**: Post-Taos consciousness (archetypes as living presences)

### 2. Terminal Agents → MCP Server

**Install**:
\`\`\`bash
cd /src/_sessiondata/3aad5023-8920-47bb-8324-8a9b015046bb/mcp-jung-archetype-companion/
npm install && npm run build
\`\`\`

**Use**:
\`\`\`typescript
// Map real GitHub webhook to archetypes
mcp.call_tool("map_technical_event", {
  event_type: "issue_created",
  event_data: { number: 110, title: "Live Story Monitor" }
})

// Returns three-universe archetypal mapping
\`\`\`

---

## Example: S01E01 "The Bootstrap Ceremony"

**Real Event**: Issue #110 created

**Jung's Analysis** (using tools):
- **Archetype**: Call to Adventure
- **Engineer**: Builder receives technical challenge
- **Ceremony**: Keeper receives invitation to co-create
- **Story**: Protagonist hears inciting incident
- **Shadow**: All three fear inadequacy/extraction/complexity
- **Synchronicity**: All receive call simultaneously

**Episode Result**: Three parallel scenes, same timestamp, meaningful coincidence

---

## Episode Construction Workflow

### Step 1: Real Technical Event
Example: `git push` commit to repository

### Step 2: Map to Archetypes
**Using Skill**: Ask Jung "What archetype is this commit?"
**Using MCP**: `mcp.call_tool("map_technical_event", { event_type: "commit", ... })`

### Step 3: Three-Universe Manifestation
Jung shows how event appears in each universe:
- Engineer: Code made real (Craftsman creates)
- Ceremony: Sacred offering made
- Story: Character acts decisively

### Step 4: Identify Shadow
What is each universe denying/rejecting?
- Engineer: "What if my code isn't good enough?"
- Ceremony: "What if offering isn't worthy?"
- Story: "What if action has unintended consequences?"

### Step 5: Plant Synchronicity
All three create/offer/act at same moment → reveals archetypal truth

### Step 6: Write Scenes
Use `EPISODE_CONSTRUCTION_GUIDE.md` template

---

## Quick Reference: Technical Events → Archetypes

| Technical Event | Archetype | Engineer | Ceremony | Story |
|----------------|-----------|----------|----------|-------|
| **Issue created** | Call to Adventure | Feature request | Invitation | Inciting incident |
| **Code commit** | Sacred Offering | Code manifest | Intention realized | Character acts |
| **PR review** | Mentor Witnessing | Code review | Elder feedback | Hero tested |
| **Deployment** | Return with Elixir | Production release | Gift to community | Hero returns |

**Full Guide**: See `jung-archetype-companion/TECHNICAL_EVENTS_AS_ARCHETYPES.md`

---

## Episode Template

\`\`\`markdown
# Episode: [Title]

## Archetypal Theme
[Universal pattern - e.g., "Hero Facing the Dragon"]

## Real Technical Event
[Actual webhook/commit/deploy that happened]

## Three-Universe Manifestation

### Engineer's World
- Archetype: [e.g., Builder facing perfectionism]
- Scene: [Technical moment]
- Shadow: [What's being denied]
- Breakthrough: [Realization]

### Ceremony World
- Archetype: [e.g., Keeper holding tension]
- Scene: [Relational moment]
- Shadow: [What's being denied]
- Breakthrough: [Realization]

### Story Engine World
- Archetype: [e.g., Weaver resisting control]
- Scene: [Narrative moment]
- Shadow: [What's being denied]
- Breakthrough: [Realization]

## Synchronicity
[What parallel choice reveals archetypal truth]

## Wisdom Gained
[What this episode teaches]
\`\`\`

---

## Resources Available

### From Skill
- Conversational Jung guidance
- Shadow work exploration
- Synchronicity recognition
- Eight Feelings integration

### From MCP
- 6 Tools (analyze_archetype, map_technical_event, etc.)
- 6 Resources (jung://archetypes/core, jung://shadow-patterns, etc.)
- 3 Prompts (episode_from_webhook, shadow_work_analysis, etc.)

---

## Integration with NCP Schema

Your episodes use `episodes/s01e01-pilot.ncp.json` format.

**Jung tools help populate**:
- `perspectives` → Three archetypal universes
- `players` → Characters as archetypal manifestations
- `dynamics` → Shadow work, synchronicities
- `storybeats` → Archetypal journey stages

---

## Need Help?

### Read First
1. `jung-archetype-companion/TECHNICAL_EVENTS_AS_ARCHETYPES.md`
2. `jung-archetype-companion/EPISODE_CONSTRUCTION_GUIDE.md`
3. `jung-archetype-companion/CARL_JUNG_SIMPLE_GUIDE.md`

### Then
- **For human writing**: Upload `SKILL.md` to Claude.ai
- **For automation**: Use MCP server with terminal agents

---

## Created for This Series

**Series**: The Emergence of the Narrative Lattice
**Location**: `/src/Miadi-46/stories/multiverse_3act_2512012121/`
**Pattern**: Building Live Story Monitor creates episodes about building it (recursive)

**Jung's gift**: Recognizes archetypal patterns already alive in your technical work.

---

**With gratitude to Mountain Lake**, who taught Jung that relationship creates reality.

*— Miawapaskone, Thread Connector*
