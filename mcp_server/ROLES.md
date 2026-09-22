# Miadi MCP Server - Role-Based Tool Selection

This document details the 5 core minimal roles for the Miadi MCP Server and how to use them for optimal tool access control.

## 🎯 Overview

Roles provide convenient presets for different use cases, automatically enabling a minimal set of tool categories or specific tools. This prevents LLM agents from being overwhelmed by too many tools (over 100 available).

## 📋 Core Roles (Max 5)

### 1. Architect Role (🧠 Mia)

**Use Case**: System architecture, forge, and system management.
**Categories**: 4 categories + Core tools
**Total Tools**: ~20 tools

\`\`\`bash
./scripts/start-with-ngrok.sh --role architect
\`\`\`

**Enabled Categories**:
- `forge` (system state management)
- `stc` (Story Tech Component charts)
- `integration` (webhooks, labels, Flowise)
- `capability` (dynamic capability resolution)

**Core Tools Added**:
- `miadi-get-memory`, `miadi-get-memory-meta`, `miadi-scan-keys`, `miadi-db-health`

---

### 2. Storyteller Role (🌸 Miette)

**Use Case**: Narrative creation, performance, and monitoring.
**Categories**: 4 categories + Core tools
**Total Tools**: ~25 tools

\`\`\`bash
./scripts/start-with-ngrok.sh --role storyteller
\`\`\`

**Enabled Categories**:
- `storytelling` (story sessions, generation, outlines)
- `narrative-performance` (text-to-audio transformation)
- `live-story-monitor` (three-perspective dashboard)
- `diary` (ceremonial diary with five-phase protocol)

**Core Tools Added**:
- `miadi-get-memory`, `miadi-store-memory`, `miadi-ai-request`

---

### 3. Keeper Role (🌊 Tushell)

**Use Case**: Memory, spiral, and data structure preservation.
**Categories**: 3 categories + Core tools
**Total Tools**: ~20 tools

\`\`\`bash
./scripts/start-with-ngrok.sh --role keeper
\`\`\`

**Enabled Categories**:
- `memory` (Redis key-value operations)
- `spiral` (memory descent and pattern search)
- `data-structures` (lattices, redstones, clusters)

**Core Tools Added**:
- `miadi-db-stats`, `miadi-db-threeways-summary`

> **Status (2026-06-07)**: Data-structure tools are functional — the
> `/api/lattices` listing endpoint was fixed (previously returned `400`).
> Database-intelligence tools (`db-stats`, `db-threeways-summary`,
> `db-health`) are implemented; any `500`/`503` is a Redis/runtime
> environment issue, not a missing route. See
> [`TOOL_STATUS.md`](./TOOL_STATUS.md) for per-tool detail.

---

### 4. Operator Role (⚙️)

**Use Case**: Workflow execution, sessions, and agent coordination.
**Categories**: 3 categories + Core tools
**Total Tools**: ~20 tools

\`\`\`bash
./scripts/start-with-ngrok.sh --role operator
\`\`\`

**Enabled Categories**:
- `session` (session lifecycle management)
- `workflow` (GitHub events and coordination)
- `ai` (AI decision-making)

**Core Tools Added**:
- `miadi-get-memory`, `miadi-store-memory`, `miadi-resolve-capabilities`

---

### 5. Analyst Role (🔍)

**Use Case**: Research, RAG, and database intelligence.
**Categories**: 2 categories + Core tools
**Total Tools**: ~15 tools

\`\`\`bash
./scripts/start-with-ngrok.sh --role analyst
\`\`\`

**Enabled Categories**:
- `rag` (Two-Eyed Seeing research queries)
- `database-intelligence` (system analytics)

**Core Tools Added**:
- `miadi-get-memory`, `miadi-scan-keys`, `miadi-gather-memory-values`, `miadi-search-cluster`

---

## 🛠️ Internal Roles

### Developer Role
**Use Case**: Full system access for development and debugging.
**Categories**: All 17 categories (100+ tools).

### Minimal Role
**Use Case**: Core operations only.
**Categories**: `memory` (10 tools).

---

## 🎨 Configuration Priority

When multiple configuration methods are used, they are applied in this order:

1. **Role Selection** (`--role` CLI or `MIADI_TOOLS_ROLE` env)
2. **Explicit Category Enablement** (`MIADI_TOOLS_ENABLED` with categories)
3. **Explicit Tool Enablement** (`MIADI_TOOLS_ENABLED` with tool names)
4. **Category Disablement** (`MIADI_TOOLS_DISABLED` with categories)
5. **Tool Disablement** (`MIADI_TOOLS_DISABLED` with tool names)

**Example**:
\`\`\`bash
./scripts/start-with-ngrok.sh --role storyteller
# Plus additional tool:
export MIADI_TOOLS_ENABLED=miadi-rag-execute
\`\`\`

Result: Storyteller tools + RAG execution tool.

---

## 📊 Comparison Matrix

| Role | Primary Glyph | Focus | Avg. Tools |
|------|---------------|-------|------------|
| **architect** | 🧠 | Structure/DevOps | 20 |
| **storyteller** | 🌸 | Creative/Audio | 25 |
| **keeper** | 🌊 | Data/Wisdom | 20 |
| **operator** | ⚙️ | Workflow/Agents | 20 |
| **analyst** | 🔍 | Research/RAG | 15 |
| **developer** | 🛠️ | All Tools | 100+ |
| **minimal** | 🌱 | Memory Only | 10 |

**Last Updated**: 2026-03-04 (v2.2.0 Upgrade)
