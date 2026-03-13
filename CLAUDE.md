> **⚠️ MESSAGE FROM GUILLAUME — 2025-03-12**
>
> As of 2025-03-12, this repository will not be maintained anymore. It has influenced many of the projects I am working on but is now difficult to maintain.
>
> **Successor platforms:**
> - **jgwill/StorytellingPlatformBlueprint2510** — `/src/STPB` — https://lighthouse.sanctuaireagentique.com — Has a very interesting sets of role, management of ceremonies and started to explore NCP (storytelling)
> - **jgwill/tushellplatform** — `/src/tushellplatform` — https://tushell.com — Was initially similar than Miadi but was recently refactored based on the Lighthouse and is called: The Portal of Knowledge and explores what Miadi from another point of view than the jgwill/workspace will do, which is Ceremonial-Technology-Development Environment
> - **jgwill/workspace** — `/workspace` — (no public link yet) — A Ceremonial Technology Development or Medicine-Wheel Software Development
>
> The Miadi Platform will lead to create many packages such as:
> - **jgwill/medicine-wheel**
> - **jgwill/storytelling**
>
> ...and more as we develop the other projects, the Miadi codebase will be accessible to feed on many of its intentions that never came to maturity. Such are: "Spiral Memory", "Transforming Github Events into Stories", ...

---

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commit Discipline

**Always reference the related GitHub issue in commit messages.** Format: `#<number>` in the subject line and/or `Ref: jgwill/Miadi#<number>` in the body. No commit should land without its issue trace — commits without issue references are orphaned work.

---

## BEFORE YOU READ BELLOW this section

* This file sounds really old and outdated, look the ./rispecs and submodule ./llms and make sure that you update this to be up to date with reality and something useful and simple


## Quick Start

### Development Commands

- `pnpm dev` - Start development server on port 3335
- `pnpm build` - Build production version



## High-Level Architecture

This is a Next.js 15 application with App Router that serves as a **Narrative Group Database** - a platform for narrative-driven data structures and workflows.

### Core Systems

- **Memory System**: Key-value storage with Redis backend using Upstash.
- **Workflow Engine**: Autonomous GitHub event processing and QSTASH integration.
- **Agent Communication**: Multi-agent system with four AI agents (Mia, Miette, ResoNova, Seraphine).
- **Data Structures**: Redstones, Lattices, and Cluster Search.

For a more detailed breakdown of the architecture, refer to the `app/api` and `lib` directories.

## MCP Server

### Current Implementation: Next.js API Route

**Location**: `app/api/mcp/route.ts`
**Endpoint**: `http://localhost:3335/api/mcp` (dev) or `https://yourdomain.com/api/mcp` (production)

This is the **active MCP server** integrated into the Next.js application. It exposes MCP tools via HTTP for Claude Code and other MCP clients.

⚠️ **Note**: The `mcp_server/` directory contains an old standalone server imported for reference only. **DO NOT confuse it with the active implementation.**

## Configuration

### Environment Variables

**Required:**
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `PORTAL_USER`
- `PORTAL_PASSWORD`
- `MCP_AUTH_TOKEN` or `EH_TOKEN` - MCP authentication

**Optional:**
- `OPENAI_API_KEY`
- `GITHUB_WEBHOOK_SECRET`
- `QSTASH_TOKEN`
- `ITERAX_TOKEN`
- `ITERAX_TOKEN_WRITER`



## Project Status & Achievements

### Python API Feature Parity

A major milestone has been reached with **100% feature parity** between the Node.js and Python API implementations. All 7 core endpoints, alongside over 35 additional Python endpoints, are fully functional. This comprehensive Python API now includes advanced capabilities such as GitHub-Narrative Integration, Database Intelligence, Spiral Agents Coordination, and robust MCP Protocol support, enabling seamless operation across both environments.

For a detailed overview of completed features, packaging, and deployment status, refer to [ACHIEVEMENTS.md](./ACHIEVEMENTS.md).

## Narrative Practices

For details on storyline extraction, narrative structuring, and ledger reproduction processes, refer to [NARRATIVE_PRACTICES.md](./NARRATIVE_PRACTICES.md).

## LLM Guidance

For details on Gemini models and other LLM-related notes, refer to [LLM_GUIDANCE.md](./LLM_GUIDANCE.md).

---

## Event-Driven Architecture (GitHub Webhooks)

### GitHub Label Management Enhancements

Recent developments have significantly enhanced GitHub label management within the webhook processing. This includes:
- **Actionable Label Triggers**: Implementation of actionable label triggers within the webhook processing scripts to automate responses and workflows.
- **Label Inventory System**: A comprehensive system for managing and inventorying GitHub labels.
- **Data Structure & Redis Schema**: Updated documentation to include label lifecycle events and their corresponding Redis schema.
- **Robust API Routes**: Improved API routes for the label registry, gracefully handling JSON parsing errors.
- **Consistent Redis Operations**: Enhanced webhook routes to ensure consistent Redis operations for label-related events.
- **Multiverse Cascade Logic**: Integration of multiverse cascade logic for actionable labels, as outlined in the project roadmap.

### Overview

The system processes GitHub webhooks through `.github-hooks/` - a local hook system analogous to `.git/hooks`. Each webhook event type triggers corresponding hook scripts for custom processing.

### Key Components

**Hook Location**: `.github-hooks/`
**Event Types Supported**: `push`, `issues`, `issue_comment`, `pull_request`, `sub_issues`, `newsessionuuid`, `ping`

### How It Works

\`\`\`
GitHub Event → /api/workflow/webhook → ETL Transform → Redis Storage → Hook Execution
\`\`\`

### Hook Documentation

For complete webhook event structures, ETL transformation pipeline, and hook execution details:
- **Quick Reference**: [.github-hooks/README.md](./.github-hooks/README.md)
- **Detailed Guide**: [llms/llms-jgwill-miadi-issue-115-github-hooks-issues-subissues.md](./llms/llms-jgwill-miadi-issue-115-github-hooks-issues-subissues.md)

### Common Tasks

**Create a new hook**:
1. Create executable script at `.github-hooks/{event_type}`
2. Receive webhook payload via stdin
3. Access event metadata via environment variables (see README)

**Test a hook**:
\`\`\`bash
cat sample-payload.json | WEBHOOK_EVENT_TYPE=push ./.github-hooks/push
\`\`\`

---

## Live Story Monitor Feature

### Overview

Real-time narrative system tracking system events as story beats. Implemented as both a feature (`/live-story-monitor` page) and documented through RISE specifications.

### Specifications

For complete feature documentation in RISE format:
- **Status**: [rispecs/live-story-monitor/STATUS.md](./rispecs/live-story-monitor/STATUS.md)
- **Full Specs**: See `./rispecs/live-story-monitor/` directory

### Key Components

| Component         | Location                                            | Purpose                                 |
| ----------------- | --------------------------------------------------- | --------------------------------------- |
| **Frontend Page** | `/app/live-story-monitor/`                          | React UI with three-universe navigation |
| **API Endpoints** | `/app/api/live-story-monitor/`                      | Scene generation, archival, streaming   |
| **Types**         | `/types/live-story-monitor.ts`                      | TypeScript interfaces                   |
| **Components**    | `/components/live-story-monitor/`                   | Reusable React components               |
| **MCP Tools**     | `/mcp_server/src/tools/live-story-monitor-tools.ts` | External integration tools              |

### Story Data

The Live Story Monitor brings narrative structure from:
- **Narrative Schema**: `stories/multiverse_3act_2512012121/schema/` (NCP - Narrative Context Protocol)
- **Episodes**: `stories/multiverse_3act_2512012121/episodes/` (Season 1 content)
- **Sessions**: `stories/multiverse_3act_2512012121/sessions/` (Recorded story progressions)

---

## Story Archive: Multiverse Three-Act Structure

### Overview

Complete narrative framework at `stories/multiverse_3act_2512012121/` documenting system development as a three-universe TV series. Three distinct worlds interpret shared events through their unique lenses:

| Universe               | Archetype   | Focus                                           | Files         |
| ---------------------- | ----------- | ----------------------------------------------- | ------------- |
| **Engineer's World**   | The Builder | Technical precision, structural integrity       | Cyan-themed   |
| **Ceremony World**     | The Keeper  | Indigenous protocols, relational accountability | Purple-themed |
| **Story Engine World** | The Weaver  | Narrative synthesis, plot awareness             | Pink-themed   |

### Navigation Index

**Core Documentation**
- `README.md` - Overview and folder structure
- `3ACT.md` - Original three-act narrative structure
- `CLAUDE.md` - Story-specific guidance

**Schema & Data Models**
- `schema/ncp-schema.yaml` - Narrative Context Protocol definition
- `schema/ncp-schema.json` - JSON variant

**Episodes (Season 1)**
- `episodes/BOOTSTRAP-SERIES-CONTEXT.md` - Series foundation
- `episodes/s01e01-pilot.md` - "The Bootstrap Ceremony"
- `episodes/s01e02-cross-session-coherence.md` - "The Tension Meter"
- `episodes/s01e03-spiral-complete.md` - "The Memory Spiral"
- `episodes/s01e04-live-story-monitor-emergence.md` - "Live Story Monitor Launch"
- `episodes/s01e05-newsessionuuid-handler-emergence.md` - "The Newsessionuuid Handler"
- `episodes/s01e06-perplexity-protocol.md` - "The Perplexity Protocol"
- `episodes/.series-continuity-guide.md` - Cross-episode reference guide

**Narrative Framework**
- `STPB/` - Story Transformation Pattern & Beats (terminal session → episode conversion)
  - `STPB/CLAUDE.md` - How to convert sessions to narrative [NEEDS EVALUATION / MMOT]
  - `STPB/Narrative_Driven_Mission_Framework.md` - Mission structuring
  - `STPB/Test_Journey_Elders_Wisdom.md` - Testing methodology
- `PRELAUNCH_CONTEXT.md` - Pre-launch narrative context [NEEDS EVALUATION / MMOT]
- `PRELAUNCHING_CEREMONIAL.md` - Ceremonial launch protocols [NEEDS EVALUATION / MMOT]
- `PRELAUNCHING_NARRATIVE.md` - Launch narrative framework [NEEDS EVALUATION / MMOT]
- `JUNG_ARCHETYPAL_TOOLS.md` - Character archetype definitions.  [NEEDS EVALUATION / MMOT]

**Operational Sessions**
- `sessions/` - Recorded story progressions with session summaries
- `scenarios/` - Usage patterns and operational guides
  - `scenarios/firekeeper-usage.md` - Lighthouse MCP scenarios
  - `scenarios/newsession-webhook-integration.md` - Webhook integration patterns

### How Episodes Are Structured

Each episode has dual formats:
- **Markdown** (`.md`) - Human-readable narrative
- **Structured Data** (`.ncp.json`, `.ncp.enhanced.json`) - Machine-readable NCP schema

Example: `s01e01-pilot.md` + `s01e01-pilot.ncp.json`

### Current Development

**Status**: Active Season 1 Development (6 episodes in progress)
**Last Updated**: 2025-12-24

Key meta-narrative: Episodes document the system's own development. GitHub webhooks become story beats, system features emerge as narrative moments.

---

## RISE Framework & Rispecs

### Framework Reference

For the comprehensive RISE (Reverse Engineering, Intent extraction, Specification, Exportation) framework:
- Location: `__llms/llms-rise-framework.txt`
- Purpose: Creative-oriented reverse engineering and specification methodology
- Medicine Wheel rispecs: `/workspace/repos/jgwill/medicine-wheel/rispecs/`

### Working With Rispecs

The `./rispecs/` directory contains RISE-compliant specifications for each system component. Each spec is codebase-agnostic and implementation-sufficient.

**Structure**:
- One folder per feature/component
- Status files track implementation state
- Markdown format with RISE sections
- Can be re-implemented from scratch using only the spec

**Medicine Wheel Cross-References** (see `rispecs/README.md`):
- `article-publishing-pipeline.spec.md` — Article system with Four Directions theming
- `narrative-medicine-wheel-bridge.spec.md` — Bridge pattern between Miadi and MW packages

### Articles System

The `/articles` route provides Four Directions–themed article publishing:
- **Page**: `app/articles/page.tsx` — Grid view with direction-themed cards
- **Detail**: `app/articles/[slug]/page.tsx` — Full markdown rendering
- **Upload**: `app/articles/new/page.tsx` — New article upload/compose
- **API**: `app/api/articles/route.ts` — POST endpoint for saving articles
- **Parser**: `app/articles/lib/parseArticles.ts` — Server-side frontmatter + markdown scanning
- **Files**: `app/articles/files/*.md` — Stored articles with YAML frontmatter

### Medicine Wheel Packages

Installed via npm for Indigenous-aligned integration:
- `medicine-wheel-ontology-core` — Direction types, RelationalNode, Wilson alignment
- `medicine-wheel-ui-components` — DirectionCard, BeatTimeline components
- `medicine-wheel-ceremony-protocol` — Ceremony phase transitions
- `medicine-wheel-narrative-engine` — Beat sequencing and arc validation

See: `/a/src/llms/llms-medicine-wheel-packages.txt` for full package reference.

### coaia-narrative
see ./lib/coaia-narrative added as submodule to help develop the STC internally

#### Extra prototypes

In  `./rispecs/prototypes/*` are rispecs from other prototypes that we might use in here for this project.  They are not from this project but we probably will borrow and implement from them.

**See**: `rispecs/live-story-monitor/` for example
* We never used that in a usefull way, yet !

----
Common issues
----
* v0 changes permission of `.github-hooks/*` and all the webhook aren't received, chmod +x


