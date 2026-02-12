# RAG (Retrieval-Augmented Generation) Scripts

## Overview

This directory contains scripts for executing long-running RAG queries against Flowise chatflows with Two-Eyed Seeing methodology integration.

## Components

### 1. `flowise-query.sh`

Main script for executing RAG queries with Flowise integration.

**Features**:
- Flowise chatflow API integration via curl
- Two-Eyed Seeing query structuring (Western + Indigenous perspectives)
- Session ID support for conversational continuity
- Custom rephraser and responder prompts
- Progress tracking in Redis
- Langfuse trace integration (optional)
- Retriever attached documents support
- PostgreSQL vector store integration

**Usage**:
\`\`\`bash
./flowise-query.sh <uuid> <sessionId> <query> <flowiseUrl> <chatflowId> <traceId> \
                   <westernLens> <indigenousLens> <rephraserPrompt> <responderPrompt> <maxDuration>
\`\`\`

**Example**:
\`\`\`bash
./flowise-query.sh \
  "rag-1730229600000-abc123" \
  "session-123" \
  "What are authentication patterns?" \
  "http://localhost:3000/api/v1/prediction" \
  "chatflow-id-here" \
  "trace-uuid" \
  "Technical security analysis" \
  "Relational boundary protocols" \
  "" \
  "" \
  "300"
\`\`\`

**Environment Variables**:
- `UPSTASH_REDIS_REST_URL` - Redis REST API URL (required)
- `UPSTASH_REDIS_REST_TOKEN` - Redis auth token (required)
- `LANGFUSE_API_KEY` - Langfuse API key (optional)
- `LANGFUSE_HOST` - Langfuse host URL (optional)
- `FLOWISE_API_URL` - Default Flowise URL (optional)
- `FLOWISE_CHATFLOW_ID` - Default chatflow ID (optional)

## API Integration

### Execute RAG Query

\`\`\`bash
POST /api/rag/execute
Content-Type: application/json

{
  "query": "Research question here",
  "sessionId": "optional-session-id",
  "rephraserPrompt": "Custom rephraser perspective",
  "responderPrompt": "Custom responder perspective",
  "westernPerspective": "Sequential analytical lens",
  "indigenousPerspective": "Holistic relational lens",
  "ceremonialPhase": "nindokendaan",
  "flowiseUrl": "http://localhost:3000/api/v1/prediction",
  "maxDuration": 300
}
\`\`\`

**Response**:
\`\`\`json
{
  "uuid": "rag-1730229600000-abc123",
  "status": "running",
  "traceId": "trace-uuid",
  "estimatedDuration": 180,
  "startedAt": "2024-10-29T18:00:00.000Z",
  "sessionId": "session-123"
}
\`\`\`

### Poll Status

\`\`\`bash
GET /api/rag/status/{uuid}
\`\`\`

**Response**:
\`\`\`json
{
  "uuid": "rag-1730229600000-abc123",
  "status": "running",
  "progress": 67,
  "currentPhase": "synthesizing",
  "message": "Applying Two-Eyed Seeing synthesis...",
  "startedAt": "2024-10-29T18:00:00.000Z",
  "sessionId": "session-123"
}
\`\`\`

### Retrieve Results

\`\`\`bash
GET /api/rag/results/{uuid}
\`\`\`

**Response**:
\`\`\`json
{
  "uuid": "rag-1730229600000-abc123",
  "status": "completed",
  "results": {
    "synthesis": "Complete research narrative...",
    "westernFindings": ["Finding 1", "Finding 2"],
    "indigenousFindings": ["Insight 1", "Insight 2"],
    "twoEyedAnalysis": "Integration of both perspectives...",
    "sources": [
      {
        "title": "Source Document",
        "url": "https://example.com",
        "content": "Excerpt...",
        "vectorScore": 0.95
      }
    ],
    "recommendations": ["Action 1", "Action 2"],
    "attachedDocuments": [
      {
        "pageContent": "Document text...",
        "metadata": { "source": "file.pdf", "page": 1 }
      }
    ]
  },
  "spiralKey": "RAG.session-123.1730229600000",
  "diaryEntryId": "diary-1730229600000",
  "completedAt": "2024-10-29T18:03:00.000Z",
  "sessionId": "session-123"
}
\`\`\`

## Two-Eyed Seeing Integration

The RAG system implements Two-Eyed Seeing methodology by structuring queries with dual perspectives:

1. **Western Lens** (Sequential Thinking):
   - Analytical, linear, cause-effect
   - Technical precision
   - Empirical evidence focus

2. **Indigenous Lens** (Holistic Thinking):
   - Relational, circular, interconnected
   - Contextual wisdom
   - Long-term impact awareness

Both perspectives are synthesized in the final results, honoring the principle of learning to see from one eye with the strengths of Indigenous knowledge and from the other with the strengths of Western knowledge, and using both eyes together for the benefit of all.

## Flowise Configuration

### Required Flowise Setup:

1. **Chatflow Configuration**:
   - Create chatflow with retriever node
   - Connect to PostgreSQL vector store
   - Configure document loader
   - Add rephraser and responder prompts

2. **API Endpoint**:
   - Format: `http://your-flowise-host:3000/api/v1/prediction/{chatflowId}`
   - Enable API access in Flowise settings

3. **Session Support**:
   - Enable conversation history
   - Configure session management

### Custom Prompts:

**Rephraser Prompt Example**:
\`\`\`
Rephrase the user's question using both sequential (Western) and holistic (Indigenous) thinking patterns. Consider technical precision AND relational context.
\`\`\`

**Responder Prompt Example**:
\`\`\`
Synthesize retrieved information through Two-Eyed Seeing. Present findings from both analytical and relational perspectives, then integrate them for comprehensive understanding.
\`\`\`

## Redis Data Layer

### Keys:
- `RAG.Status.{uuid}` - Query execution status (24h TTL)
- `RAG.Progress.{uuid}` - Real-time progress updates (24h TTL)
- `RAG.Context.{uuid}` - Query context and parameters (24h TTL)
- `RAG.Results.{uuid}` - Completed results (24h TTL)
- `RAG.{sessionId}.{timestamp}` - Spiral memory storage (30 days TTL)

### Vector Store Connection:

The system supports connecting to the same PostgreSQL vector database used by Flowise:

\`\`\`typescript
// Example vector store query
const vectorResults = await pgvector.similaritySearch(
  query,
  k: 5,
  filter: { sessionId }
);
\`\`\`

## Langfuse Integration

When `LANGFUSE_API_KEY` is set, the system creates traces with observations:

- Initial query trace
- Progress updates as observations
- Final results with metadata
- Attached source documents

## Error Handling

The scripts handle various error scenarios:

1. **Timeout**: Query exceeds `maxDuration`
2. **Flowise Errors**: Invalid chatflow, connection issues
3. **Redis Errors**: Connection failures, permission issues
4. **Invalid Responses**: Malformed JSON, missing fields

All errors are logged to Redis status and returned via API.

## Security

- Whitelisted script execution only
- No arbitrary bash command injection
- UUID-based access control
- Time-limited results (24h)
- Environment variable authentication

## Ceremonial Alignment

All RAG operations align with **Nindokendaan** (Two-Eyed Research) phase:
- Sacred space for inquiry
- Respectful knowledge gathering
- Integration of multiple ways of knowing
- Seven-generation impact consideration

## Future Enhancements

- [ ] WebSocket support for real-time streaming
- [ ] Multi-chatflow orchestration (query multiple RAGs)
- [ ] Vector similarity threshold configuration
- [ ] Custom embedding model support
- [ ] Batch query processing
- [ ] Claude Agent SDK integration for agent-driven research
