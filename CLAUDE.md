# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Quick Start

### Development Commands

- `npm run dev` - Start development server on port 3335
- `npm run build` - Build production version
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `./scripts/launch-prod.sh` - Build and start production server on port 6666

### Memory API Testing

CLI tools are available in the `scripts` directory to test the memory API:

- `./scripts/memory-cli.sh store <key> <value> [ttl]`
- `node ./scripts/memory-cli.js store <key> <value> [ttl]`
- `python3 ./scripts/memory_cli.py ttl <key> <ttl>`

## High-Level Architecture

This is a Next.js 15 application with App Router that serves as a **Narrative Group Database** - a comprehensive platform for narrative-driven data structures and workflows.

### Core Systems

- **Memory System**: Key-value storage with Redis backend using Upstash.
- **Workflow Engine**: Autonomous GitHub event processing and QSTASH integration.
- **Agent Communication**: Multi-agent system with four AI agents (Mia, Miette, ResoNova, Seraphine).
- **Narrative Performance**: Text-to-audio transformation system.
- **Data Structures**: Redstones, Lattices, and Cluster Search.

For a more detailed breakdown of the architecture, refer to the `app/api` and `lib` directories.

## Configuration

### Environment Variables

- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `PORTAL_USER`
- `PORTAL_PASSWORD`
- `QSTASH_TOKEN`
- `ITERAX_TOKEN_WRITER`
- `OPENAI_API_KEY` (optional)
- `GITHUB_WEBHOOK_SECRET` (optional)

### Important Configuration Notes

- ESLint and TypeScript errors are ignored during builds (`next.config.mjs`).
- Images are unoptimized for deployment flexibility.
- Development allows any origin for CLI tool connectivity.

## Testing

- No specific test framework is configured.
- Use CLI scripts in the `scripts/` directory for API testing.

---

## Project Status & Achievements

For a detailed overview of completed features, packaging, and deployment status, refer to [ACHIEVEMENTS.md](./ACHIEVEMENTS.md).

## Narrative Practices

For details on storyline extraction, narrative structuring, and ledger reproduction processes, refer to [NARRATIVE_PRACTICES.md](./NARRATIVE_PRACTICES.md).

## LLM Guidance

For details on Gemini models and other LLM-related notes, refer to [LLM_GUIDANCE.md](./LLM_GUIDANCE.md).

### GitHub Webhook Hooks System

For working with GitHub webhook events, local hooks, and ETL transformation, refer to [llms/llms-jgwill-miadi-issue-115-github-hooks-issues-subissues.md](./llms/llms-jgwill-miadi-issue-115-github-hooks-issues-subissues.md). This guide provides complete context on webhook event structures, the ETL pipeline, and hook execution without requiring extensive codebase exploration.

----
folder ./rispecs/
----

in @__llms/llms-rise-framework.txt you have what we should build in parity with code feature in ./rispecs/


