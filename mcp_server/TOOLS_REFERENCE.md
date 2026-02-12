# Miadi MCP Server - Complete Tools Reference

**Version**: 2.0.0  
**Last Updated**: 2025-02-12  
**Total Tools**: 103

This document provides a reference for all available MCP tools.

---

## Tool Index by Category

- [Memory Operations](#memory-operations) (9 tools)
- [Session Management](#session-management) (6 tools)
- [Spiral Memory](#spiral-memory) (8 tools)
- [Ceremonial Diary](#ceremonial-diary) (9 tools)
- [Storytelling](#storytelling) (8 tools)
- [Live Story Monitor](#live-story-monitor) (5 tools)
- [Capability & Agent Info](#capability--agent-info) (3 tools)
- [AI Integration](#ai-integration) (2 tools)
- [Workflow Management](#workflow-management) (3 tools)
- [Forge State](#forge-state) (3 tools)
- [STC (Story Tech Component)](#stc-story-tech-component) (7 tools)
- [Narrative Performance](#narrative-performance) (4 tools)
- [Data Structures](#data-structures) (9 tools)
- [RAG (Research)](#rag-research) (4 tools)
- [Database Intelligence](#database-intelligence) (3 tools)
- [Integration Tools](#integration-tools) (11 tools)

---

## Memory Operations

### miadi-get-memory
**Category**: memory  
**Purpose**: Retrieve memory data from Redis

**Parameters**:
- `key` (string, optional): Memory key to retrieve
- `list` (boolean, optional): Set true to list all keys
- `pattern` (string, optional): Pattern for key matching
- `type` (enum, optional): Redis data type (auto, string, hash, list, set, zset)

**Example**:
\`\`\`typescript
{ "key": "user:123" }
\`\`\`

---

### miadi-store-memory
**Category**: memory  
**Purpose**: Store data in memory with TTL

**Parameters**:
- `key` (string, required): Key for storage
- `value` (string, required): Value to store
- `ttl` (number, optional): Time to live in seconds
- `type` (enum, optional): Type (string, hash, list)

**Example**:
\`\`\`typescript
{
  "key": "session:abc",
  "value": "{\"active\": true}",
  "ttl": 3600
}
\`\`\`

---

### miadi-update-memory-ttl
**Category**: memory  
**Purpose**: Update TTL for existing memory key

**Parameters**:
- `key` (string, required): Key to update
- `ttl` (number, required): New TTL in seconds

---

### miadi-get-memory-meta
**Category**: memory  
**Purpose**: Get metadata for a memory key

**Parameters**:
- `key` (string, required): Key to get metadata for

---

### miadi-scan-keys
**Category**: memory  
**Purpose**: Scan Redis keys with patterns

**Parameters**:
- `pattern` (string, optional): Glob pattern (default: "*")
- `regex` (string, optional): Regular expression filter
- `limit` (number, optional): Max results to return

**Example**:
\`\`\`typescript
{ "pattern": "session:*", "limit": 100 }
\`\`\`

---

### miadi-gather-memory-values
**Category**: memory  
**Purpose**: Gather multiple memory values at once

**Parameters**:
- `keys` (array[string], required): Array of keys to retrieve

---

### miadi-collect-memory
**Category**: memory  
**Purpose**: Collect specific memory keys

**Parameters**:
- `pattern` (string, optional): Pattern for collection

---

### miadi-view-key-content
**Category**: memory  
**Purpose**: View individual key content with formatting

**Parameters**:
- `key` (string, required): Key to view

---

### miadi-search-cluster
**Category**: memory  
**Purpose**: Search cluster for related keys

**Parameters**:
- `term` (string, required): Search term

---

## Session Management

### miadi-start-session
**Category**: session  
**Purpose**: Start new agent session with persona and mode

**Parameters**:
- `persona` (string, required): Agent persona ID or name
- `mode` (string, required): Session mode (desktop, walking, etc.)
- `userId` (string, optional): User identifier
- `context` (array, optional): Context variables

**Example**:
\`\`\`typescript
{
  "persona": "mia-recursive-architect",
  "mode": "desktop",
  "userId": "user123"
}
\`\`\`

---

### miadi-get-current-session
**Category**: session  
**Purpose**: Get current active session details

**Parameters**:
- `sessionId` (string, optional): Specific session ID to query

---

### miadi-switch-mode
**Category**: session  
**Purpose**: Switch mode in existing session

**Parameters**:
- `sessionId` (string, required): Session to modify
- `newMode` (string, required): New mode to activate

---

### miadi-switch-persona
**Category**: session  
**Purpose**: Switch persona in existing session

**Parameters**:
- `sessionId` (string, required): Session to modify
- `newPersona` (string, required): New persona to activate

---

### miadi-end-session
**Category**: session  
**Purpose**: End active session

**Parameters**:
- `sessionId` (string, required): Session to end

---

### miadi-list-sessions
**Category**: session  
**Purpose**: List all active sessions

**Parameters**: None

---

## Narrative Performance

### miadi-create-performance
**Category**: narrative-performance  
**Purpose**: Create text-to-audio performance session

**Parameters**:
- `textContent` (string, required): Text to transform
- `mode` (enum, optional): soft_ritual | emotional_storytelling | technical_epic
- `performerName` (string, optional): Narrator name
- `voiceGender` (enum, optional): MALE | FEMALE | NEUTRAL
- `languageCode` (string, optional): Language (e.g., en-US)

**Example**:
\`\`\`typescript
{
  "textContent": "In the beginning, there was code...",
  "mode": "emotional_storytelling",
  "voiceGender": "NEUTRAL"
}
\`\`\`

---

### miadi-get-performance
**Category**: narrative-performance  
**Purpose**: Get performance session details

**Parameters**:
- `sessionId` (string, required): Performance session ID

---

### miadi-delete-performance
**Category**: narrative-performance  
**Purpose**: Delete performance session

**Parameters**:
- `sessionId` (string, required): Performance session ID

---

### miadi-list-performances
**Category**: narrative-performance  
**Purpose**: List all performance sessions

**Parameters**: None

---

## Data Structures

### Lattices (Narrative Pattern Matrices)

#### miadi-get-lattice
**Purpose**: Get a lattice by key

**Parameters**:
- `key` (string, required): Lattice key

---

#### miadi-store-lattice
**Purpose**: Store or update a lattice

**Parameters**:
- `key` (string, required): Lattice key
- `content` (any, required): Lattice content
- `metadata` (object, optional): Optional metadata

---

#### miadi-delete-lattice
**Purpose**: Delete a lattice

**Parameters**:
- `key` (string, required): Lattice key

---

#### miadi-list-lattices
**Purpose**: List all lattices matching pattern

**Parameters**:
- `pattern` (string, optional): Pattern filter

---

### Redstones (Compressed Wisdom Artifacts)

#### miadi-get-redstone
**Purpose**: Get a redstone by key

**Parameters**:
- `key` (string, required): Redstone key

---

#### miadi-store-redstone
**Purpose**: Store or update a redstone

**Parameters**:
- `key` (string, required): Redstone key
- `content` (any, required): Redstone content
- `metadata` (object, optional): Optional metadata

---

#### miadi-delete-redstone
**Purpose**: Delete a redstone

**Parameters**:
- `key` (string, required): Redstone key

---

#### miadi-list-redstones
**Purpose**: List all redstones matching pattern

**Parameters**:
- `pattern` (string, optional): Pattern filter

---

### Cluster Visualization

#### miadi-get-cluster-visualization
**Purpose**: Get cluster visualization data for relationship mapping

**Parameters**:
- `centerKey` (string, required): Central key for visualization
- `depth` (number, optional): Traversal depth

---

## RAG (Research)

### miadi-rag-execute
**Category**: rag  
**Purpose**: Execute RAG query with Two-Eyed Seeing (async, returns UUID)

**Parameters**:
- `query` (string, required): Research question
- `sessionId` (string, optional): Session for context
- `rephraserPrompt` (string, optional): Custom query perspective
- `responderPrompt` (string, optional): Custom response perspective
- `westernPerspective` (string, optional): Sequential/analytical lens
- `indigenousPerspective` (string, optional): Holistic/relational lens
- `ceremonialPhase` (string, optional): Ceremonial alignment
- `maxDuration` (number, optional): Max execution seconds

**Example**:
\`\`\`typescript
{
  "query": "What are the patterns in agent coordination?",
  "westernPerspective": "Analyze technical architecture",
  "indigenousPerspective": "Understand relational flows"
}
\`\`\`

---

### miadi-rag-status
**Category**: rag  
**Purpose**: Check RAG query execution status

**Parameters**:
- `uuid` (string, required): RAG execution UUID

---

### miadi-rag-results
**Category**: rag  
**Purpose**: Get completed RAG query results

**Parameters**:
- `uuid` (string, required): RAG execution UUID

---

### miadi-rag-execute-and-wait
**Category**: rag  
**Purpose**: Execute RAG query and wait for completion (synchronous)

**Parameters**:
- `query` (string, required): Research question
- `pollInterval` (number, optional): Polling interval ms (default: 3000)
- `maxWait` (number, optional): Max wait ms (default: 300000)
- Plus all parameters from miadi-rag-execute

---

## Database Intelligence

### miadi-db-threeways-summary
**Category**: database-intelligence  
**Purpose**: Get ThreeWays database change summary

**Returns**: what_changed, how_to_contribute, mastery_opportunities, current_state, recommendations

**Parameters**: None

---

### miadi-db-stats
**Category**: database-intelligence  
**Purpose**: Get database statistics

**Returns**: totalKeys, keysByCategory, recentActivity, healthMetrics

**Parameters**: None

---

### miadi-db-health
**Category**: database-intelligence  
**Purpose**: Analyze database health and performance

**Returns**: status, issues, recommendations

**Parameters**: None

---

## Integration Tools

### GitHub Integration

#### miadi-get-labels
**Purpose**: Get GitHub labels inventory

**Parameters**:
- `repo` (string, optional): Repository filter (owner/repo)

---

#### miadi-upsert-label
**Purpose**: Create or update GitHub label

**Parameters**:
- `name` (string, required): Label name
- `color` (string, required): Color hex (without #)
- `description` (string, optional): Label description

---

#### miadi-get-webhooks
**Purpose**: Get webhook configurations

**Parameters**: None

---

#### miadi-configure-webhook
**Purpose**: Configure a webhook

**Parameters**:
- `url` (string, required): Webhook URL
- `events` (array[string], required): Events to subscribe
- `active` (boolean, required): Active status

---

#### miadi-get-narrative-templates
**Purpose**: Get GitHub narrative templates

**Parameters**: None

---

#### miadi-upsert-narrative-template
**Purpose**: Create or update narrative template

**Parameters**:
- `name` (string, required): Template name
- `template` (string, required): Template content
- `variables` (array[string], optional): Template variables

---

### Flowise Integration

#### miadi-execute-flowise
**Purpose**: Execute Flowise chatflow

**Parameters**:
- `chatflowId` (string, required): Chatflow ID
- `question` (string, required): Question to ask
- `sessionId` (string, optional): Session for context

---

### Multiverse Integration

#### miadi-get-multiverse-state
**Purpose**: Get multiverse narrative state

**Parameters**: None

---

#### miadi-sync-multiverse
**Purpose**: Synchronize across multiverse

**Parameters**:
- `data` (any, required): Data to synchronize

---

### Cache Management

#### miadi-get-cache-stats
**Purpose**: Get cache statistics

**Parameters**: None

---

#### miadi-clear-cache
**Purpose**: Clear cache (optionally by pattern)

**Parameters**:
- `pattern` (string, optional): Pattern to match keys

---

## Additional Categories

For complete documentation of all 103 tools, including:
- Spiral Memory (8 tools)
- Ceremonial Diary (9 tools)
- Storytelling (8 tools)
- Live Story Monitor (5 tools)
- Capability & Agent Info (3 tools)
- AI Integration (2 tools)
- Workflow Management (3 tools)
- Forge State (3 tools)
- STC (Story Tech Component) (7 tools)

Please refer to the main [README.md](./README.md) or explore the [tool implementations](./src/tools/).

---

## Tool Naming Convention

All tools follow this pattern:
\`miadi-{action}-{resource}\`

Examples:
- `miadi-get-memory` - GET operation on memory
- `miadi-store-lattice` - STORE operation on lattice
- `miadi-rag-execute` - EXECUTE operation in RAG category

---

## Error Handling

All tools return consistent error responses:

\`\`\`typescript
{
  "error": "ErrorType",
  "message": "Detailed error message",
  "code": 500
}
\`\`\`

Common error codes:
- 400: Bad Request (missing/invalid parameters)
- 401: Unauthorized (invalid API token)
- 404: Not Found (resource doesn't exist)
- 500: Internal Server Error

---

**For role-based tool selection, see [ROLES.md](./ROLES.md)**
