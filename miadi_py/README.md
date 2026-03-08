# Miadi.PY

Python FastAPI implementation providing feature parity with the Node.js/TypeScript version.

## Version 0.3.0 (Dec 2024)

### New Routes Added

- `/api/hooks/list` - List installed GitHub webhook hooks
- `/api/session/newsession` - Webhook endpoint for new Claude session creation events
- `/api/labels/*` - GitHub label management (registry, usage, applications, renames, cross-repo)
- `/api/storytelling` - AI-assisted story generation with ceremonial alignment
- `/api/ceremonial-diary` - Diary entries with ceremonial alignment

### Features

- 40+ API endpoints with feature parity to Node.js implementation
- Revolutionary agent clarity improvements to narrative performance system
- GitHub webhook processing with agent-friendly ETL transformation
- Model Context Protocol (MCP) 1.0 support for enhanced agent communication
- Comprehensive test suite for automated parity verification
- Agent notification system with priority-based event filtering

### Running the Server

\`\`\`bash
# Using the CLI
miadi-server --host 0.0.0.0 --port 8000 --reload

# Or using uvicorn directly
uvicorn miadi_py.main:app --host 0.0.0.0 --port 8000 --reload
\`\`\`

### Environment Variables

- `KV_REST_API_URL` - Upstash Redis REST API URL
- `KV_REST_API_TOKEN` - Upstash Redis REST API token
- `THREEWAY_EH_TOKEN` - Token for newsession webhook authentication
- `ITERAX_TOKEN_WRITER` - Writer token for authenticated endpoints
- `ITERAX_TOKEN` - Read token for authenticated endpoints

🤖 Generated with [Claude Code](https://claude.ai/code)

Co-Authored-By: Claude <noreply@anthropic.com>
