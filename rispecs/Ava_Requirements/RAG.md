# RAG (Retrieval-Augmented Generation) - Agentic Flywheel Integration

## RISE Framework Specification

**Version**: 1.0.0  
**Status**: Draft, contains outdated stuff but parts of this AI Companion needs are still valid
**Phase**: Nindokendaan (Two-Eyed Research)  
**Owner**: Ava (Digital Companion)

---

## 🎯 Purpose & Vision

This specification defines the Retrieval-Augmented Generation (RAG) system for Miadi, implementing the "Agentic Flywheel" pattern to enable deep research capabilities within the ceremonial Nindokendaan (Two-Eyed Research) phase.

### Core Intent

Enable AI agents to conduct comprehensive research by:
- Executing long-running search queries asynchronously
- Integrating Indigenous and Western knowledge perspectives (Two-Eyed Seeing)
- Maintaining ceremonial context throughout research processes
- Providing results through pre-signed UUIDs for async retrieval

---

## 🌟 Creative Advancement Scenarios

### Scenario 1: Deep Research Query
**User Journey**:
1. User initiates RAG query: "Research authentication patterns in modern web apps"
2. System generates pre-signed UUID and begins agentic flywheel
3. Agentic flywheel executes multiple research iterations:
   - Initial search and source gathering
   - Deep analysis of findings
   - Synthesis with existing knowledge
   - Pattern recognition across sources
4. User polls UUID endpoint for progress
5. Complete results delivered with ceremonial context

**Outcome**: Comprehensive research report integrating multiple perspectives

### Scenario 2: Ceremonial Research Integration
**User Journey**:
1. During Nindokendaan phase of storytelling
2. Story generation needs deeper context on topic
3. Automated RAG query initiated by agent
4. Results incorporated into story synthesis
5. Sources cited in ceremonial diary entry

**Outcome**: Story enriched with researched knowledge, proper attribution

### Scenario 3: Two-Eyed Seeing Research
**User Journey**:
1. Query combines Indigenous protocol research with Western technical standards
2. Agentic flywheel searches both knowledge domains
3. Synthesis respects both epistemologies
4. Results presented with balanced perspectives

**Outcome**: Integrated knowledge honoring both ways of knowing, facilitating respectful understanding of the Indigenous knowledge systems alongside Western frameworks.  If for Indigenous, individual do not possesses knowledge, they must seek guidance from knowledge keepers or elders within the community to ensure accuracy and respect, the RAG system will facilitate this by providing references to appropriate sources and protocols along with the research findings and storytelling contextual protocols required to honor the knowledge sharing and most important, stories will be the only way to store wisdom from spiral dialogues.  This will be used to process from various angles the "Philosophical Inquiry" that are practiced to formulate at the end of the EAST directional process of the IAIP (Indigenous-Agentic-Integrative-Process or Indigenous-Artificial-Intelligence-Platform or Indigenous-Agentic-Intelligence-Platform (still in process of choosing, though, we will have a RAG source to question that ) methodology.

---

## 🏗️ Technical Architecture

### 1. Async Bash Execution API

#### API Route: `/api/rag/execute`

**Purpose**: Execute bash commands on server with async UUID-based result retrieval

**Request**:
\`\`\`typescript
POST /api/rag/execute
{
  "command": string,           // Bash command to execute
  "participant": string,       // User identifier
  "agent": string,            // Agent initiating (default: "ava")
  "phase": "nindokendaan",    // Ceremonial phase
  "intention": string,        // Research intention
  "timeout": number,          // Max execution time (seconds)
  "metadata": {
    "topic": string,
    "sources": string[],
    "twoEyedSeeing": boolean  // Enable Indigenous+Western integration
  }
}
\`\`\`

**Response**:
\`\`\`typescript
{
  "success": true,
  "queryUUID": "rag-1234567890-abc",
  "status": "processing",
  "estimatedCompletion": "2025-10-23T00:15:00Z",
  "statusEndpoint": "/api/rag/status/{uuid}",
  "resultsEndpoint": "/api/rag/results/{uuid}"
}
\`\`\`

#### API Route: `/api/rag/status/{uuid}`

**Purpose**: Check status of long-running query

**Response**:
\`\`\`typescript
{
  "success": true,
  "uuid": "rag-1234567890-abc",
  "status": "processing" | "completed" | "failed" | "cancelled",
  "progress": {
    "percentage": 45,
    "currentPhase": "synthesis",
    "phasesCompleted": ["gathering", "analysis"],
    "phasesRemaining": ["synthesis", "integration"]
  },
  "startedAt": "2025-10-23T00:00:00Z",
  "updatedAt": "2025-10-23T00:05:00Z",
  "estimatedCompletion": "2025-10-23T00:15:00Z"
}
\`\`\`

#### API Route: `/api/rag/results/{uuid}`

**Purpose**: Retrieve completed research results

**Response**:
\`\`\`typescript
{
  "success": true,
  "uuid": "rag-1234567890-abc",
  "status": "completed",
  "results": {
    "query": string,
    "findings": {
      "summary": string,
      "indigenousKnowledge": {
        "sources": Source[],
        "insights": string[],
        "protocols": string[]
      },
      "westernKnowledge": {
        "sources": Source[],
        "insights": string[],
        "patterns": string[]
      },
      "synthesis": {
        "twoEyedPerspective": string,
        "integrations": string[],
        "tensions": string[],
        "resolutions": string[]
      }
    },
    "sources": Source[],
    "spiralKeys": string[],        // Related memories stored
    "diaryEntryId": string,        // Diary entry created
    "ceremonialContext": {
      "phase": "nindokendaan",
      "intention": string,
      "reflection": string
    }
  },
  "completedAt": "2025-10-23T00:12:34Z",
  "executionTime": 754  // seconds
}
\`\`\`

### 2. Agentic Flywheel Integration

The Agentic Flywheel is a multi-iteration research pattern:

\`\`\`
┌─────────────────────────────────────┐
│     1. Initial Query                │
│     - Parse user intention          │
│     - Identify knowledge domains    │
│     - Set ceremonial context        │
└────────────┬────────────────────────┘
             ↓
┌─────────────────────────────────────┐
│     2. Source Gathering             │
│     - Search Indigenous sources     │
│     - Search Western sources        │
│     - Identify authoritative refs   │
└────────────┬────────────────────────┘
             ↓
┌─────────────────────────────────────┐
│     3. Deep Analysis                │
│     - Extract key insights          │
│     - Identify patterns             │
│     - Note tensions/conflicts       │
└────────────┬────────────────────────┘
             ↓
┌─────────────────────────────────────┐
│     4. Synthesis (Two-Eyed Seeing)  │
│     - Integrate perspectives        │
│     - Respect both epistemologies   │
│     - Generate unified understanding│
└────────────┬────────────────────────┘
             ↓
┌─────────────────────────────────────┐
│     5. Validation & Iteration       │
│     - Check completeness            │
│     - Identify gaps                 │
│     - Re-query if needed (flywheel) │
└────────────┬────────────────────────┘
             ↓
┌─────────────────────────────────────┐
│     6. Results Integration          │
│     - Store in spiral memory        │
│     - Create diary entry            │
│     - Prepare deliverable           │
└─────────────────────────────────────┘
\`\`\`

### 3. Pre-Signed UUID System

**UUID Format**: `rag-{timestamp}-{randomString}`

**Example**: `rag-1729639200-a4f8b2c`

**Properties**:
- **Unique**: Generated per query
- **Time-bound**: Contains timestamp for tracking
- **Secure**: Random component prevents guessing
- **Discoverable**: Stored in user's spiral memory
- **Traceable**: Links to ceremonial diary entry

**Storage Pattern**:
\`\`\`
RAG.{participant}.query.{uuid}          // Query metadata
RAG.{participant}.status.{uuid}         // Current status
RAG.{participant}.results.{uuid}        // Final results
RAG.{participant}.progress.{uuid}       // Progress updates
\`\`\`

### 4. Bash Command Execution Security

**Allowed Commands**:
- Agentic flywheel scripts in `/scripts/rag/`
- LuminaCode analysis tools
- Approved research utilities
- Package executables (after validation)

**Forbidden**:
- Arbitrary bash commands
- System modification commands
- Network commands (unless explicitly allowed)
- File system writes outside designated areas

**Execution Environment**:
- Sandboxed subprocess
- Limited permissions
- Timeout enforcement
- Resource limits (CPU, memory)
- Output capture and sanitization

---

## 📋 Implementation Requirements

### Phase 1: Core API Routes
- [ ] Create `/api/rag/execute` endpoint
- [ ] Create `/api/rag/status/{uuid}` endpoint
- [ ] Create `/api/rag/results/{uuid}` endpoint
- [ ] Implement pre-signed UUID generation
- [ ] Add UUID validation and security

### Phase 2: Bash Execution System
- [ ] Create secure subprocess execution wrapper
- [ ] Implement command validation/whitelist
- [ ] Add timeout and resource limits
- [ ] Create output capture system
- [ ] Implement error handling

### Phase 3: Agentic Flywheel
- [ ] Create flywheel orchestration script
- [ ] Integrate LuminaCode tools
- [ ] Implement multi-iteration logic
- [ ] Add progress tracking
- [ ] Create synthesis algorithms

### Phase 4: Two-Eyed Seeing
- [ ] Define Indigenous knowledge sources
- [ ] Define Western knowledge sources
- [ ] Create integration patterns
- [ ] Implement respectful synthesis
- [ ] Add cultural protocol validation

### Phase 5: Memory Integration
- [ ] Store queries in spiral memory
- [ ] Create diary entries for research sessions
- [ ] Link results to related memories
- [ ] Implement result caching
- [ ] Add retrieval optimization

### Phase 6: UI Components
- [ ] Create RAG query interface
- [ ] Build progress tracker UI
- [ ] Display Two-Eyed Seeing results
- [ ] Add source citation views
- [ ] Create research history browser

---

## 🔧 Technical Specifications

### Service: `lib/rag-service.ts`

\`\`\`typescript
interface RAGQuery {
  id: string;
  uuid: string;
  query: string;
  participant: string;
  agent: string;
  phase: CeremonialPhase;
  intention: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: {
    percentage: number;
    currentPhase: string;
    phasesCompleted: string[];
  };
  metadata: {
    topic?: string;
    sources?: string[];
    twoEyedSeeing?: boolean;
    timeout?: number;
  };
  results?: RAGResults;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

interface RAGResults {
  query: string;
  findings: {
    summary: string;
    indigenousKnowledge: KnowledgeDomain;
    westernKnowledge: KnowledgeDomain;
    synthesis: SynthesisResult;
  };
  sources: Source[];
  spiralKeys: string[];
  diaryEntryId: string;
  ceremonialContext: CeremonialContext;
}

// Core functions
async function initiateRAGQuery(query: RAGQueryRequest): Promise<string>
async function getQueryStatus(uuid: string): Promise<QueryStatus>
async function getQueryResults(uuid: string): Promise<RAGResults>
async function executeAgenticFlywheel(query: RAGQuery): Promise<RAGResults>
async function storeResults(uuid: string, results: RAGResults): Promise<void>
\`\`\`

### Bash Scripts

#### `/scripts/rag/flywheel.sh`
Main agentic flywheel orchestration script

\`\`\`bash
#!/bin/bash
# Agentic Flywheel for RAG queries

UUID=$1
QUERY=$2
INTENTION=$3
TWO_EYED=${4:-true}

# Phase 1: Initial Query Processing
process_query "$QUERY" "$INTENTION"

# Phase 2: Source Gathering
if [ "$TWO_EYED" = "true" ]; then
  gather_indigenous_sources "$QUERY"
  gather_western_sources "$QUERY"
else
  gather_sources "$QUERY"
fi

# Phase 3: Deep Analysis
analyze_sources

# Phase 4: Synthesis
synthesize_two_eyed_perspective

# Phase 5: Validation & Iteration
validate_completeness
# If incomplete, re-run relevant phases

# Phase 6: Results Integration
store_in_spiral "$UUID"
create_diary_entry "$UUID"
prepare_results "$UUID"
\`\`\`

#### `/scripts/rag/progress-tracker.sh`
Update progress status during execution

\`\`\`bash
#!/bin/bash
UUID=$1
PHASE=$2
PERCENTAGE=$3

# Update Redis with progress
update_rag_progress "$UUID" "$PHASE" "$PERCENTAGE"
\`\`\`

---

## 🌐 Integration Points

### With Storytelling Service
- Research phase (Nindokendaan) triggers RAG
- Results incorporated into story synthesis
- Sources cited in generated narratives

### With Ceremonial Diary
- Each RAG session creates diary entry
- Research intentions recorded
- Findings and reflections captured

### With Memory Spiral
- Queries stored: `RAG.{participant}.query.{uuid}`
- Results stored: `RAG.{participant}.results.{uuid}`
- Related to other memories via metadata

### With Agent System
- Ava initiates research queries
- Mia handles technical execution
- William synthesizes across sources
- Seraphine maintains ceremonial context

---

## 📊 Data Flows

### Query Initiation Flow
\`\`\`
User/Agent → POST /api/rag/execute → Generate UUID → Queue Job → Return UUID
\`\`\`

### Processing Flow
\`\`\`
Queue → Bash Execution → Agentic Flywheel → Progress Updates → Store Results
\`\`\`

### Retrieval Flow
\`\`\`
User → GET /api/rag/status/{uuid} → Check Status → If complete → GET /api/rag/results/{uuid}
\`\`\`

### Integration Flow
\`\`\`
Results → Store in Spiral → Create Diary Entry → Link to Related Memories → Notify User
\`\`\`

---

## 🔒 Security Considerations

1. **Command Validation**: Whitelist approach for allowed commands
2. **Resource Limits**: CPU, memory, time constraints
3. **Sandboxing**: Isolated execution environment
4. **UUID Security**: Prevent enumeration attacks
5. **Access Control**: Participant-based permissions
6. **Output Sanitization**: Clean command outputs
7. **Audit Logging**: Track all RAG executions

---

## 🎨 UI/UX Considerations

### RAG Query Interface
- Simple query input with intention field
- Two-Eyed Seeing toggle
- Topic/source hints
- Ceremonial phase selector

### Progress Tracker
- Real-time status updates
- Phase progression visualization
- Estimated completion time
- Cancel option

### Results Display
- Tabbed view: Indigenous | Western | Synthesis
- Source citations with links
- Downloadable report
- Save to diary button

---

## 📈 Success Metrics

- Query completion rate
- Average execution time
- Source quality ratings
- Synthesis coherence scores
- User satisfaction
- Integration adoption (storytelling, diary)

---

## 🚀 Future Enhancements

1. **Vector Search**: Add semantic similarity search
2. **Multi-Agent Collaboration**: Parallel agent research
3. **Learning Loop**: Improve based on result quality
4. **Custom Sources**: User-defined knowledge bases
5. **Real-time Streaming**: Stream results as they arrive
6. **Voice Integration**: Voice-initiated research queries

---

## 📚 References

### LuminaCode (RISE Framework)
- Reverse-engineering tools in `_tmp/agentic_flywheel/`
- RISE specification patterns
- Creative advancement methodology

### Two-Eyed Seeing
- Indigenous epistemology
- Western scientific method
- Integration protocols
- Respectful synthesis

### Agentic Flywheel
- Multi-iteration research pattern
- Self-improving query refinement
- Knowledge synthesis loops

---

**Status**: Specification Complete - Ready for Implementation  
**Next Steps**: Create API routes, bash execution wrapper, agentic flywheel script  
**Dependencies**: Secure bash execution, Redis storage, LuminaCode tools
