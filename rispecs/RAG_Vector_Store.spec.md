# RAG Vector Store Integration Specification

## Overview

This specification defines how the Miadi platform integrates with PostgreSQL-based vector stores for RAG (Retrieval-Augmented Generation) operations, enabling direct access to indexed documents and retrieval results across multiple contexts.

## Vision

**"Making retrieved knowledge accessible across the platform"** - Vector store integration enables seamless access to document sources, retrieval results, and semantic search capabilities throughout the Miadi ecosystem.

## Core Concepts

### Vector Store Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│                    Miadi Platform                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐ │
│  │  RAG API     │    │  Direct      │    │  MCP Tools   │ │
│  │  (Flowise)   │───▶│  Queries     │◀───│  (postgres)  │ │
│  └──────────────┘    └──────────────┘    └──────────────┘ │
│         │                    │                    │        │
│         └────────────────────┼────────────────────┘        │
│                              ▼                             │
│                  ┌──────────────────────┐                  │
│                  │  PostgreSQL Vector   │                  │
│                  │  Store (pgvector)    │                  │
│                  └──────────────────────┘                  │
│                              │                             │
│              ┌───────────────┼───────────────┐            │
│              ▼               ▼               ▼            │
│     ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│     │ Documents   │  │ Embeddings  │  │ Metadata    │   │
│     │ Collection  │  │ (vectors)   │  │ & Sources   │   │
│     └─────────────┘  └─────────────┘  └─────────────┘   │
└─────────────────────────────────────────────────────────────┘
\`\`\`

### Integration Patterns

1. **Post-RAG Retrieval**: Access full documents after Flowise RAG query
2. **Direct Vector Search**: Query vector store independently for semantic search
3. **Document Discovery**: Browse and explore indexed document collections
4. **Source Distribution**: Share retrieval results across platform contexts
5. **Metadata Enrichment**: Enhance documents with ceremonial context

## Use Cases

### 1. Post-RAG Document Access

**Scenario**: User gets retrieval results from Flowise RAG, wants full document access

**Flow**:
\`\`\`typescript
// 1. Execute RAG query via Flowise
const { uuid } = await fetch('/api/rag/execute', {
  method: 'POST',
  body: JSON.stringify({ query: 'Research topic' })
});

// 2. Get results with attached documents
const { attachedDocuments } = await fetch(`/api/rag/results/${uuid}`);
// attachedDocuments includes: pageContent, metadata, source, score

// 3. Access full document from vector store
const fullDoc = await fetch('/api/vector-store/document', {
  method: 'POST',
  body: JSON.stringify({
    source: attachedDocuments[0].metadata.source,
    collectionName: 'project-docs'
  })
});
\`\`\`

**API Required**: `/api/vector-store/document`

### 2. Direct Semantic Search

**Scenario**: Search documents without Flowise, directly from vector store

**Flow**:
\`\`\`typescript
const results = await fetch('/api/vector-store/search', {
  method: 'POST',
  body: JSON.stringify({
    query: 'authentication patterns',
    collectionName: 'knowledge-base',
    topK: 10,
    minScore: 0.7,
    filters: {
      category: 'security',
      ceremonialPhase: 'nindokendaan'
    }
  })
});
\`\`\`

**API Required**: `/api/vector-store/search`

### 3. Document Collection Management

**Scenario**: Browse available document collections and their statistics

**Flow**:
\`\`\`typescript
// List all collections
const collections = await fetch('/api/vector-store/collections');

// Get collection statistics
const stats = await fetch(`/api/vector-store/collections/${collectionName}/stats`);
// Returns: documentCount, embeddingDimension, lastUpdated, size
\`\`\`

**APIs Required**: 
- `/api/vector-store/collections`
- `/api/vector-store/collections/{name}/stats`

### 4. Cross-Context Distribution

**Scenario**: Use RAG results in multiple platform contexts

**Flow**:
\`\`\`typescript
// Store RAG results in spiral memory with vector metadata
await fetch('/api/memory/spiral', {
  method: 'POST',
  body: JSON.stringify({
    key: `RAG.${topic}.${timestamp}`,
    value: {
      synthesis: results.synthesis,
      vectorSources: attachedDocuments.map(doc => ({
        collection: doc.metadata.collection,
        documentId: doc.metadata.id,
        score: doc.metadata.score,
        source: doc.metadata.source
      }))
    }
  })
});

// Later retrieve and access full documents
const spiralResult = await fetch(`/api/memory/spiral?key=RAG.${topic}.${timestamp}`);
const fullDocs = await Promise.all(
  spiralResult.vectorSources.map(vs => 
    fetch(`/api/vector-store/document/${vs.documentId}`)
  )
);
\`\`\`

## Technical Implementation

### PostgreSQL Connection Configuration

\`\`\`typescript
// lib/vector-store-config.ts
export interface VectorStoreConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
  poolSize?: number;
}

export const vectorStoreConfig: VectorStoreConfig = {
  host: process.env.PGVECTOR_HOST || 'localhost',
  port: parseInt(process.env.PGVECTOR_PORT || '5432'),
  database: process.env.PGVECTOR_DATABASE || 'vector_store',
  user: process.env.PGVECTOR_USER || 'postgres',
  password: process.env.PGVECTOR_PASSWORD || '',
  ssl: process.env.PGVECTOR_SSL === 'true',
  poolSize: parseInt(process.env.PGVECTOR_POOL_SIZE || '10')
};
\`\`\`

### Vector Store Service

\`\`\`typescript
// lib/vector-store-service.ts
import { Pool } from 'pg';
import { vectorStoreConfig } from './vector-store-config';

export class VectorStoreService {
  private pool: Pool;

  constructor() {
    this.pool = new Pool(vectorStoreConfig);
  }

  async searchDocuments(params: {
    query: string;
    collectionName: string;
    topK?: number;
    minScore?: number;
    filters?: Record<string, any>;
  }): Promise<SearchResult[]> {
    // Implementation: Query pgvector with embedding similarity
  }

  async getDocument(params: {
    source: string;
    collectionName: string;
  }): Promise<Document> {
    // Implementation: Fetch full document by source
  }

  async listCollections(): Promise<Collection[]> {
    // Implementation: List available collections
  }

  async getCollectionStats(collectionName: string): Promise<CollectionStats> {
    // Implementation: Get collection metadata
  }
}
\`\`\`

### API Routes

#### 1. `/api/vector-store/search`
**Method**: POST  
**Purpose**: Direct semantic search in vector store

**Request**:
\`\`\`typescript
{
  query: string;
  collectionName: string;
  topK?: number;           // Default 10
  minScore?: number;       // Default 0.7
  filters?: {
    category?: string;
    ceremonialPhase?: string;
    dateRange?: { start: string; end: string };
    [key: string]: any;
  };
}
\`\`\`

**Response**:
\`\`\`typescript
{
  results: Array<{
    pageContent: string;
    metadata: {
      source: string;
      score: number;
      collection: string;
      id: string;
      [key: string]: any;
    };
  }>;
  totalResults: number;
  query: string;
  collectionName: string;
}
\`\`\`

#### 2. `/api/vector-store/document`
**Method**: POST  
**Purpose**: Retrieve full document by source/ID

**Request**:
\`\`\`typescript
{
  source?: string;         // Document source path
  id?: string;             // Document ID
  collectionName: string;
}
\`\`\`

**Response**:
\`\`\`typescript
{
  id: string;
  content: string;
  metadata: {
    source: string;
    collection: string;
    createdAt: string;
    updatedAt: string;
    size: number;
    [key: string]: any;
  };
  embedding?: number[];    // Optional if requested
}
\`\`\`

#### 3. `/api/vector-store/collections`
**Method**: GET  
**Purpose**: List available document collections

**Response**:
\`\`\`typescript
{
  collections: Array<{
    name: string;
    documentCount: number;
    embeddingDimension: number;
    description?: string;
    createdAt: string;
    lastUpdated: string;
  }>;
}
\`\`\`

#### 4. `/api/vector-store/collections/{name}/stats`
**Method**: GET  
**Purpose**: Get statistics for specific collection

**Response**:
\`\`\`typescript
{
  name: string;
  documentCount: number;
  embeddingDimension: number;
  totalSize: number;
  avgDocumentSize: number;
  createdAt: string;
  lastUpdated: string;
  topCategories?: Array<{ category: string; count: number }>;
  topSources?: Array<{ source: string; count: number }>;
}
\`\`\`

## MCP Tools Integration

### PostgreSQL MCP Server

**Tool**: `@modelcontextprotocol/server-postgres`

**Configuration** (`.mcp.json`):
\`\`\`json
{
  "mcpServers": {
    "postgres-vector": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-postgres",
        "postgresql://user:password@localhost:5432/vector_store"
      ]
    }
  }
}
\`\`\`

**Available Tools**:
- `postgres_query` - Execute SQL queries
- `postgres_list_tables` - List database tables
- `postgres_describe_table` - Get table schema
- `postgres_select` - SELECT queries with filters

**Usage in MCP Tools**:
\`\`\`typescript
// mcp_server/src/tools/vector-store-tools.ts
export const vectorStoreSearchTool = {
  name: 'miadi-vector-search',
  description: 'Search vector store for semantically similar documents',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string' },
      collectionName: { type: 'string' },
      topK: { type: 'number' }
    }
  },
  async handler(params: any) {
    // Call postgres_query via MCP
    // Or call API route
    return await fetch('/api/vector-store/search', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }
};
\`\`\`

## Ceremonial Alignment

### Two-Eyed Seeing in Vector Search

**Western Eye (Sequential)**:
- Embedding similarity scores
- Ranked retrieval results
- Metadata filtering
- Statistical relevance

**Indigenous Eye (Holistic)**:
- Relational document connections
- Ceremonial phase alignment
- Community knowledge patterns
- Seven-generation preservation

**Synthesis**:
Search results include both similarity scores AND relational context:
\`\`\`typescript
{
  result: {
    content: "...",
    westernScore: 0.92,        // Embedding similarity
    relationalContext: {
      ceremonialPhase: "nindokendaan",
      connectedDocuments: [...],
      communityRelevance: 0.85
    }
  }
}
\`\`\`

## Flowise Integration Points

### After RAG Query Completion

1. **Flowise returns** attached documents with metadata
2. **Store metadata** in spiral memory: `RAG.{topic}.{timestamp}`
3. **Preserve vector references** for future full document access
4. **Enable cross-query** document discovery

### Document Enrichment

\`\`\`typescript
// Enrich Flowise results with platform context
const enrichedResults = await Promise.all(
  flowiseResults.attachedDocuments.map(async (doc) => {
    const fullDoc = await vectorStore.getDocument({
      source: doc.metadata.source,
      collectionName: doc.metadata.collection
    });
    
    return {
      ...doc,
      fullContent: fullDoc.content,
      ceremonialContext: await getCeremonialContext(doc),
      relatedMemories: await spiralMemory.descend(
        `Doc.${doc.metadata.source}`, 2
      )
    };
  })
);
\`\`\`

## Security Considerations

### Access Control
- Document-level permissions
- Collection-level restrictions
- Rate limiting on searches
- Query logging and auditing

### Data Privacy
- PII filtering in results
- Sensitive document flagging
- Ceremonial boundary respect
- Seven-generation accountability

## Roadmap

### Phase 1: Foundation (Current)
- [x] Specification complete
- [ ] Vector store connection configuration
- [ ] Basic search API (`/api/vector-store/search`)
- [ ] Document retrieval API (`/api/vector-store/document`)

### Phase 2: Integration
- [ ] Flowise results → full document access
- [ ] MCP PostgreSQL tools integration
- [ ] Collection management APIs
- [ ] Spiral memory → vector store linking

### Phase 3: Enhancement
- [ ] Ceremonial context enrichment
- [ ] Relational document mapping
- [ ] Advanced filtering and faceting
- [ ] Real-time indexing updates

### Phase 4: Advanced Features
- [ ] Multi-collection orchestration
- [ ] Hybrid search (keyword + semantic)
- [ ] Document clustering and insights
- [ ] Community knowledge graphs

## Usage Examples

### Complete Workflow

\`\`\`typescript
// 1. Execute RAG query via Flowise
const ragResponse = await fetch('/api/rag/execute', {
  method: 'POST',
  body: JSON.stringify({
    query: 'Explain ceremonial diary phases',
    sessionId: 'session-123',
    westernPerspective: 'Process documentation',
    indigenousPerspective: 'Sacred practice methodology'
  })
});
const { uuid } = await ragResponse.json();

// 2. Poll for completion
let results;
while (true) {
  const status = await fetch(`/api/rag/status/${uuid}`);
  const statusData = await status.json();
  if (statusData.status === 'completed') {
    results = await fetch(`/api/rag/results/${uuid}`);
    break;
  }
  await new Promise(resolve => setTimeout(resolve, 5000));
}

// 3. Access full documents from vector store
const { attachedDocuments } = await results.json();
const fullDocuments = await Promise.all(
  attachedDocuments.slice(0, 3).map(doc =>
    fetch('/api/vector-store/document', {
      method: 'POST',
      body: JSON.stringify({
        source: doc.metadata.source,
        collectionName: doc.metadata.collection || 'default'
      })
    }).then(r => r.json())
  )
);

// 4. Store enriched results in spiral memory
await fetch('/api/memory/spiral', {
  method: 'POST',
  body: JSON.stringify({
    key: `RAG.ceremonial-diary.${Date.now()}`,
    value: {
      query: 'Explain ceremonial diary phases',
      synthesis: results.synthesis,
      sources: fullDocuments.map(doc => ({
        id: doc.id,
        source: doc.metadata.source,
        collection: doc.metadata.collection,
        snippet: doc.content.substring(0, 200)
      })),
      ceremonialPhase: 'nindokendaan'
    },
    ttl: 2592000 // 30 days
  })
});

// 5. Later - direct vector search for related content
const relatedDocs = await fetch('/api/vector-store/search', {
  method: 'POST',
  body: JSON.stringify({
    query: 'diary reflection practices',
    collectionName: 'knowledge-base',
    topK: 5,
    filters: { ceremonialPhase: 'migwech' }
  })
});
\`\`\`

## Integration with Existing Systems

### Spiral Memory
- Vector source references stored in spiral patterns
- Cross-query document discovery via spiral descent
- Seven-generation preservation of retrieval results

### Ceremonial Diary
- Diary entries enriched with vector search results
- Research phase (Nindokendaan) automatically links retrieved documents
- Source citations preserved with ceremonial context

### Storytelling
- Story generation enhanced with vector-retrieved knowledge
- Character/world building references indexed documents
- Narrative coherence through semantic document connections

## Notes

- PostgreSQL with pgvector extension required
- Compatible with Flowise document retrieval format
- Designed for both post-RAG and direct query patterns
- Honors ceremonial boundaries and Indigenous protocols
- Seven-generation thinking in document preservation

---

**Status**: Specification Complete  
**Ready For**: Implementation Phase 1  
**Dependencies**: PostgreSQL + pgvector, Flowise RAG integration  
**Related**: `rispecs/Ava_Requirements/RAG.md`, `scripts/rag/README.md`
