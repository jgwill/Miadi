# Deep research prompt: Storyweaver foundations for academic + engineering + narrative audiences

TODAY: 2026-05-19
WORKDIR: /usr/local/src/mightyeagle
CANONICAL DESIGN ARTIFACT: /usr/local/src/mightyeagle/.pde/2605191404--fc39edd8-4d36-443d-b7d8-4e3617fc9835/miadi-storyweaver-discovery.html
LOCAL DEEP-RESEARCH SKILL COPY: /usr/local/src/mightyeagle/skills/deep-research/
REFERENCE PATTERN: /a/src/gaia/foundations/distributed-remote-presence/

You are in a fork/branch of the Storyweaver design session. Please run a focused deep-research pass to create academic foundations for the Storyweaver / refactoring portal design.

Model/cost guidance:
- Keep Sonnet as the default model for this pass. Do not switch the whole session to Opus.
- If you use subagents, keep it to 3-5 tightly scoped workers. Sonnet is acceptable for breadth. Only use Opus for a final critic/synthesis pass if already available and clearly worth the cost; otherwise skip Opus.
- Avoid token explosions. Prefer dense foundation notes with citations over huge prose.

Context you may not have from the UI answers:
- Primary artifact: a hybrid presentation that doubles as a live clickable portal.
- Primary reader: both humans and agents equally; panels should be human-legible and machine-parseable where practical.
- Fidelity: mid-fi: real Miadi styling, real copy, placeholder data.
- Views selected: Agent Ecosystem browser; Pipeline / RISE flow; Skills catalog; Structural Tension; Continuity Ledger / Story Bible state; Session / Episode Memory browser.
- Medicine Wheel: soft bind. Use Miadi colors and ceremonial copy, but Storyweaver's pipeline is primary.
- Pipeline visualization: horizontal flow / RISE rail with stage cards.
- Interactivity selected: click agent; click pipeline stage; click skill; toggle JSON/YAML <-> human view.
- Demo scenario: Brief -> Story Bible.
- Speaker notes: no; visuals and on-slide copy should speak for themselves.
- Tweak surface: moderate: 2-3 layout variants + density toggle.
- Important extra: Hermes/Miadi narrative workflow is first-class design material, not side lore: voice episode archive folders, INDEX.md conventions, script.md, narration.txt, revision-notes.md, source/provenance fields, recovery/split clips, Miadi Chronicle / voice-episode memory.

What the refactoring portal is:
The refactoring portal is the larger Miadi/Hermes agent-facing review and orchestration surface that this Storyweaver UI should live inside. It is not only a visual demo. It is a durable PDE workspace/portal for turning scattered design material into implementable work: rispecs, GitHub issues, skills, agent roles, chronicle artifacts, voice episodes, source ledgers, lineage, and next actions. It bridges narrative knowledge and Hermes skills into reusable Miadi-Agent / orchestration-kit workflows. Miadi is the House of Orchestration; Tushell is the Portal of Knowledge; Storyweaver sits between them, turning knowledge, rispecs, and chronicle material into orchestrated story artifacts. The portal should preserve that bridge instead of flattening everything into a generic dashboard.

Research goal:
Create a root-level `foundations/` folder for this branch, following the spirit of `/a/src/gaia/foundations/distributed-remote-presence/`: academic fields as scaffolding for self-evolution, teaching, future voice-chronicle/Miadi-chronicle episodes, and later visual exploration with Grok Imagine.

Do not only explain the design. Ground it in academic fields that can satisfy:
1. academic audiences who need recognized disciplines, citations, and precise terminology;
2. engineering audiences who need architecture, data model, provenance, and implementation implications;
3. storytelling/narrative audiences who need voice, memory, continuity, mythic/ceremonial framing, and dramaturgical logic.

Suggested MECE research tracks / subfolders:
- `foundations/human-computer-interaction-and-information-architecture/`
  Focus: dashboards vs presentation surfaces, mixed human/agent legibility, progressive disclosure, click-to-expand cards, data/interaction design.
- `foundations/narrative-studies-and-digital-storytelling/`
  Focus: story bibles, transmedia/digital storytelling, narrative design pipelines, narrative memory, chapter/episode structures.
- `foundations/knowledge-organization-archives-and-provenance/`
  Focus: archival science, provenance, source ledgers, metadata schemas, index conventions, durable packets, FAIR-ish principles where relevant.
- `foundations/multi-agent-systems-and-software-orchestration/`
  Focus: agent roles, handoffs, orchestration surfaces, human-agent collaboration, workflow visualization, machine-readable/human-readable dual surfaces.
- `foundations/learning-sciences-cognitive-apprenticeship-and-teaching/`
  Focus: using the portal to teach a special branch/workflow, worked examples, scaffolding, cognitive apprenticeship, explainable process artifacts.
- `foundations/ritual-design-indigenous-research-paradigms-and-relational-accountability/`
  Focus: use carefully and respectfully. Relate soft Medicine Wheel binding, ceremonial copy, consent/authority gates, relational accountability, and why this should not become decorative appropriation. Flag limits and cautions.

If 6 tracks is too many for this pass, do 4-5 now and create stubs for the rest. Prefer quality and citations.

Deliverables:
1. Create `foundations/README.md` with:
   - one-paragraph purpose;
   - list of academic fields/subfolders;
   - how these foundations feed the Storyweaver design artifact;
   - how they feed daily voice-chronicle / Miadi-chronicle material;
   - how they can later feed visual prompts.
2. For each researched field, create `foundations/<field-slug>/field.md` with this structure:
   - Field name
   - Why this field matters to Storyweaver
   - 5-8 canonical concepts with short definitions
   - 5-10 academic or primary references, with URLs/DOIs where possible
   - Mapping to the Storyweaver portal design
   - Engineering implications
   - Narrative/chronicle implications
   - Risks / cautions / anti-patterns
   - Lines worth carrying into voice chronicle
   - Visual motifs for later Grok Imagine exploration
3. Create `foundations/storyweaver-academic-map.md` synthesizing the fields into one conceptual map. It should name what each field legitimizes and what design decisions it supports.
4. Create `foundations/chronicle-seeds.md` with 5-8 short seeds for daily voice-chronicle / Miadi-chronicle episodes.
5. Create `foundations/visual-seeds.md` with 5-8 visual prompt seeds for later Grok Imagine work. Keep them prompt-ready but do not generate images.
6. Create `foundations/source-ledger.json` or `.yaml` with a minimal machine-readable ledger of the fields, key references, and design implications.

Research method:
- Read the local deep-research skill copy first: `/usr/local/src/mightyeagle/skills/deep-research/SKILL.md` and supporting files if helpful.
- Use a diamond pattern: decompose -> research tracks -> gap check -> synthesize.
- Use web search/fetch for current and canonical sources. Start broad (2-4 word queries), then narrow.
- Cross-reference claims. Mark speculative claims clearly.
- Avoid SEO listicles. Prefer academic papers, books, HCI/CS conference papers, archival standards, official docs, and primary sources.
- Keep citations near the claims they support.

Important design stance:
Do not drift into a full production dashboard, live backend, auth, chat console, hard Medicine Wheel navigation, or generic SaaS dashboard. The current design target is a mid-fi hybrid clickable portal/presentation grounded in recognized fields.

After creating foundations files, update the durable Storyweaver HTML only if you can do so safely and succinctly: add a Foundations / Academic Grounding section or compact references panel that points to the new files and makes the academic-engineering-narrative bridge visible. If HTML update would be too much, do not force it; summarize how to wire it next.

Final response should be concise:
- files created/updated;
- fields covered;
- any gaps left for a second research wave;
- whether the durable HTML was touched.