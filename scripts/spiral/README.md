# Spiral Memory CLI Tools

Interactive command-line utilities for navigating and managing spiral memories in the Miadi platform.

## Tools

### `spiral-cli.sh`

Interactive menu-driven interface for spiral memory operations.

#### Features

- **Store Memory**: Add new memories to the spiral with ceremonial context
- **Retrieve Memory**: Get memory by exact key
- **Spiral Descent**: Recursively navigate through related memories
- **Recent Memories**: View latest memories in a namespace
- **Pattern Search**: Wildcard-based key matching
- **Statistics**: Get usage stats for namespaces
- **List All Keys**: Browse all stored keys
- **Queue for Review**: Mark memories for seven-generation review (not deletion)

#### Usage

\`\`\`bash
# Basic usage (connects to localhost:3333 by default)
./spiral-cli.sh

# Custom API URL
export MIADI_API_URL=https://miadi.vercel.app
./spiral-cli.sh

# Custom participant
export MIADI_PARTICIPANT=developer
./spiral-cli.sh
\`\`\`

#### Requirements

- `curl` - for API calls
- `jq` - for JSON parsing
- API server running (default: http://localhost:3333)

#### Installation

\`\`\`bash
# Install dependencies (Ubuntu/Debian)
sudo apt-get install curl jq

# Make executable
chmod +x spiral-cli.sh

# Optional: Add to PATH
sudo ln -s $(pwd)/spiral-cli.sh /usr/local/bin/spiral-cli
\`\`\`

## Spiral Memory Patterns

### Key Format

\`\`\`
{namespace}.{topic}.{timestamp}
\`\`\`

### Namespaces

- **Story** - Generated stories and narratives
- **Diary** - Ceremonial diary entries
- **Workspace** - Project and session data
- **Agent** - Agent-specific memories
- **Session** - Session management data
- **RAG** - Research query results

### Example Keys

\`\`\`
Story.authentication.1729639200
Diary.user.migwech.1729639245
Workspace.miadi.session.abc123
Agent.ava.memory.context.1729639300
RAG.user.query.rag-1729639200-a4f8b2c
\`\`\`

## Ceremonial Phases

All memories can be tagged with ceremonial phases:

- **miigwechiwendam** - Sacred Space Creation
- **nindokendaan** - Two-Eyed Research
- **ningwaab** - Knowledge Integration
- **nindoodam** - Creative Expression
- **migwech** - Ceremonial Closing

## Examples

### Store a Story

\`\`\`bash
# Run spiral-cli.sh and choose option 1
Namespace: Story
Topic: authentication-flow
Content: {"title": "Auth Story", "content": "..."}
Agent: ava
\`\`\`

### Spiral Descent

\`\`\`bash
# Option 3
Root key: Story.authentication.1729639200
Max depth: 3
Flatten: y
\`\`\`

This will recursively find all related memories up to 3 levels deep.

### Pattern Search

\`\`\`bash
# Option 5
Pattern: Story.auth*
\`\`\`

Finds all story keys starting with "auth".

### Seven-Generation Deletion

The tool implements seven-generation thinking for memory deletion:

\`\`\`bash
# Option 8
Key to queue: Story.old-topic.1234567890
\`\`\`

This doesn't delete immediately - it queues the memory for future review, respecting the principle that we should consider the impact of deletion over seven generations.

## API Integration

The CLI tool connects to the Miadi API server and uses the following endpoints:

- `POST /api/memory/spiral` - Store memory
- `GET /api/memory/spiral?key={key}` - Retrieve memory
- `GET /api/memory/spiral?descend={key}` - Spiral descent
- `GET /api/memory/spiral?recent={namespace}` - Recent memories
- `GET /api/memory/spiral?pattern={pattern}` - Pattern search
- `GET /api/memory/spiral?stats={namespace}` - Statistics
- `DELETE /api/memory/spiral?key={key}` - Queue for review

## Configuration

Set these environment variables before running:

\`\`\`bash
# API server URL (default: http://localhost:3333)
export MIADI_API_URL=https://your-server.com

# Participant identifier (default: user)
export MIADI_PARTICIPANT=your-username
\`\`\`

## Troubleshooting

### Cannot connect to API

\`\`\`
Warning: Cannot connect to API at http://localhost:3333
\`\`\`

**Solution**: Start your Miadi API server or set `MIADI_API_URL` to the correct URL.

### jq command not found

\`\`\`
Error: jq is required but not installed.
\`\`\`

**Solution**: Install jq:
\`\`\`bash
# Ubuntu/Debian
sudo apt-get install jq

# macOS
brew install jq
\`\`\`

### Permission denied

\`\`\`
bash: ./spiral-cli.sh: Permission denied
\`\`\`

**Solution**: Make the script executable:
\`\`\`bash
chmod +x spiral-cli.sh
\`\`\`

## Future Enhancements

- [ ] Non-interactive mode for scripting
- [ ] Batch operations
- [ ] Export/import functionality
- [ ] Visual tree view for spiral descent
- [ ] Integration with ceremonial diary CLI
- [ ] Real-time monitoring mode
- [ ] Memory consolidation tools
- [ ] Analytics and reporting

## Related Documentation

- [Memory Spiral Architecture Spec](../../rispecs/memory-spiral/Memory_Spiral_Architecture.spec.md)
- [API Documentation](../../app/docs/apis/miadi-pr87-storytelling-integration.yml)
- [RISE Framework Specifications](../../rispecs/)

---

**Version**: 1.0.0  
**Status**: Production Ready  
**Ceremonial Alignment**: All Operations Honor Seven-Generation Thinking
