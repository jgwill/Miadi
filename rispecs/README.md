# RISE Specifications (rispecs) - Miadi Platform

This folder contains **RISE framework specifications** for the Miadi platform—codebase-agnostic documentation that enables LLMs and developers to understand, implement, and extend features through creative-oriented analysis.

## Current Status Overview

| System | Status | Priority | Notes |
|--------|--------|----------|-------|
| **Cluster Search** | ✅ 70% Complete | HIGH | Core feature, needs helper library specs |
| **Redstones Navigation** | ✅ Working | MEDIUM | Basic implementation functional |
| **Workflow Engine** | ⚠️ Partial | HIGH | GitHub ETL works, story generation broken |
| **Agent System** | ❌ Redesign Needed | LOW | Over-engineered, never worked satisfactorily |
| **Live Story Monitor** | ✅ Working | HIGH | Three-perspective narrative dashboard (Issue #110) |
| **Memory Spiral** | 📋 Specified | MEDIUM | Redis-backed spiral memory patterns |
| **Ceremony Spiral API** | 📋 Specified | MEDIUM | GitHub sync with ceremonial meaning |
| **MCP Server** | ✅ Active v2.1.0 | HIGH | 107 tools, 17 categories, role-based access |

---

## Specification Folders

### ⚖️ [governance/](./governance/)
**NCP governance layers** — five optional protocol extensions saying who may tell a story, who
authorised it, which frame it was carved in, whether it exists only in enactment, and what kind of
knowledge it is. Specification only; grounded in three carried foundations packets. Phase 3.

### 🔍 [edgehub-ava/](./edgehub-ava/)
**EdgeHub Core Systems** - The most up-to-date specifications

Contains:
- **cluster-search/** - Visual key discovery and exploration (70% complete)
- **redstones/** - Key-value navigation system
- **workflow-engine/** - GitHub/SMS ETL pipeline (GitHub ETL ✅, Story Gen ❌)
- **agent-system/** - Multi-agent personas (⚠️ NEVER WORKED - for redesign reference)

### 🎭 [live-story-monitor/](./live-story-monitor/) 
**Three-Perspective Narrative Dashboard** (Issue #110) — ✅ WORKING

Real-time ceremonial interface transforming development work into immersive story scenes read from three perspectives. See [live-story-monitor/STATUS.md](./live-story-monitor/STATUS.md) for full implementation status.

### 🔑 [companion-access/](./companion-access/)
**Who opens a companion's conversation, who talks with one, who starts one** — ✅ Built (jgwill/Miadi#1427)

One answer for a person and an episode, read by the site and by the companion's page: a seat in the Root
Circle opens, and talking with a companion or starting one are permissions given in `/admin`.

- **Spec**: `SPEC.md`, with `companion-access.kin.md` and `STATUS.md`

### 🤝 [shared-creation/](./shared-creation/)
**A ceremony is a shared creation: one agreement when a person takes a seat, and no question after it** — 🔧 The agreement is built, what follows from it is next (jgwill/Miadi#1440)

A person reads six points and accepts them once, by their own touch. One answer says who accepted, which
version, and whether it holds, and the companions read it instead of asking.

- **Spec**: `SPEC.md`, with `shared-creation.kin.md` and `STATUS.md`

### 🎯 [stcgoal-factory-role/](./stcgoal-factory-role/)
**stcgoal: the factory role that keeps the structural tension work** — 📋 Specified, not built

An account and a seat for the role, a daily round over the sessions it is given sight of, one chart per
piece of work, and the exercise with the person who holds the chart. Phase 1, the sight, is jgwill/Miadi#1321.

- **Spec**: `SPEC.md`, with `stcgoal-factory-role.kin.md`
- **Builds on**: `factory-charts/`, `community/10-trust-between-accounts.spec.md`, `stc-steering/`

### 🤝 [a2a/](./a2a/)
**Agent-to-Agent Communication** — Foundation working, integration in progress

Redis-backed message handoff, trace-aware coordination, session inheritance, and future cross-runtime collaboration surface for Miadi-agent and external agent runtimes.

- **Master Spec**: `a2a/00-a2a-master.spec.md`
- **Runtime Extension Pointer**: `a2a/05-miadi-agent-runtime-extension.spec.md`
- **Miadi-Agent Runtime Interpretation**: `miadi-code/miadi-agent/a2a/SPEC.md`
- **Status**: `a2a/STATUS.md`

### 🔗 [mcp-server/](./mcp-server/)
**MCP Server** — ✅ Active v2.1.0

105 tools across 17 categories giving AI assistants direct access to narrative memory, ceremonial rituals, three-perspective event analysis, and intelligent GitHub processing.

- **Master Spec**: `00-mcp-server-master.spec.md`
- **Status**: `STATUS.md` — tool-by-tool implementation status

### 🎧 [episode-099-review-loop/](./episode-099-review-loop/)
**Episode 099 Review Loop** — 🆕 RISE pack, implementation issue jgwill/Miadi#456

Plan perspective -> sectioned audio review -> Jerry reply -> revision/approval event -> later execution authorization. This pack upgrades `plan-to-episode-pipeline`, `miadi-agent`, A2A, and webhook routing with an explicit two-gate authority model.

- **Master Spec**: `00-episode-099-review-loop-master.spec.md`
- **Evidence Ledger**: `01-sessiondata-evidence-ledger.md`
- **Event Contract**: `02-event-contract-and-webhook-spine.spec.md`

### 🧭 [miadi-runtime-episode-099-functional-spaces/](./miadi-runtime-episode-099-functional-spaces/)
**Miadi Runtime Episode 099 Functional Spaces** — 🆕 RISE pack, implementation issue jgwill/Miadi#457

Functional-space map for implementing Jerry's Episode 099 plan inside `miadi-agent` / `miadi-runtime`: event intake, composition eventgen, perspective review packs, voice/channel adapters, human reply return, execution gates, and Herdr observability.

- **Master Spec**: `00-runtime-functional-spaces-master.spec.md`
- **Space Specs**: `spaces/`
- **Machine Map**: `fixtures/episode099-functional-space-map.json`

### 🌅 [pde/](./pde/)
**Prompt Decomposition Engine — the artifact and its lifecycle** — mixed: the folder, reader and consume route are ✅ built; the dispatch pack is 📋 PROPOSED

The `.pde/` tree itself — how a decomposition is shaped on disk, read back, validated and harvested — plus the dispatch pack that would let a decomposition be *asked for* rather than typed: a brief on disk, a seat, a ledger, and a callback that closes the loop.

- **Status (read this first)**: `STATUS.md` — three-tier, and the authority over every spec header in the folder
- **Dispatch Pack**: `00-pde-dispatch-master.rispec.md` → `01-pde-seat-dispatch` → `02-pde-callback-contract` → `03-miaco-upgrade-requirements`
- **The artifact**: `pde-filesystem-hierarchy`, `pde-meta-schema`, `pde-tree-reader`, `pde-consume-route`
- **Neighbours** (do not conflate): `miadi-code/pde/` owns the decomposition *engine*; `pde-web-ui/` owns the dashboard; [`pde-orchestration-ceremony/`](./pde-orchestration-ceremony/) sits above all three

### 🎬 [episode-video-consent-checks/](./episode-video-consent-checks/)
**Episode video consent checks** — ✅ adopted 2026-11-14 into `episode-video-describe` (skill v2, prompt v3), jgwill/Miadi#1016

When an episode video is named and described, the agent that prepares it runs every check itself: it tells a mention from a person on the record (a mention is never held, jgwill/Miadi#962), traces each claim to its source, checks the names, and brings Guillaume only what only he can decide. Written by Guillaume and Iggy, 2026-11-14.

- **Master Spec**: `SPEC.md` → `03-mention-vs-record.spec.md`, `04-agent-preflight.spec.md`
- **Status**: `STATUS.md`
- **Kin**: `episode-video-consent-checks.kin.md`

### 🚪 [screenwalk-entry-door/](./screenwalk-entry-door/)
**Screenwalk entry door** — ✅ built 2026-11-26, jgwill/Miadi#1102

A registering agent or person carries a walk's record through register, relate and correct by one entry door: an entry for a registered walk is checked as a correction and lands as its next revision with its commit; the title stays the YouTube title and a creative title has its own field; an episode gathers what its walks relate to it, read from the records at read time.

- **Master Spec**: `SPEC.md` → `03-amend-by-entry.spec.md`, `04-youtube-title-check.spec.md`, `05-episode-gathering.spec.md`
- **Status**: `STATUS.md`
- **Kin**: `screenwalk-entry-door.kin.md`

### 🎞️ [shorts-registration/](./shorts-registration/)
**Shorts registration** — 📐 specified 2026-12-07, building, jgwill/Miadi#1222

A Short (a short video cut or generated from a walk and published on YouTube) is registered as a record tied to exactly one origin walk, through a door that extends the walk entry door: its segment, kind, verified publication and audience facts, its transcription as a slice of the walk's, its states, and a day index whose counts reconcile. No Short is ever related to Episode 257. Held for Guillaume: H1 record shape, H2 audience field, H3 scope of v1.

- **Master Spec**: `SPEC.md` (§9: the relation to jgwill/Miadi#1112)
- **Status**: `STATUS.md`
- **Kin**: `shorts-registration.kin.md`

---

## Specifications that sat at the root

Until 2026-10-14 these specs sat loose at the root. Each now lives in the folder of its
surface (jgwill/Miadi#782). The root holds only this roadmap and `AGENTS.md`.

| Folder | Spec(s) | Purpose | Status |
|--------|---------|---------|--------|
| [`capture/`](./capture/) | `capture-vocabulary.spec.md` (read first: the vocabulary law), `capture-service.spec.md` | The capture domain's words, and the deployable that wraps the capture core | ⚖️ Ruled · 🌱 Specified |
| [`skill-provider-sync/`](./skill-provider-sync/) | Skill provider sync: a skill in its repository and in LangFuse stay one skill (proposed) |
| [`session-in-ceremony/`](./session-in-ceremony/) | `SPEC.md`, `launchers.spec.md`, `session-in-ceremony.kin.md`, `STATUS.md`, `two-perspectives/` | A session of an agent takes its place in a ceremony at its launch, once, and says when it ends and comes back; the ceremony's page lists its sessions; one page for whoever writes another launcher (jgwill/Miadi#1124) | ✅ Built for Claude Code sessions |
| [`factory-calendar/`](./factory-calendar/) | `SPEC.md`, `01-current-reality.md`, `factory-calendar.kin.md` | The factory's calendar: an event is a calendar event, a ceremony in a talking circle and an episode, naming each other; invitations answered, meetings planned on ceremonies | 📋 Proposed (answering an invitation is built) |
| [`factory-charts/`](./factory-charts/) | `factory-charts.spec.md`, `factory-charts.kin.md`, `STATUS.md` | The factory's structural tension charts in every store (coaia-narrative memories, the wheel's chart document, Asterion, the connector's intentions): one contract, the steward, the keeper and the Missions, and Asterion's chart model as it moves into jgwill/Miadi (`intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3`) | 📋 Proposed (step 1 done) |
| [`attention-and-rulings/`](./attention-and-rulings/) | `SPEC.md`, `01-current-reality.md`, `attention-and-rulings.kin.md` | How the factory asks a person for attention (one ask, to a profile), decides what needs one (a published decision model), and lets rulings move each model's bars | 📋 Proposed |
| [`repository-housekeeping/`](./repository-housekeeping/) | `plan.md` (read first), `01`, `02`, `SPEC.md`, `05`, `06`, `path-disposition.smdf.json`, `repository-housekeeping.kin.md`, `STATUS.md` | What jgwill/Miadi keeps, what moves to an archive or to a repository of its own, the register that says where each path went, and the measure that keeps the Context7 index under 1 million tokens (jgwill/Miadi#1505) | 📋 Planned, nothing moved |
| [`ceremony-threshold/`](./ceremony-threshold/) | `SPEC.md`, `01` to `06`, `ceremony-threshold.erdf.json`, `hearth-detour.sqdf.json`, `ceremony-threshold.kin.md` | A session is born in one ceremony and reaches another only across a threshold the person's own agent holds, with the signals of a rising feeling and the detour to the hearth and back (jgwill/Miadi#1184, jgwill/Miadi#1185) | 📋 Specified, awaiting validation |
| [`storytelling/`](./storytelling/) | `Storytelling_Integration.spec.md`, `Storytelling_Lattice.spec.md` | Story generation pipeline; the lattice DAG view of `/lattices/` | ⚠️ Needs update |
| [`memory-spiral/`](./memory-spiral/) | `Memory_Spiral_Architecture.spec.md` | Redis-backed spiral memory patterns | 📋 Specified |
| [`coaia-narrative-integration/`](./coaia-narrative-integration/) | `coaia-narrative-integration.spec.md` + `.kin.md` | How Miadi consumes coaia-narrative's schema, tools and libraries | 📋 Specified |
| [`milestone-chart-routing/`](./milestone-chart-routing/) | `milestone-chart-routing.rispec.md` | Milestone-aware chart routing | 📋 Proposed |
| [`pde-orchestration-ceremony/`](./pde-orchestration-ceremony/) | `pde-orchestration-ceremony.rispec.md` | The Miadi ↔ miaco orchestration loop at ceremony level; its relation to `pde/`, `pde-web-ui/` and `miadi-code/pde/` awaits consolidation | 📋 Specified |

Phase records, implementation summaries and early SpecLang drafts are frozen in
[`../archives/rispecs/`](../archives/rispecs/). `Ava_Requirements/` holds the original Ava requirements (📦 legacy).

### 5. Articles System (NEW)
Article publishing with Four Directions visual theming, markdown scanning, and upload.
- `app/articles/page.tsx` — Grid view with direction-themed cards
- `app/articles/[slug]/page.tsx` — Full article rendering
- `app/articles/new/page.tsx` — Upload/compose new articles
- Spec: `/workspace/repos/jgwill/medicine-wheel/rispecs/article-publishing-pipeline.spec.md`

### 6. Medicine Wheel Integration (NEW)
Bridge between Miadi platform and medicine-wheel npm ecosystem.
- Direction-themed UI components (East/South/West/North)
- Ceremony-protocol awareness for agent sessions
- Narrative engine for beat management
- Spec: `/workspace/repos/jgwill/medicine-wheel/rispecs/narrative-medicine-wheel-bridge.spec.md`

---

## Priority Implementation Order

### 1. Live Story Monitor (NEW - Issue #110)
The flagship feature bringing together narrative transformation capabilities.
- Import specs from prototype
- Integrate with existing storytelling components
- Connect to workflow engine for real context

### 2. Cluster Search Completion
Missing specifications identified in `edgehub-ava/cluster-search/IMPLEMENTATION-ANALYSIS.md`:
- `05-key-content-viewer.spec.md` ✅ Added
- `06-helper-libraries.spec.md` ✅ Added
- `07-typescript-interfaces.spec.md` ✅ Added
- `08-dependencies-environment.spec.md` ✅ Added

### 3. Workflow Engine Fixes
Per `edgehub-ava/workflow-engine/STATUS.md`:
- Story generation needs complete redesign
- QSTASH integration never worked
- GitHub ETL and SMS integration are production-ready

### 4. Agent System Simplification
Per `edgehub-ava/agent-system/STATUS.md`:
- Current system over-engineered
- Consider single adaptive agent
- Remove automatic mode switching

---

## Integration with External Specifications

### From Medicine Wheel Package Ecosystem
Located at `/workspace/repos/jgwill/medicine-wheel/rispecs/`:
- `medicine-wheel.spec.md` — System overview (7 npm packages)
- `article-publishing-pipeline.spec.md` — Article publishing with Four Directions theming
- `narrative-medicine-wheel-bridge.spec.md` — Bridge pattern connecting Miadi with medicine-wheel packages
- `ceremony-protocol.spec.md` — Ceremony phase management
- `narrative-engine.spec.md` — Beat sequencing and arc validation
- `ui-components.spec.md` — DirectionCard, BeatTimeline, OcapBadge components

**Installed packages** (in Miadi `package.json`):
- `medicine-wheel-ontology-core` — Direction types, RelationalNode, Wilson alignment
- `medicine-wheel-ui-components` — Visual component reference for Four Directions theming
- `medicine-wheel-ceremony-protocol` — Ceremony phase transitions
- `medicine-wheel-narrative-engine` — Narrative beat management

### From IAIP (Indigenous-AI Collaborative Platform)
Located at `/src/IAIP/rispecs/`:
- `four-directions.spec.md` - Four Directions Knowledge Framework
- `ceremonial-technology.spec.md` - Ceremonial Technology Methodology
- `relational-science.spec.md` - Relational Science Model
- `continuous-companionship-architecture.spec.md` - Persistent AI relationships

These inform Miadi's ceremonial approach but are maintained separately.

### From STPB (Story-to-Beat Platform)
Located at `/src/STPB/rispecs/`:
- Wound tracker specifications
- NCP Story Studio specifications
- Lighthouse specifications

Potential integration point for Live Story Monitor.

---

## Using These Specifications

### For LLMs
1. Start with this README for orientation
2. Check STATUS.md files in each folder for current state
3. Read master specs (00-*.spec.md) for system overview
4. Implement following desired outcomes and structural dynamics

### For Developers
1. Check status before implementing
2. Focus on ✅ Working or 🆕 NEW features
3. Avoid ❌ Redesign Needed systems without discussion
4. Update specs when implementation diverges

### For Product Teams
1. Focus on Priority Implementation Order
2. Live Story Monitor is the flagship new feature
3. Cluster Search needs completion for core functionality

---

## RISE Framework Principles

All specifications follow:
- **Creative Orientation**: Focus on what users create, not problems solved
- **Structural Tension Dynamics**: Natural progression toward desired outcomes
- **Advancing Patterns**: Inevitable movement toward goals
- **Codebase Agnosticism**: Specs sufficient for re-implementation

See `edgehub-ava/README.md` for full RISE framework guidance.

---

## All topic folders

Every folder under `rispecs/`, one row each. Open the folder's `README.md` first, then `SPEC.md`
or its `00-` master. Layout: jgwill/llms-txt `llms-rispecs-layout.md`.

| Folder | Surface |
|--------|---------|
| [`a2a/`](./a2a/) | A2A RISE Specifications |
| [`Ava_Requirements/`](./Ava_Requirements/) | RAG — agentic flywheel integration (legacy Ava requirements) |
| [`capture/`](./capture/) | Capture vocabulary law and capture service |
| [`ceremony-drawings/`](./ceremony-drawings/) | The drawings a ceremony holds beside its episode's: brought in with their source, marked and developed with the companion of that ceremony, read by nobody outside it (built except the way back up to the episode, jgwill/Miadi#1197) |
| [`ceremony/`](./ceremony/) | Ceremony Subsystem |
| [`coaia-narrative-integration/`](./coaia-narrative-integration/) | coaia-narrative integration (spec + kin) |
| [`code-mode-tool-use/`](./code-mode-tool-use/) | Code Mode tool use: a script read as one unit with the calls it made, a seat's context made in one script kept beside its mission, scripts that worked kept as recipes in the kit's skills (specified under jgwill/Miadi#1114, 01 implemented under jgwill/Miadi#1113) |
| [`community/`](./community/) | Community Layer |
| [`cross-attention-narrative-memory/`](./cross-attention-narrative-memory/) | Cross-Attention Narrative Memory |
| [`edgehub-ava/`](./edgehub-ava/) | EdgeHub core systems: cluster search, redstones, workflow engine, agent system |
| [`editor-operator-surface/`](./editor-operator-surface/) | Editor Operator Surface |
| [`episode-099-review-loop/`](./episode-099-review-loop/) | Episode 099 Review Loop RISE pack |
| [`episode-128-plan-insight-live-contribution/`](./episode-128-plan-insight-live-contribution/) | Episode 128 — Plan Insight live contribution |
| [`episode-141-telegram-mp3-delivery/`](./episode-141-telegram-mp3-delivery/) | Episode 141 — Telegram MP3 delivery invariant |
| [`episode-addressing/`](./episode-addressing/) | Episode Addressing |
| [`episode-participants/`](./episode-participants/) | Episode participants (proposed): a person and their agent take part in an episode through the connector from a machine that holds none of it, with comments at a position of a media file, on the episode's page and on the arrival wall; an outside Space held as a prototype through modification compositions; and how an issue's kind is decided, with the templates that would carry each kind |
| [`episode-video-consent-checks/`](./episode-video-consent-checks/) | Episode video consent checks: mention or record, and the agent's pre-flight |
| [`events/`](./events/) | Miadi Event Spine; factory fact subscriptions (a person chooses facts and receives them at their own address, envisioned); drafts followed from another host (a reader sees the drafts shown to them in `miadi-chronicle` and asks what one implies, envisioned); a companion's seat hears what happens in its ceremony, starting with a pull request (proposed, jgwill/Miadi#1461), with the design for sessions on another computer |
| [`film-companion/`](./film-companion/) | Film Companion (proposed, working name, jgwill/Miadi#1309): a reading beside a finished chronicle film, with the concepts of the moment, sourced passages, what the film said and what holds now, private flags and the exact way back; the same passages read by a person's agent. Pilots: Episodes 583 and 596. Has an interactive mockup. The toolchain that builds it is in jgwill/miadi-orchestration-kit `rispecs/film-companion-toolchain/` |
| [`github-app-installation/`](./github-app-installation/) | GitHub App installation webhook handler |
| [`github-hooks/`](./github-hooks/) | GitHub hooks |
| [`governance/`](./governance/) | NCP governance layers |
| [`hermes-agent-runtime/`](./hermes-agent-runtime/) | Hermes Agent Runtime |
| [`langfuse-events/`](./langfuse-events/) | Langfuse producer adapter |
| [`live-story-monitor/`](./live-story-monitor/) | Live Story Monitor |
| [`mcp-server/`](./mcp-server/) | Miadi MCP Server |
| [`media-generation/`](./media-generation/) | Provider-neutral media-generation capability and first-provider RISE stubs (jgwill/Miadi#1036, jgwill/Miadi#1034) |
| [`media-provider/`](./media-provider/) | One media provider for the factory: media held by SHA-256 and served by share link, embed, download and cache, with Cloudflare R2 and Dropbox as optional providers and nothing public without sign-in. Providers are configured, placement rules say what is stored where, and the packages are `@miadi/media-provider`, `-dropbox` and `-r2` (proposal, jgwill/Miadi#1218) |
| [`medicine-wheel/`](./medicine-wheel/) | Medicine Wheel ceremony specs (most moved to jgwill/medicine-wheel, see STATUS.md) |
| [`memories/`](./memories/) | RAG vector store integration |
| [`memory-spiral/`](./memory-spiral/) | Memory Spiral Architecture |
| [`research-participant/`](./research-participant/) | An external research assistant under its own accountable seat, named for what it offers (jgwill/Miadi#976) |
| [`scenario-participation/`](./scenario-participation/) | People placed in a scenario under a role: a shared root, a route of one's own, corrections kept, a return nobody merges for them. Provisional name. Derived from the Episode 567 pilot |
| [`memory-system/`](./memory-system/) | Project-scoped, cross-runtime memory: Claude Code evidence → Honcho (specification only, jgwill/Miadi#844) |
| [`miadi-chronicle-dsl/`](./miadi-chronicle-dsl/) | `miadi-chronicle://` URI scheme and inline DSL |
| [`miadi-code/`](./miadi-code/) | Miadi-Code: miadi-agent, dashboard, pde, stc |
| [`miadi-plugin-media/`](./miadi-plugin-media/) | The `miadi` Hermes plugin and musical film production |
| [`miadi-profile-deployment/`](./miadi-profile-deployment/) | Miadi profile deployment |
| [`miadi-rispecs-builder/`](./miadi-rispecs-builder/) | Miadi Rispecs Builder |
| [`miadi-runtime-episode-099-functional-spaces/`](./miadi-runtime-episode-099-functional-spaces/) | Miadi runtime — Episode 099 functional spaces |
| [`milestone-chart-routing/`](./milestone-chart-routing/) | Milestone-aware chart routing |
| [`mino/`](./mino/) | Mino-Bimaadizi-Daa: session ritual, runtime memory integration |
| [`movement-conductor-family/`](./movement-conductor-family/) | Movement Conductor family (packages side of gmtermux `rispecs/movement-conductor/`) |
| [`narrative-clustering-314/`](./narrative-clustering-314/) | Narrative clustering workpack (#314) |
| [`next-phases/`](./next-phases/) | Next phases — the visual brief |
| [`notion-webhook/`](./notion-webhook/) | Notion webhook integration |
| [`pde/`](./pde/) | Prompt Decomposition Engine — the artifact and its dispatch |
| [`pde-orchestration-ceremony/`](./pde-orchestration-ceremony/) | PDE orchestration ceremony: Miadi ↔ miaco |
| [`pde-web-ui/`](./pde-web-ui/) | PDE web UI dashboard |
| [`plan-to-episode-pipeline/`](./plan-to-episode-pipeline/) | Plan-to-episode pipeline: episode registration |
| [`podcast-dialogue/`](./podcast-dialogue/) | Podcast dialogue: several voices in one track, written from prompts in the ceremonial store (jgwill/Miadi#920) |
| [`pr-reviewer-flow/`](./pr-reviewer-flow/) | PR reviewer flow |
| [`screenwalk-entry-door/`](./screenwalk-entry-door/) | Screenwalk entry door: correct a registered walk through the door it was registered by, the YouTube title check, an episode's gathering of what its walks relate to it |
| [`session-hooks-interpretation/`](./session-hooks-interpretation/) | `miadi-hooks-interpret` names each session's account, its relations to other sessions and its episodes, from any of its names; with a system, an ERD, a machine and a scenario (proposed, jgwill/Miadi#1085) |
| [`shared-spark-hunting/`](./shared-spark-hunting/) | A game for two people and their agents: agents notice what in the two houses answers each other, a player offers it, the other recognizes it, the pair makes one thing from it. A system of four drawings (proposed, miadisabelle/mightyeagle#33; working name) |
| [`shared-drawing/`](./shared-drawing/) | Any agent of the factory, with its own Miadi token, lights shapes on a drawing and speaks while they are lit, on every surface that shows it, and the inventory of those surfaces (specification, jgwill/Miadi#1216) |
| [`shorts-registration/`](./shorts-registration/) | Shorts registration: a Short as a record tied to its origin walk, its door, states and day index (jgwill/Miadi#1222; H1–H3 held) |
| [`spec-system-binding/`](./spec-system-binding/) | A topic's specification and its stateloom system of drawings are one model: the system names its spec, each drawing has a role, the prose cites drawn elements, a check reports where they differ (proposed, jgwill/llms-txt#48, jgwill/smcraft#35) |
| [`stateloom-stage-embed/`](./stateloom-stage-embed/) | The stateloom stage in Miadi: a diagram an agent presents and a person marks, inside the episode (plan; marks counted on the card) |
| [`stc-bot-monitoring/`](./stc-bot-monitoring/) | STC bot monitoring |
| [`stc-delegation/`](./stc-delegation/) | STC delegation |
| [`stc-steering/`](./stc-steering/) | STC steering — Mino-Bimaadizi-Daa |
| [`storytelling/`](./storytelling/) | Storytelling integration and lattice |
| [`swarm/`](./swarm/) | Swarm (draft) |
| [`terminal-session-addressing/`](./terminal-session-addressing/) | Terminal session addressing: a session cited by `miadi-tmux:`, followed back through a door (jgwill/Miadi#968) |
| [`tide-runtime/`](./tide-runtime/) | Tide runtime (`ironsilk`, `tide` CLI, `/tide` cockpit) |
| [`tide-runtime/agent-kind-parity/`](./tide-runtime/agent-kind-parity/) | tide's restore resumes Codex, hermes-agent and pi sessions in their panes, as it does Claude Code: a resume rule per kind, with its system of drawings (built, miadisabelle/mightyeagle#46) |
| [`tide-runtime/tmux-fork/`](./tide-runtime/tmux-fork/) | tmux from our own fork, pinned as `runtime/plannotator-tui` is, so tide can ask tmux what it now infers (stub, jgwill/Miadi#1320) |
| [`view-system/`](./view-system/) | View System: file viewer and raw content exposure |
| [`voice-episode-binding/`](./voice-episode-binding/) | Voice–Episode Binding |
| [`voice-mcp/`](./voice-mcp/) | Voice MCP |
| [`wampum-narrative-engine/`](./wampum-narrative-engine/) | Wampum Narrative Engine |
| [`weaverbird/`](./weaverbird/) | Weaverbird in the factory: an agent opens a drawing by its rise:// address with its own Miadi token, at a branch, a pull request or a commit, and a person sees it on the canvas (phase 1 built, jgwill/Miadi#1196) |

## Moved

On 2026-10-14 (jgwill/Miadi#782), the loose root specs moved into topic folders. The file
names did not change. A citation of an old path resolves here:

| Old path (`rispecs/…`) | New path (`rispecs/…`) |
|---|---|
| `capture-vocabulary.spec.md`, `capture-service.spec.md` | `capture/` |
| `Storytelling_Integration.spec.md`, `Storytelling_Lattice.spec.md` | `storytelling/` |
| `Memory_Spiral_Architecture.spec.md` | `memory-spiral/` |
| `coaia-narrative-integration.spec.md`, `coaia-narrative-integration.kin.md` | `coaia-narrative-integration/` |
| `milestone-chart-routing.rispec.md` | `milestone-chart-routing/` |
| `pde-orchestration-ceremony.rispec.md` | `pde-orchestration-ceremony/` |


---

**Last Updated**: 2026-11-16
**Maintainer**: RISE Framework Process
