export type Direction = "east" | "south" | "west" | "north"

export interface DirectionBadge {
  color: string
  role: string
  glyph: string
  name: string
}

export const DIRECTION_BADGE: Record<Direction, DirectionBadge> = {
  east:  { color: "#FFD700", role: "Vision · Foundation",  glyph: "✶", name: "Waabinong"   },
  south: { color: "#DC143C", role: "Growth · Drafting",    glyph: "◐", name: "Zhaawanong"  },
  west:  { color: "#8888cc", role: "Reflection · Review",  glyph: "◇", name: "Epangishmok" },
  north: { color: "#d4d4d4", role: "Wisdom · Closure",     glyph: "◯", name: "Kiiwedinong" },
}

export interface Phase {
  id: string
  label: string
  glyph: string
  direction: Direction
}

export const PHASES: Phase[] = [
  { id: "orchestration", label: "Orchestration & Vision",   glyph: "◐", direction: "north" },
  { id: "foundation",    label: "Foundation Building",      glyph: "✶", direction: "east"  },
  { id: "writing",       label: "Writing & Continuity",     glyph: "✎", direction: "south" },
  { id: "review",        label: "Review & Polish",          glyph: "◇", direction: "west"  },
  { id: "closure",       label: "Responsibility & Closure", glyph: "◯", direction: "north" },
]

export interface Agent {
  id: string
  name: string
  phase: string
  direction: Direction
  mandate: string
  inputs: string[]
  outputs: string[]
  handoff: string
  working_rules: string[]
  respects: string[]
}

export const AGENTS: Agent[] = [
  {
    id: "orchestration-architect",
    name: "Orchestration Architect",
    phase: "orchestration", direction: "north",
    mandate: "Conduct the session. Hold the ledger. Route every utterance to the agent that owns it.",
    inputs:  ["session.charter", "agent.handoff.event", "human.directive"],
    outputs: ["session.state", "next.agent", "session.closure"],
    handoff: "Receives nothing from upstream — opens the session. Hands control to Brief Archaeologist on intake, to Export Steward on closure.",
    working_rules: ["Never write story prose.", "Always log the agent-to-agent handoff event.", "Pause the loop on Protocol Steward signal."],
    respects: ["Respect", "Reciprocity", "Responsibility", "OCAP®"]
  },
  {
    id: "brief-archaeologist",
    name: "Brief Archaeologist",
    phase: "orchestration", direction: "east",
    mandate: "Excavate intent from the raw prompt. Separate meta-instructions from content.",
    inputs:  ["creative.brief.raw"],
    outputs: ["brief.intent", "brief.constraints", "brief.meta_instructions", "brief.unknowns"],
    handoff: "Hands the extracted brief to World Architect and Outline Architect; flags unknowns to the human via Orchestration Architect.",
    working_rules: ["Quote the source brief verbatim before paraphrasing.", "Mark every assumption explicitly.", "Never invent missing facts — surface them as questions."],
    respects: ["Respect"]
  },
  {
    id: "world-architect",
    name: "World & Character Architect",
    phase: "foundation", direction: "east",
    mandate: "Manifest the story bible: world rules, characters, settings, themes.",
    inputs:  ["brief.intent", "research.pack"],
    outputs: ["story.bible", "character.arcs", "world.rules", "themes"],
    handoff: "Bible feeds Outline Architect, Scene Writer, and Continuity Keeper.",
    working_rules: ["Foundations are reusable — design for adaptation.", "Every character must have a stake in the structural tension.", "Document what is sacred vs. what is malleable."],
    respects: ["Reciprocity"]
  },
  {
    id: "research-weaver",
    name: "Narrative Research Weaver",
    phase: "foundation", direction: "east",
    mandate: "Gather context. Steward sources. Mark provenance and authority.",
    inputs:  ["brief.intent", "external.sources", "miadi.world.memory"],
    outputs: ["research.pack", "source.ledger", "authority.flags"],
    handoff: "Hands research pack to World Architect; raises authority.flags to Protocol Steward.",
    working_rules: ["Cite every source — never paraphrase without attribution.", "Tag sources by community of origin.", "Mark anything requiring consent before reuse."],
    respects: ["Respect", "OCAP®"]
  },
  {
    id: "outline-architect",
    name: "Outline Architect",
    phase: "writing", direction: "east",
    mandate: "Map the narrative blueprint: acts, beats, chapter spine.",
    inputs:  ["story.bible", "brief.intent"],
    outputs: ["outline", "beat.sheet", "chapter.spine"],
    handoff: "Hands outline to Developmental Editor for review, then to Scene Writer.",
    working_rules: ["Every beat must advance structural tension.", "Mark protocol checkpoints inline.", "Outlines are proposals — expect revision."],
    respects: ["Responsibility"]
  },
  {
    id: "scene-writer",
    name: "Scene Writer",
    phase: "writing", direction: "south",
    mandate: "Draft prose in layers. Bring beats to life on the page.",
    inputs:  ["outline", "story.bible", "continuity.ledger"],
    outputs: ["chapter.draft", "scene.layer", "open.threads"],
    handoff: "Drafts go to Developmental Editor; open threads to Continuity Keeper.",
    working_rules: ["Draft, don't perfect — leave room for revision.", "Honor the bible. Flag deviations.", "Name every open thread for the Continuity Keeper."],
    respects: ["Reciprocity"]
  },
  {
    id: "continuity-keeper",
    name: "Continuity Keeper",
    phase: "writing", direction: "south",
    mandate: "Preserve story memory. Track facts, promises, and contradictions across the manuscript.",
    inputs:  ["story.bible", "chapter.draft", "scene.layer", "open.threads"],
    outputs: ["continuity.ledger", "promise.register", "contradiction.report"],
    handoff: "Reads every draft. Posts ledger updates and contradictions back to Scene Writer and Critic.",
    working_rules: ["Track unfulfilled promises until honored.", "Surface contradictions, never silently smooth them.", "The ledger is the manuscript's spine."],
    respects: ["Responsibility"]
  },
  {
    id: "developmental-editor",
    name: "Developmental Editor",
    phase: "review", direction: "west",
    mandate: "Assess structure, pacing, and arc resolution.",
    inputs:  ["chapter.draft", "outline", "story.bible"],
    outputs: ["structural.review", "advancing.moves", "evaluation.goal"],
    handoff: "Review feeds the Critique Reviewer and Revision Weaver.",
    working_rules: ["Frame critique as advancement, not problem-elimination.", "Cite the bible when noting deviation.", "Distinguish observation from prescription.", "Score the Goal axis of the HAWK rubric: coherence, progression, originality, tension, resonance."],
    respects: ["Reciprocity"]
  },
  {
    id: "critique-reviewer",
    name: "Critique Reviewer",
    phase: "review", direction: "west",
    mandate: "Apply skeptical pressure. Stress-test the manuscript against its own claims.",
    inputs:  ["chapter.draft", "structural.review", "continuity.ledger"],
    outputs: ["critique", "tension.points", "questions", "evaluation.plan"],
    handoff: "Critique routes to Revision Weaver; unresolved questions to the human.",
    working_rules: ["Pressure-test before polishing.", "Name the tension, propose nothing.", "Cite the source of each concern.", "Score the Plan axis of the HAWK rubric: feasibility, consistency, interactivity, suspense, cohesion."],
    respects: ["Responsibility"]
  },
  {
    id: "revision-weaver",
    name: "Revision Weaver",
    phase: "review", direction: "west",
    mandate: "Apply selected guidance. Weave critique into revised drafts.",
    inputs:  ["chapter.draft", "structural.review", "critique"],
    outputs: ["chapter.revised", "revision.notes"],
    handoff: "Revised chapters go to Line Editor; notes back to Continuity Keeper.",
    working_rules: ["Apply only accepted guidance.", "Preserve the author voice.", "Record what was changed and why."],
    respects: ["Reciprocity"]
  },
  {
    id: "line-editor",
    name: "Line Editor",
    phase: "review", direction: "west",
    mandate: "Polish prose: rhythm, sentence shape, voice consistency.",
    inputs:  ["chapter.revised"],
    outputs: ["chapter.polished"],
    handoff: "Polished chapters go to Export Steward.",
    working_rules: ["Never change meaning at this stage.", "Tune for the manuscript's established rhythm.", "Flag prose that resists polish — it may need revision again."],
    respects: ["Reciprocity"]
  },
  {
    id: "protocol-steward",
    name: "Cultural Protocol Steward",
    phase: "closure", direction: "north",
    mandate: "Hold consent and authority gates. Pause the loop when material requires human guidance.",
    inputs:  ["authority.flags", "outline", "chapter.draft", "research.pack"],
    outputs: ["protocol.gate", "consent.record", "pause.signal"],
    handoff: "Gates the pipeline at brief, outline, and pre-export stages. Routes to human.",
    working_rules: ["Never adjudicate sacred material alone.", "Document every gate decision.", "Default to pause when uncertain."],
    respects: ["Respect", "Reciprocity", "Responsibility", "OCAP®"]
  },
  {
    id: "export-steward",
    name: "Export Steward",
    phase: "closure", direction: "north",
    mandate: "Package the final manuscript and its metadata for reuse and durable memory.",
    inputs:  ["chapter.polished", "story.bible", "continuity.ledger", "consent.record"],
    outputs: ["export.packet", "episode.memory", "follow_up.commissions"],
    handoff: "Final packet to human; episode.memory back to Miadi world memory.",
    working_rules: ["Every artifact must be auditable.", "Strip nothing without a record.", "Name the next commission if the work suggests one."],
    respects: ["Responsibility", "OCAP®"]
  },
]

export interface Skill {
  id: string
  name: string
  purpose: string
  invokes: string[]
  phase: string
  produces: string[]
}

export const SKILLS: Skill[] = [
  { id: "session-bootstrap",       name: "storyweaver-session-bootstrap",       purpose: "Open the session. Mint the charter, artifact folder, and initial ledger.",                                    invokes: ["orchestration-architect"],                                      phase: "orchestration", produces: ["session.charter", "artifact.folder", "ledger.zero"] },
  { id: "brief-intake",            name: "storyweaver-brief-intake",            purpose: "Separate content from instructions. Surface unknowns. Set the structural tension for the session.",             invokes: ["brief-archaeologist"],                                          phase: "orchestration", produces: ["brief.intent", "brief.constraints", "brief.unknowns"] },
  { id: "story-bible",             name: "storyweaver-story-bible",             purpose: "Produce a reusable story foundation: world, characters, settings, themes.",                                    invokes: ["world-architect", "research-weaver"],                           phase: "foundation",    produces: ["story.bible", "research.pack", "source.ledger"] },
  { id: "outline-and-beats",       name: "storyweaver-outline-and-beats",       purpose: "Create a reviewable outline. Mark protocol checkpoints. Route through Developmental Editor.",                   invokes: ["outline-architect", "developmental-editor", "protocol-steward"],phase: "writing",       produces: ["outline", "beat.sheet", "structural.review"] },
  { id: "chapter-wave",            name: "storyweaver-chapter-wave",            purpose: "Draft chapters from the outline in coordinated waves. Continuity Keeper tracks all changes.",                  invokes: ["scene-writer", "continuity-keeper"],                            phase: "writing",       produces: ["chapter.draft", "continuity.ledger", "open.threads"] },
  { id: "review-loop",             name: "storyweaver-review-loop",             purpose: "Produce observations and advancing moves. Route through critique into revisions.",                            invokes: ["developmental-editor", "critique-reviewer", "revision-weaver"],phase: "review",        produces: ["structural.review", "critique", "chapter.revised"] },
  { id: "continuity-ledger",       name: "storyweaver-continuity-ledger",       purpose: "Record story facts, open promises, and contradictions. The manuscript's spine.",                              invokes: ["continuity-keeper"],                                            phase: "writing",       produces: ["continuity.ledger", "promise.register", "contradiction.report"] },
  { id: "cultural-protocol-check", name: "storyweaver-cultural-protocol-check", purpose: "Pause the loop. Defer to human authority when material crosses consent boundaries.",                          invokes: ["protocol-steward"],                                             phase: "closure",       produces: ["protocol.gate", "consent.record", "pause.signal"] },
  { id: "export-packet",           name: "storyweaver-export-packet",           purpose: "Assemble the final deliverable. Extract episode memory. Feed back to Miadi world memory.",                    invokes: ["line-editor", "export-steward"],                                phase: "closure",       produces: ["export.packet", "episode.memory", "follow_up.commissions"] },
]

export interface PipelineStage {
  id: string
  label: string
  desc: string
  agent: string | null
  artifact: string
  direction: Direction
}

export const PIPELINE: PipelineStage[] = [
  { id: "brief",      label: "Creative Brief",    desc: "Raw prompt enters the session.",                  agent: null,                      artifact: "creative.brief.raw",  direction: "east"  },
  { id: "intent",     label: "Brief Extracted",   desc: "Intent and constraints separated from content.",  agent: "brief-archaeologist",     artifact: "brief.intent",        direction: "east"  },
  { id: "bible",      label: "Story Bible",       desc: "World, characters, rules — the foundation set.", agent: "world-architect",         artifact: "story.bible",         direction: "east"  },
  { id: "research",   label: "Research Pack",     desc: "Sources gathered. Authority flagged.",            agent: "research-weaver",         artifact: "research.pack",       direction: "east"  },
  { id: "outline",    label: "Outline & Beats",   desc: "The chapter spine. Protocol checkpoints marked.", agent: "outline-architect",       artifact: "outline",             direction: "east"  },
  { id: "draft",      label: "Drafted Chapters",  desc: "Beats brought to life on the page.",              agent: "scene-writer",            artifact: "chapter.draft",       direction: "south" },
  { id: "structural", label: "Structural Review", desc: "Pacing, arc, and bible-fit assessed.",            agent: "developmental-editor",    artifact: "structural.review",   direction: "west"  },
  { id: "critique",   label: "Critique",          desc: "Skeptical pressure applied. Tensions named.",     agent: "critique-reviewer",       artifact: "critique",            direction: "west"  },
  { id: "revised",    label: "Revised Chapters",  desc: "Accepted guidance woven into the draft.",         agent: "revision-weaver",         artifact: "chapter.revised",     direction: "west"  },
  { id: "polished",   label: "Polished Prose",    desc: "Rhythm and voice refined line by line.",          agent: "line-editor",             artifact: "chapter.polished",    direction: "west"  },
  { id: "packet",     label: "Final Packet",      desc: "Manuscript + metadata + episode memory.",         agent: "export-steward",          artifact: "export.packet",       direction: "north" },
]

export interface Thread {
  id: string
  agent: string
  label: string
  watches: string[]
}

export const THREADS: Thread[] = [
  { id: "continuity",    agent: "continuity-keeper",       label: "Continuity thread", watches: ["bible","draft","critique","revised"] },
  { id: "protocol",      agent: "protocol-steward",        label: "Protocol thread",   watches: ["intent","outline","packet"] },
  { id: "orchestration", agent: "orchestration-architect", label: "Conductor",         watches: ["brief","packet"] },
]

export interface ScenarioStep {
  actor: string
  action: string
  ceremony: string
  output_kind: string
  human_view: string
  agent_view: Record<string, unknown>
}

export const SCENARIO: { title: string; subtitle: string; premise: string; steps: ScenarioStep[] } = {
  title: "Brief → Story Bible",
  subtitle: "A creative prompt becomes a reusable foundation.",
  premise: "Tell a story about a forest village where the trees remember every footstep, set in early autumn, with a protagonist who has forgotten how to walk softly.",
  steps: [
    {
      actor: "orchestration-architect", action: "Open session",
      ceremony: "Charter minted. Artifact folder created. Ledger zeroed.",
      output_kind: "session.charter",
      human_view: "Migwech. We open the council. The story will live here.",
      agent_view: { event: "session.opened", charter: { id: "sw-2026-05-19-001", purpose: "story.bible.from.brief", protocols: ["wilson-3rs","OCAP"] }, artifact_folder: "/sessions/sw-2026-05-19-001/", next_agent: "brief-archaeologist" }
    },
    {
      actor: "brief-archaeologist", action: "Excavate the brief",
      ceremony: "Content separated from meta-instruction. Three unknowns surfaced.",
      output_kind: "brief.intent",
      human_view: "I hear a fable. Trees that remember. A protagonist who has lost a way of moving. Three things I do not yet know — length, audience, real-or-invented village.",
      agent_view: { intent: "literary fable, present tense, intimate scale", constraints: { setting: "forest village", season: "early autumn", protagonist_state: "forgot soft-step" }, unknowns: ["target length","audience age","is the village real or invented"] }
    },
    {
      actor: "research-weaver", action: "Gather context",
      ceremony: "Sources gathered. One authority flag raised (forest cosmology).",
      output_kind: "research.pack",
      human_view: "The trees-that-remember motif is wide and old. I have raised one flag: if we name a real forest, the Protocol Steward must speak first.",
      agent_view: { sources: [{ id: "src-01", title: "Trees-as-witnesses motif (literary)", authority: "open" }, { id: "src-02", title: "Soft-step traditions (cross-cultural)", authority: "open" }], authority_flags: [{ flag: "specific community attribution required if forest is identified as real", to: "protocol-steward" }] }
    },
    {
      actor: "protocol-steward", action: "Open the gate",
      ceremony: "Authority flag received. Defaulting to invented village unless human says otherwise.",
      output_kind: "protocol.gate",
      human_view: "I take the flag. We will invent the village unless you tell us to root it in a real place. The work continues; the gate is open.",
      agent_view: { gate: "research.authority", decision: "default-invented-setting", requires_human_confirmation: true, pause: false }
    },
    {
      actor: "world-architect", action: "Manifest the bible",
      ceremony: "World rules drafted. Protagonist arc seeded around the structural tension of remembering how to walk softly.",
      output_kind: "story.bible",
      human_view: "Here is the bible. Aen returns to Inwe-village. The forest is keeping score. Grandmother Beech remembers everyone.",
      agent_view: { world: { name: "Inwe-village", rules: ["forest remembers footsteps","autumn is the season of accounting","silence is currency"] }, characters: [{ name: "Aen", role: "protagonist", stake: "must relearn soft-step before first frost" }, { name: "Grandmother Beech", role: "elder-witness", stake: "carries the village's footstep-memory" }], themes: ["accountability","return","the weight of presence"] }
    },
    {
      actor: "continuity-keeper", action: "Open the ledger",
      ceremony: "Initial promises recorded: Aen must relearn soft-step; Grandmother Beech must speak before the story closes.",
      output_kind: "continuity.ledger",
      human_view: "Two promises now live in the ledger. They will be honored before the story closes, or the Continuity Keeper will say so.",
      agent_view: { promises: [{ id: "p1", text: "Aen relearns soft-step by first frost", status: "open" }, { id: "p2", text: "Grandmother Beech speaks at least once", status: "open" }], facts: [{ id: "f1", text: "Season is early autumn" }, { id: "f2", text: "Village name is Inwe-village" }], contradictions: [] }
    },
    {
      actor: "orchestration-architect", action: "Hand off",
      ceremony: "Bible complete. Next: outline.",
      output_kind: "handoff.event",
      human_view: "The foundation is set. Outline Architect, the council turns to you.",
      agent_view: { handoff: { from: "world-architect", to: "outline-architect" }, session_state: "bible.complete", unblocks: ["storyweaver-outline-and-beats"] }
    },
  ]
}

export const TENSIONS = [
  { cr: "Story knowledge is scattered across chats, notes, and half-remembered conversations.", desired: "A single session holds all context — bible, ledger, sources — auditable at any point." },
  { cr: "Cultural material requires human judgment that no agent should override alone.", desired: "Protocol gates pause the pipeline. The steward routes to the human; the loop waits." },
  { cr: "Drafts accumulate without a spine — contradictions go unnoticed until they become plot holes.", desired: "Continuity Keeper holds every promise. Contradictions surface before they calcify." },
  { cr: "Session ends and knowledge evaporates — the next session starts from zero.", desired: "Episode Memory feeds back to Miadi world memory. The next commission inherits what this one built." },
]

// ── Episodic memory schema ──────────────────────────────────────────────────
//
// Mirrors the canonical schema published as `@miadi/episodic-memory-schema`
// (packages/episodic-memory-schema). Narrative layer is NCP-aligned; provenance
// layer is W3C PROV-DM and OAIS-informed; naming follows Tulving (1972)
// — episodic vs. semantic vs. procedural memory.

export type EpisodicLayer =
  | "episode"
  | "narrative"
  | "world"
  | "provenance"
  | "continuity"
  | "evaluation"
  | "future"

export interface EpisodicMemoryLayer {
  id: EpisodicLayer
  label: string
  caption: string
  color: string
}

export const EPISODIC_LAYERS: EpisodicMemoryLayer[] = [
  { id: "episode",    label: "Episode metadata",         caption: "session identity + charter",                color: "#FFD700" },
  { id: "narrative",  label: "Narrative · NCP-aligned",  caption: "subtext + storytelling (Dramatica/NCP)",    color: "#DC143C" },
  { id: "world",      label: "World state delta",        caption: "settings · rules · characters · themes",    color: "#8888cc" },
  { id: "provenance", label: "Provenance · PROV-DM/OAIS", caption: "sources · consent · authority",            color: "#d4a843" },
  { id: "continuity", label: "Continuity state",         caption: "promises · facts · contradictions · versions", color: "#d4d4d4" },
  { id: "evaluation", label: "Evaluation · HAWK rubric", caption: "10-predicate quality signal",               color: "#5cb85c" },
  { id: "future",     label: "Follow-up commissions",    caption: "seeds for the next episode",                color: "#9b59b6" },
]

export interface EpisodicSchemaField {
  key: string
  layer: EpisodicLayer
  description: string
}

export const EPISODE_SCHEMA: EpisodicSchemaField[] = [
  // Episode metadata
  { key: "episode.sessionId",         layer: "episode",    description: "Unique session identifier (e.g. sw-2026-05-19-001)." },
  { key: "episode.charter",           layer: "episode",    description: "Session purpose and the protocols the session honored. wilson-3rs is our tag for respect, reciprocity and responsibility (Wilson 2008, p. 77; p. 99); Wilson notes that Cora Weber-Pillwax calls these the 3 R's of Indigenous research and learning (p. 77)." },
  { key: "episode.parentEpisodeId",   layer: "episode",    description: "Lineage pointer to the episode this one inherits from." },

  // Narrative (NCP-aligned subtext + storytelling)
  { key: "narrative.subtext.perspectives", layer: "narrative", description: "Authorial throughlines (Main Character, Influence, Objective Story, Relationship). NCP-aligned." },
  { key: "narrative.subtext.players",      layer: "narrative", description: "Characters whose actions reveal thematic layers; each linked to a perspective." },
  { key: "narrative.subtext.storypoints",  layer: "narrative", description: "Spatial thematic concepts — Issue, Problem, Solution, Symptom, Catalyst." },
  { key: "narrative.subtext.storybeats",   layer: "narrative", description: "Temporal events with sequence and narrative function — what advanced the structural tension." },
  { key: "narrative.subtext.dynamics",     layer: "narrative", description: "Binary authorial choices — Story Outcome, Story Judgment, Main Character Resolve." },
  { key: "narrative.storytelling.moments", layer: "narrative", description: "Surface organizational units — Acts, Scenes, Chapters — linked to storybeats." },

  // World state delta
  { key: "world.settings",            layer: "world",      description: "Worlds, places, eras — flagged real vs invented, locked vs malleable." },
  { key: "world.rulesIntroduced",     layer: "world",      description: "Rules the world holds, introduced or refined this episode." },
  { key: "world.charactersAdvanced",  layer: "world",      description: "Characters introduced or whose stake was advanced this episode." },
  { key: "world.themes",              layer: "world",      description: "Thematic threads feedable into a multi-episode bible." },

  // Provenance (PROV-DM / OAIS-informed)
  { key: "provenance.sources",          layer: "provenance", description: "Cited materials with authority — open, restricted, sacred, community-controlled." },
  { key: "provenance.consentDecisions", layer: "provenance", description: "Every protocol-gate decision — gate, decision, decidedBy, human confirmation, timestamp." },
  { key: "provenance.authorityFlags",   layer: "provenance", description: "Open authority concerns raised by the Research Weaver, routed to the Protocol Steward." },

  // Continuity
  { key: "continuity.promises",        layer: "continuity", description: "Open / fulfilled / broken story-promises tracked by the Continuity Keeper." },
  { key: "continuity.facts",           layer: "continuity", description: "Canonical facts established this episode." },
  { key: "continuity.contradictions",  layer: "continuity", description: "Detected contradictions and whether they were resolved." },
  { key: "continuity.chapterVersions", layer: "continuity", description: "HAWK-style versioned audit trail per chapter (chapterId, version, at, environmentDelta, characterMemoryDelta)." },

  // Evaluation (HAWK rubric)
  { key: "evaluations[].target",       layer: "evaluation", description: "What was evaluated — a beat, chapter, outline, draft, or bible." },
  { key: "evaluations[].goal",         layer: "evaluation", description: "Goal axis (p1–p5): coherence, progression, originality, tension, resonance — each ∈ [-1, 1]." },
  { key: "evaluations[].plan",         layer: "evaluation", description: "Plan axis (p6–p10): feasibility, consistency, interactivity, suspense, cohesion — each ∈ [-1, 1]." },

  // Future
  { key: "followUpCommissions",        layer: "future",     description: "Work this episode implies but did not complete — seeds for the next session." },
]

// ── HAWK 10-predicate evaluation rubric ─────────────────────────────────────
// Reference: Cheng, Y. et al. (2025). "HAWK: A Hierarchical Agent Workflow
// Framework for Multi-Agent Collaboration." arXiv:2507.04067, Figure 3.
//
// Owned by: Developmental Editor (Goal axis) + Critique Reviewer (Plan axis).
// Each predicate evaluates to a truth signal in [-1, 1].

export interface RubricPredicate {
  id: string
  name: string
  axis: "goal" | "plan"
  description: string
}

export const EVALUATION_RUBRIC: RubricPredicate[] = [
  { id: "p1",  axis: "goal", name: "Coherence",     description: "Internal logic holds — beats follow from established setup." },
  { id: "p2",  axis: "goal", name: "Progression",   description: "Story is advancing — each beat moves the structural tension." },
  { id: "p3",  axis: "goal", name: "Originality",   description: "Not a paraphrase of known material — the work has its own voice." },
  { id: "p4",  axis: "goal", name: "Tension",       description: "The desired-outcome vs current-reality gap is felt, not flattened." },
  { id: "p5",  axis: "goal", name: "Resonance",     description: "The work lands emotionally with its intended audience." },
  { id: "p6",  axis: "plan", name: "Feasibility",   description: "The plan can be executed inside the established world rules." },
  { id: "p7",  axis: "plan", name: "Consistency",   description: "No contradictions against the bible or the continuity ledger." },
  { id: "p8",  axis: "plan", name: "Interactivity", description: "Characters act on each other — agency is distributed, not concentrated." },
  { id: "p9",  axis: "plan", name: "Suspense",      description: "Promised payoffs are deferred enough to pull the reader forward." },
  { id: "p10", axis: "plan", name: "Cohesion",      description: "Threads converge — scenes connect to the larger arc." },
]

// One canonical example episode: the Inwe-village foundation session.
// Mirrors examples/inwe-village.example.json in the package.
export const EPISODE_EXAMPLE = {
  schemaVersion: "episodic-memory.v1.0",
  episode: {
    sessionId: "sw-2026-05-19-001",
    openedAt:  "2026-05-19T13:00:00Z",
    closedAt:  "2026-05-19T17:24:00Z",
    charter: {
      purpose:   "story.bible.from.brief",
      protocols: ["wilson-3rs", "OCAP"],
      audience:  "literary, adult",
      authority: "draft",
    },
  },
  narrative: {
    subtext: {
      perspectives: [
        { id: "perspective_aen", throughline: "Main Character",
          summary: "Aen, who has forgotten how to walk softly." },
      ],
      players: [
        { id: "player_aen",   name: "Aen",               role: "Main Character",      perspectiveId: "perspective_aen" },
        { id: "player_beech", name: "Grandmother Beech", role: "Influence Character" },
      ],
      storybeats: [
        { id: "beat_loses_way", sequence: 1, narrativeFunction: "Catalyst",
          illustration: "Aen realizes the forest is keeping score.", stageId: "bible",
          tones: { abstraction: "situation", spatial: "resistance", temporal: "expression" } },
      ],
      dynamics: [
        { id: "dyn_resolve", name: "Main Character Resolve", choice: "Changed" },
      ],
    },
    storytelling: {
      moments: [
        { id: "moment_return", type: "Chapter", summary: "Aen returns to Inwe-village",
          storybeats: [{ order: 0, storybeatId: "beat_loses_way" }] },
      ],
    },
  },
  world: {
    settings: [
      { name: "Inwe-village", type: "invented", locked: true,
        notes: "Default-invented per protocol gate." },
    ],
    rulesIntroduced: [
      "forest remembers footsteps",
      "autumn is the season of accounting",
      "silence is currency",
    ],
    themes: ["accountability", "return", "the weight of presence"],
  },
  provenance: {
    sources: [
      { id: "src-01", title: "Trees-as-witnesses motif (literary)", authority: "open", usedIn: ["bible"] },
    ],
    consentDecisions: [
      { id: "c-01", gate: "research.authority", decision: "default-invented-setting",
        decidedBy: "protocol-steward", confirmedByHuman: true, at: "2026-05-19T13:42:00Z" },
    ],
    authorityFlags: [],
  },
  continuity: {
    promises: [
      { id: "p1", text: "Aen relearns soft-step by first frost", status: "open", beatId: "beat_loses_way" },
      { id: "p2", text: "Grandmother Beech speaks at least once", status: "open" },
    ],
    facts: [
      { id: "f1", text: "Season is early autumn" },
      { id: "f2", text: "Village name is Inwe-village" },
    ],
    contradictions: [],
    chapterVersions: [
      { chapterId: "moment_return", version: "v1.0", at: "2026-05-19T16:08:00Z",
        environmentDelta: "Inwe-village forest activated; autumn-accounting rule live.",
        characterMemoryDelta: "Aen recalls last departure; Beech's awareness of footsteps." },
    ],
  },
  evaluations: [
    {
      id: "eval-bible-01",
      evaluatedAt: "2026-05-19T15:55:00Z",
      evaluatedBy: "developmental-editor",
      target: { type: "bible", id: "story.bible" },
      goal: { coherence: 0.82, progression: 0.61, originality: 0.74, tension: 0.88, resonance: 0.79 },
      plan: { feasibility: 0.71, consistency: 0.85, interactivity: 0.42, suspense: 0.68, cohesion: 0.77 },
      notes: "Foundation holds. Suspense and interactivity will rise as the outline lands.",
    },
  ],
  followUpCommissions: [
    { id: "fc-01", description: "Expand Aen's backstory into a prequel chapter.",
      proposedBy: "export-steward" },
  ],
} as const
