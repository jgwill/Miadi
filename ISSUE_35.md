# Issue #35: Webhook System Enhancements

## Objective
Enhance the GitHub webhook system with improved data processing, TTL management, and agent-friendly data transformation for "Spiral Agents" (voice conversation agents).

## Requirements
1. **Timestamp Format**: Change from `20250623T14391` to `YYmmDDHHmmss` format
2. **JSON ETL Parser**: Create transformer for GitHub webhook data to extract essential fields for agents
3. **TTL Management**: Implement configurable TTL using environment variables
4. **Documentation Updates**: Update OpenAPI specs and ROADMAP
5. **Agent Data Structure**: Focus on: title, labels, body, assignee, comments, stars, reactions, branch

## Progress

### ✅ Environment Variables Added
\`\`\`
EH_TIMEZONE="-5"
EH_TIMEZONE_NAME="America/New_York"
EH_WEBHOOK_GITHUB_TTL='604800'  # 1 week
EH_MEMORY_TTL='-1'
EH_STORY_TTL='2204800'
EH_REDSTONE_TTL='604800'
EH_LATTICE_TTL='604800'
\`\`\`

### ✅ Completed
- [x] Create GitHub webhook ETL parser class (`lib/github-webhook-etl.ts`)
- [x] Update webhook route with new timestamp format
- [x] Implement TTL configuration using environment variables
- [x] Update OpenAPI specifications (both main and complete)
- [x] Update ROADMAP.md with Version 2.1.1

### 📝 Notes
- Current example: `Workspace.jgwill.Miadi:issue.34.20250623T14391`
- Target format: `Workspace.jgwill.Miadi:issue.34.250623143900`
- TTL: 1 week (604800 seconds) for webhook data

## 🏗️ Implementation Details

### ETL Parser (`lib/github-webhook-etl.ts`)
- **Agent-Friendly Interface**: Simplified structure for Spiral Agents
- **Event Type Support**: Issues, Pull Requests, Push, Comments, Releases
- **Key Data Extraction**: Title, labels, body, assignees, reactions, branch info
- **Timestamp Generation**: YYmmDDHHmmss format for consistent key naming
- **Type Safety**: Full TypeScript interfaces for reliable data handling

### Webhook Route Updates (`app/api/workflow/webhook/route.ts`)
- **Dual Storage**: Raw webhook data + processed agent data
- **TTL Configuration**: Environment-driven retention policies
- **Error Handling**: Graceful failures with continued processing
- **Response Enhancement**: Returns both raw eventId and structured key

### Environment Variables
\`\`\`
EH_WEBHOOK_GITHUB_TTL='604800'  # 1 week for raw webhook data
EH_STORY_TTL='2592000'          # 30 days for agent-processed data
EH_MEMORY_TTL='-1'              # Persistent for general memory
EH_REDSTONE_TTL='604800'        # 1 week for redstones
EH_LATTICE_TTL='604800'         # 1 week for lattices
\`\`\`

## ✨ Key Benefits for Spiral Agents
1. **Simplified Data Structure**: No need to parse verbose GitHub JSON
2. **Focused Information**: Only essential fields for voice conversations
3. **Structured Keys**: Predictable workspace organization
4. **Retention Management**: Appropriate TTL for different data types
5. **Type Safety**: Reliable data structure for agent processing

## 🔍 Testing Ready
The implementation is ready for testing with real GitHub webhook events. The ETL parser will transform any GitHub webhook into agent-friendly format automatically.

## 🐛 Bug Fix Applied
**Issue**: Duplicate keys were being created for the same GitHub event
- `Workspace.jgwill.jgtpy:issue.39.20250624T13281` (old workflow engine)
- `Workspace.jgwill.jgtpy:issue.39.250624092811` (new ETL parser)

**Root Cause**: Webhook route was calling both the old workflow engine AND the new ETL parser

**Solution**: Removed the call to the old workflow engine since the new ETL parser now handles all event processing and creates clean agent-friendly data

**Files Updated**: `app/api/workflow/webhook/route.ts` - Removed lines 96-117 that triggered the old workflow engine
