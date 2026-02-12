# Flowise Chatbot Embedding System

**Issue:** [jgwill/Miadi#152](https://github.com/jgwill/Miadi/issues/152)

## Overview

System for registering and embedding Flowise ChatFlow/AgentFlowV2 chatbots into the application.

## Architecture

\`\`\`
┌─────────────────┐     ┌──────────────────┐     ┌─────────────┐
│  /chatbot/[uuid]│────▶│ /api/chatbot/*   │────▶│   Redis     │
│   (FullPageChat)│     │  (Registration)  │     │  (Storage)  │
└─────────────────┘     └──────────────────┘     └─────────────┘
        │                        │
        │                        │
        ▼                        ▼
┌─────────────────┐     ┌──────────────────┐
│  flowise-embed  │     │  Flowise Server  │
│      -react     │────▶│  (localhost:3222)│
└─────────────────┘     └──────────────────┘
\`\`\`

## Phase 1: Full Page Embedding ✅

- **Registration API**: `/api/chatbot/register` (CRUD)
- **List API**: `/api/chatbot/list`
- **Dynamic Page**: `/chatbot/[uuid]` (FullPageChat component)
- **Index Page**: `/chatbot` (list all registered chatbots)

## Phase 2: Popup Embedding (Future)

- BubbleChat component integration
- Cross-page popup support
- Position and behavior configuration

## API Endpoints

### POST /api/chatbot/register

Register a new chatbot.

\`\`\`json
{
  "chatflowid": "69618090-65f7-4547-a342-86c7428cd7ab",
  "namespace": "My Chatbot",
  "apiHost": "http://localhost:3222",
  "type": "agentflow",
  "theme": { /* FlowiseTheme */ },
  "chatflowConfig": { /* optional */ },
  "observersConfig": { /* optional */ }
}
\`\`\`

### GET /api/chatbot/register?chatflowid=<id>

Get a registered chatbot by ID.

### PUT /api/chatbot/register

Update an existing chatbot registration.

### DELETE /api/chatbot/register?chatflowid=<id>

Remove a chatbot registration.

### GET /api/chatbot/list

List all registered chatbots.

## Usage

### 1. Install dependencies

\`\`\`bash
pnpm install
\`\`\`

### 2. Start the app

\`\`\`bash
pnpm dev
\`\`\`

### 3. Seed initial chatbots

\`\`\`bash
./feat-152-flowise-embed-3648e5d7-5fea-47ea-a81e-9ff3bb274b6c/seed-chatbots.sh
\`\`\`

### 4. Access chatbots

- **Registry**: http://localhost:3335/chatbot
- **Direct**: http://localhost:3335/chatbot/<chatflowid>

## Registered Chatbots

| Namespace | chatflowid | Type |
|-----------|------------|------|
| IntelligentResearchIsCeremonyRAG260116 | `69618090-65f7-4547-a342-86c7428cd7ab` | agentflow |
| researchIsCeremonyShawnWilson | `25b531b5-2b2b-4ab0-9d61-49d0296d8ac2` | agentflow |

## Redis Key Structure

\`\`\`
chatbot:registry:<chatflowid>   → ChatbotConfig JSON
chatbot:registry:index          → Set of chatflowids
\`\`\`

## Files Created

| Path | Description |
|------|-------------|
| `types/flowise-chatbot.ts` | TypeScript types |
| `app/api/chatbot/register/route.ts` | Registration API |
| `app/api/chatbot/list/route.ts` | List API |
| `app/chatbot/page.tsx` | Index page |
| `app/chatbot/[uuid]/page.tsx` | Dynamic chatbot page |

## Theme Configuration

See `Config_Overrides/260116061004.txt` for available config override options.

Full theme options in `FullPage_React/260116060923.txt` and `Popup_React/260116060852.txt`.

---

## Future: Hook-Based Auto-Registration (Phase 3)

### Vision

A local agent hook (`chatbot_registration`) in `.github-hooks/` that:

1. **Observes** new ChatFlow/AgentFlow creations in Flowise
2. **Samples** the chatbot (1-3 test conversations)
3. **Generates** intelligent registration metadata from samples
4. **Registers** automatically with evolved theme/config

### Architecture Concept

\`\`\`
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│  Flowise Event  │────▶│ .github-hooks/       │────▶│ /api/chatbot/   │
│  (new chatflow) │     │ chatbot_registration │     │ register        │
└─────────────────┘     └──────────────────────┘     └─────────────────┘
                                 │
                                 │ 1-3 sample calls
                                 ▼
                        ┌──────────────────────┐
                        │  Flowise API         │
                        │  /api/v1/prediction/ │
                        └──────────────────────┘
                                 │
                                 │ analyze responses
                                 ▼
                        ┌──────────────────────┐
                        │  Generate:           │
                        │  - Starter prompts   │
                        │  - Welcome message   │
                        │  - Theme colors      │
                        │  - Namespace         │
                        └──────────────────────┘
\`\`\`

### Hook Pattern (from `newsessionuuid`)

\`\`\`bash
#!/bin/bash
# .github-hooks/chatbot_registration

PAYLOAD=$(cat)

CHATFLOW_ID=$(echo "$PAYLOAD" | jq -r '.chatflowid')
CHATFLOW_NAME=$(echo "$PAYLOAD" | jq -r '.name // "Unnamed"')
API_HOST=$(echo "$PAYLOAD" | jq -r '.apiHost // "http://localhost:3222"')

# Sample the chatbot
SAMPLE_RESPONSE=$(curl -s -X POST "$API_HOST/api/v1/prediction/$CHATFLOW_ID" \
  -H "Content-Type: application/json" \
  -d '{"question": "Hello, what can you help me with?"}')

# Extract capabilities from response
CAPABILITIES=$(echo "$SAMPLE_RESPONSE" | jq -r '.text' | head -c 500)

# Generate intelligent registration
curl -X POST "http://localhost:3335/api/chatbot/register" \
  -H "Content-Type: application/json" \
  -d "{
    \"chatflowid\": \"$CHATFLOW_ID\",
    \"namespace\": \"$CHATFLOW_NAME\",
    \"apiHost\": \"$API_HOST\",
    \"type\": \"agentflow\",
    \"theme\": {
      \"chatWindow\": {
        \"welcomeMessage\": \"$(echo "$CAPABILITIES" | head -c 200)\",
        \"starterPrompts\": [\"What can you help me with?\"]
      }
    }
  }"
\`\`\`

### Integration Points

1. **Flowise Webhooks**: Configure Flowise to emit events on chatflow creation
2. **Local Webhook Router**: Route to `.github-hooks/chatbot_registration`
3. **Sampling Logic**: Intelligent conversation sampling (3 rounds)
4. **Metadata Generation**: LLM-assisted theme and prompt generation

### Trace Storage (Redis)

\`\`\`
chatbot:trace:<chatflowid>:samples   → Array of sample conversations
chatbot:trace:<chatflowid>:analysis  → LLM-generated capability analysis
chatbot:trace:<chatflowid>:evolution → Version history of registrations
\`\`\`

### Benefits

- **Zero-touch registration**: New chatbots auto-appear in registry
- **Intelligent defaults**: Themes/prompts derived from actual capabilities
- **Audit trail**: Complete trace of what the chatbot can do
- **Evolution tracking**: See how chatbot registrations evolve over time
