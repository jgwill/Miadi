# Miadi MCP Server - Role-Based Tool Selection

This document details the 7 predefined roles for the Miadi MCP Server and how to use them for optimal tool access control.

## 🎯 Overview

Roles provide convenient presets for different use cases, automatically enabling the right set of tool categories or specific tools. You can use roles as-is or customize them with additional configuration.

## 📋 Predefined Roles

### 1. Developer Role

**Use Case**: Full system access for development, debugging, and testing  
**Categories**: All 16 categories  
**Total Tools**: 103 tools

\`\`\`bash
MIADI_TOOLS_ROLE=developer
\`\`\`

**Enabled Categories**:
- memory
- session
- spiral
- diary
- storytelling
- live-story-monitor
- capability
- ai
- workflow
- forge
- stc
- narrative-performance
- data-structures
- rag
- database-intelligence
- integration

**Best For**:
- Platform developers
- System integrators
- Full-stack debugging
- Testing

---

### 2. Storyteller Role

**Use Case**: Narrative creation, performance, and ceremonial practice  
**Categories**: 7 categories  
**Total Tools**: ~46 tools

\`\`\`bash
MIADI_TOOLS_ROLE=storyteller
\`\`\`

**Enabled Categories**:
- storytelling (story sessions, generation, outlines)
- narrative-performance (text-to-audio transformation)
- live-story-monitor (three-universe dashboard)
- diary (ceremonial diary with five-phase protocol)
- memory (storage for narrative elements)
- session (agent persona interaction)
- ai (creative AI assistance)

**Best For**:
- Content creators
- Narrative designers
- Performance artists
- Ceremonial practitioners
- Writers using AI assistance

**Example Workflow**:
1. Start ceremonial diary session
2. Generate story outline
3. Create narrative performance (text-to-audio)
4. Monitor story beats in live-story-monitor
5. Store narrative elements in memory

---

### 3. Researcher Role

**Use Case**: Research, analysis, and data exploration  
**Categories**: 7 categories  
**Total Tools**: ~38 tools

\`\`\`bash
MIADI_TOOLS_ROLE=researcher
\`\`\`

**Enabled Categories**:
- rag (Two-Eyed Seeing research queries)
- database-intelligence (system analytics)
- memory (data storage and retrieval)
- data-structures (lattices, redstones, clusters)
- spiral (memory descent and pattern search)
- session (research session management)
- ai (AI-assisted analysis)

**Best For**:
- Data analysts
- Research scientists
- Knowledge workers
- System observers
- Pattern discoverers

**Example Workflow**:
1. Execute RAG query with Two-Eyed Seeing
2. Store research findings in redstones
3. Create lattice structures for patterns
4. Analyze database intelligence summaries
5. Spiral descent through related data

---

### 4. Agent Role

**Use Case**: Agent workflows, coordination, and automation  
**Categories**: 6 categories  
**Total Tools**: ~31 tools

\`\`\`bash
MIADI_TOOLS_ROLE=agent
\`\`\`

**Enabled Categories**:
- session (session lifecycle management)
- workflow (GitHub events and coordination)
- capability (dynamic capability resolution)
- memory (agent memory operations)
- spiral (pattern tracking)
- ai (AI decision-making)

**Best For**:
- Autonomous agents
- Workflow automation
- GitHub event processing
- Multi-agent systems
- Capability-aware agents

**Example Workflow**:
1. Start agent session with specific persona
2. Register for GitHub workflow events
3. Resolve capabilities based on context
4. Store agent state in memory
5. Execute AI-powered decisions

---

### 5. Administrator Role

**Use Case**: System administration and configuration  
**Categories**: 5 categories  
**Total Tools**: ~27 tools

\`\`\`bash
MIADI_TOOLS_ROLE=administrator
\`\`\`

**Enabled Categories**:
- integration (webhooks, labels, cache, Flowise)
- database-intelligence (health monitoring)
- forge (system state management)
- memory (system data operations)
- session (admin session access)

**Best For**:
- System administrators
- DevOps engineers
- Platform managers
- Integration specialists
- Cache managers

**Example Workflow**:
1. Monitor database health
2. Configure GitHub webhooks
3. Manage label inventory
4. Clear cache when needed
5. Check system integration status

---

### 6. Observer Role

**Use Case**: Read-only monitoring and observation  
**Mode**: Specific tool selection (not category-based)  
**Total Tools**: 18 read-only tools

\`\`\`bash
MIADI_TOOLS_ROLE=observer
\`\`\`

**Enabled Tools** (read-only operations):
- `miadi-get-memory`
- `miadi-scan-keys`
- `miadi-gather-memory-values`
- `miadi-get-current-session`
- `miadi-list-sessions`
- `miadi-get-agent-info`
- `miadi-get-forge-state`
- `miadi-get-spiral`
- `miadi-query-diary`
- `miadi-db-threeways-summary`
- `miadi-db-stats`
- `miadi-get-performance`
- `miadi-get-lattice`
- `miadi-get-redstone`
- `miadi-rag-status`
- `miadi-rag-results`
- Additional read-only tools

**Best For**:
- Monitoring dashboards
- Read-only API clients
- Audit systems
- External observers
- Limited-access scenarios

**Note**: This role only enables GET/query operations, no write/delete operations.

---

### 7. Minimal Role

**Use Case**: Core operations only (memory + session)  
**Categories**: 2 categories  
**Total Tools**: ~15 tools

\`\`\`bash
MIADI_TOOLS_ROLE=minimal
\`\`\`

**Enabled Categories**:
- memory (basic storage operations)
- session (basic session management)

**Best For**:
- Simple integrations
- Minimal footprint deployments
- Learning/testing
- Resource-constrained environments
- Single-purpose applications

**Example Workflow**:
1. Start session
2. Store/retrieve memory values
3. End session

---

## 🔧 Customizing Roles

You can extend or restrict roles using additional environment variables:

### Add Categories to a Role

\`\`\`bash
MIADI_TOOLS_ROLE=storyteller
MIADI_TOOLS_ENABLED=rag,database-intelligence  # Add research capabilities
\`\`\`

### Add Specific Tools to a Role

\`\`\`bash
MIADI_TOOLS_ROLE=minimal
MIADI_TOOLS_ENABLED=miadi-rag-execute,miadi-get-lattice  # Add specific tools
\`\`\`

### Remove Tools from a Role

\`\`\`bash
MIADI_TOOLS_ROLE=developer
MIADI_TOOLS_DISABLED=miadi-delete-performance,miadi-clear-cache  # Restrict deletions
\`\`\`

### Disable Entire Categories

\`\`\`bash
MIADI_TOOLS_ROLE=developer
MIADI_TOOLS_DISABLED=integration  # Remove integration category
\`\`\`

---

## 🎨 Configuration Priority

When multiple configuration methods are used, they are applied in this order:

1. **Role Selection** (`MIADI_TOOLS_ROLE`) - Base configuration
2. **Explicit Category Enablement** (`MIADI_TOOLS_ENABLED` with categories)
3. **Explicit Tool Enablement** (`MIADI_TOOLS_ENABLED` with tool names)
4. **Category Disablement** (`MIADI_TOOLS_DISABLED` with categories)
5. **Tool Disablement** (`MIADI_TOOLS_DISABLED` with tool names)

**Example with Priority**:
\`\`\`bash
MIADI_TOOLS_ROLE=storyteller              # Base: 7 categories
MIADI_TOOLS_ENABLED=rag                    # Add rag category
MIADI_TOOLS_DISABLED=miadi-store-memory    # Remove specific tool
\`\`\`

Result: Storyteller tools + RAG tools - memory storage

---

## 📊 Role Comparison Table

| Feature | Developer | Storyteller | Researcher | Agent | Admin | Observer | Minimal |
|---------|-----------|-------------|------------|-------|-------|----------|---------|
| **Categories** | 16 | 7 | 7 | 6 | 5 | - | 2 |
| **Total Tools** | 103 | ~46 | ~38 | ~31 | ~27 | 18 | ~15 |
| **Write Access** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| **Delete Access** | ✅ | ✅ | Limited | Limited | ✅ | ❌ | Limited |
| **AI Tools** | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Memory Ops** | ✅ | ✅ | ✅ | ✅ | ✅ | Read-only | ✅ |
| **Admin Tools** | ✅ | ❌ | ❌ | ❌ | ✅ | Read-only | ❌ |
| **Best For** | Dev/Test | Creative | Analysis | Automation | Ops | Monitoring | Simple |

---

## 🔍 Discovering Available Tools

After starting the MCP server, check the console output to see which tools are enabled:

\`\`\`
🔧 Tool Registry Configuration:
   Total tools available: 103
   Tools to register: 46

📋 Enabled tool categories:
   storytelling: 8 tools
   narrative-performance: 4 tools
   live-story-monitor: 5 tools
   diary: 9 tools
   memory: 9 tools
   session: 6 tools
   ai: 2 tools

✅ 46 tools registered successfully
\`\`\`

---

## 💡 Best Practices

1. **Start with a Role**: Choose the role closest to your use case
2. **Customize Incrementally**: Add only what you need beyond the role
3. **Use Observer for Dashboards**: Read-only is safer for monitoring
4. **Developer for Testing**: Full access helps during development
5. **Minimal for Production**: Limit attack surface in production
6. **Document Custom Configs**: Note any custom tool selections for your team

---

## 🛡️ Security Considerations

- **Observer Role**: Use for untrusted clients or public dashboards
- **Minimal Role**: Reduces risk in constrained environments
- **Disable Dangerous Tools**: Remove delete/clear operations if not needed
- **API Token Security**: Role selection doesn't replace proper token security
- **Audit Logs**: Monitor tool usage in production environments

---

## 📝 Environment Variable Reference

| Variable | Type | Example |
|----------|------|---------|
| `MIADI_TOOLS_ROLE` | String | `storyteller` |
| `MIADI_TOOLS_ENABLED` | CSV | `memory,session,rag` |
| `MIADI_TOOLS_DISABLED` | CSV | `integration,miadi-clear-cache` |
| `MIADI_TOOLS_DEFAULT_ENABLED` | Boolean | `true` (default if no config) |

---

## 🔗 Related Documentation

- [Main README](./README.md) - Installation and quick start
- [Tool Registry](./src/tool-registry.ts) - Technical implementation
- [API Client](./src/api-client.ts) - API endpoint wrappers

---

**Last Updated**: 2025-02-12  
**Version**: 2.0.0
