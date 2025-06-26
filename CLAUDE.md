# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Core Commands
- `npm run dev` - Start development server on port 3000
- `npm run build` - Build production version
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `./scripts/launch-prod.sh` - Build and start production server on port 6666

### Memory API Testing
CLI tools are available in the `scripts` directory to test the memory API:
- `./scripts/memory-cli.sh store <key> <value> [ttl]` - Store a value with optional TTL
- `./scripts/memory-cli.sh ttl <key> <ttl>` - Update TTL for a key
- `node ./scripts/memory-cli.js store <key> <value> [ttl]` - Node.js variant
- `python3 ./scripts/memory_cli.py ttl <key> <ttl>` - Python variant

These scripts automatically load environment variables from `.env` in current directory or `$HOME/.env`.

## Architecture Overview

This is a Next.js 15 application with App Router that serves as a **Narrative Group Database** - a comprehensive platform for narrative-driven data structures and workflows.

### Core Systems

**Memory System**: Key-value storage with Redis backend using Upstash
- Routes: `/api/memory/`, `/api/memory/ttl`, `/api/memory/meta`
- Support for TTL and metadata

**Workflow Engine**: Autonomous GitHub event processing and QSTASH integration
- Routes: `/api/workflow/`, `/api/workflow/notify`, `/api/workflow/agent-notify`
- Upstash Workflow client for reliable messaging and scheduling
- GitHub webhook integration for automated processing

**Agent Communication**: Multi-agent system with four AI agents (Mia, Miette, ResoNova, Seraphine)
- Route: `/agents` - Chat interface with voice profiles
- `/api/personas/` - Persona management API
- Capabilities defined in `data/capabilities.json`
- Context management via `agent-system/contexts/`

**Narrative Performance**: Text-to-audio transformation system
- Route: `/narrative-performance` - Audio generation controls
- `lib/narrative-performance/` - Performance orchestration and text processing

**Data Structures**:
- **Redstones**: `/api/redstones/`, `/redstones/[key]`
- **Lattices**: `/api/lattices/`, `/lattices/[key]`
- **Cluster Search**: `/api/cluster/search`, `/api/cluster/view-key`

### Authentication
- Basic auth middleware for protected routes (`/c/`, `/admin/`, `/docs/apis/`, `/narrative-performance`)
- Uses `PORTAL_USER` and `PORTAL_PASSWORD` environment variables
- API routes bypass authentication

### Key Libraries
- **@upstash/redis** - Redis client for data storage
- **@upstash/workflow** - Workflow orchestration
- **@radix-ui/** - UI components
- **framer-motion** - Animations
- **react-markdown** - Markdown rendering
- **mermaid** - Diagram rendering
- **swagger-ui-react** - API documentation

### File Structure Patterns
- `app/api/` - API routes following RESTful patterns
- `components/` - Reusable React components
- `lib/` - Utility functions and core business logic
- `data/` - Static data files (JSON configurations)
- `agent-system/` - Agent-specific components and logic
- `scripts/` - CLI tools and automation scripts

### Environment Variables Required
- `KV_REST_API_URL` - Upstash Redis URL
- `KV_REST_API_TOKEN` - Upstash Redis token
- `PORTAL_USER` - Admin username
- `PORTAL_PASSWORD` - Admin password
- `QSTASH_TOKEN` - QStash token for workflows
- `ITERAX_TOKEN_WRITER` - API authentication token
- `OPENAI_API_KEY` - Optional for AI features
- `GITHUB_WEBHOOK_SECRET` - Optional for GitHub integration

### Important Configuration
- ESLint and TypeScript errors are ignored during builds (`next.config.mjs`)
- Images are unoptimized for deployment flexibility
- Development allows any origin for CLI tool connectivity
- Redis client is initialized in multiple files - ensure consistent configuration

### Testing
- No specific test framework configured
- Use CLI scripts in `scripts/` directory for API testing
- Memory API can be tested with provided shell/Node.js/Python scripts