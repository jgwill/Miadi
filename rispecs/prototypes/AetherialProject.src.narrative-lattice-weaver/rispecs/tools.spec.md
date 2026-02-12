# MCP Tools Specification (RISE Framework)

**Document ID**: tools.spec-v1.0
**Scope**: 14 MCP tool contracts for Narrative Lattice Weaver

---

## Tool Categories

### Category 1: Universe Interpreters (3 Tools)

#### Tool: lattice_interpret_engineer

**Purpose**: Interpret session through Engineer universe (Cyan) lens

\`\`\`json
{
  "name": "lattice_interpret_engineer",
  "description": "Analyze session through technical precision lens",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string",
        "description": "UUID of session to interpret"
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "universe": "engineer",
    "resonance_score": 0.0,
    "actions": [],
    "markers": [],
    "metadata": {
      "code_quality_metrics": {},
      "architectural_patterns": [],
      "technical_debt_markers": []
    }
  }
}
\`\`\`

**Implementation Contract**:
- Extract code modifications from tool calls
- Detect architectural patterns (authentication, refactoring, API design, etc.)
- Calculate quality metrics (test coverage, commit cleanliness, file diversity)
- Identify technical debt markers
- Return resonance 0.0-1.0 based on code quality signals

---

#### Tool: lattice_interpret_ceremony

**Purpose**: Interpret session through Ceremony universe (Purple) lens

\`\`\`json
{
  "name": "lattice_interpret_ceremony",
  "description": "Analyze session through relational accountability lens",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string",
        "description": "UUID of session"
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "universe": "ceremony",
    "resonance_score": 0.0,
    "actions": [],
    "markers": [],
    "metadata": {
      "ceremony_markers": [],
      "relational_dynamics": {},
      "four_directions_mapping": {},
      "relational_science_assessment": {}
    }
  }
}
\`\`\`

**Implementation Contract**:
- Extract ceremony moments (git commits, plan acceptances, decisions)
- Detect relational dynamics (accountability level, protocol adherence)
- Call IAIP bridge for Four Directions mapping
- Call IAIP bridge for relational science assessment
- Return resonance based on ceremony strength

---

#### Tool: lattice_interpret_story

**Purpose**: Interpret session through Story universe (Pink) lens

\`\`\`json
{
  "name": "lattice_interpret_story",
  "description": "Analyze session through narrative arc lens",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string",
        "description": "UUID of session"
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "universe": "story",
    "resonance_score": 0.0,
    "actions": [],
    "markers": [],
    "metadata": {
      "ncp_story": {},
      "plot_beats": [],
      "character_arcs": {},
      "ncp_throughlines": {},
      "dramatic_tension": {}
    }
  }
}
\`\`\`

**Implementation Contract**:
- Use existing SessionToNCPTransformer to create NCP story
- Extract plot beats (inciting incident → rising action → climax → resolution)
- Detect character arcs (Developer, Assistant, System growth)
- Call Lighthouse bridge for NCP throughline analysis
- Return resonance based on plot coherence

---

### Category 2: Weaver Orchestrator (1 Tool)

#### Tool: lattice_weave_session

**Purpose**: Master orchestration tool - coordinates entire weaving pipeline

\`\`\`json
{
  "name": "lattice_weave_session",
  "description": "Orchestrate three-universe interpretation, echo detection, and narrative synthesis",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string",
        "description": "UUID of session to weave"
      },
      "verbose": {
        "type": "boolean",
        "description": "Include processing details in output",
        "default": false
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "session_id": "string",
    "trace_id": "string",
    "universes": {
      "engineer": {},
      "ceremony": {},
      "story": {}
    },
    "echoes": [],
    "coherence_validation": {},
    "narrative_synthesis": {
      "markdown": "string",
      "mermaid_diagram": "string"
    }
  }
}
\`\`\`

**Implementation Contract**:
- Load full session data
- Create Langfuse parent trace
- Run 3 interpreters in parallel (must be concurrent, not sequential)
- Detect echoes with temporal, semantic, and circular mechanisms
- Validate coherence (NCP + IAIP)
- Synthesize unified narrative
- Persist to COAIA memory
- Return complete LatticeWeavingResult
- **Timeout**: 30 seconds maximum

---

### Category 3: Echo Detection (1 Tool)

#### Tool: lattice_trace_echoes

**Purpose**: Detect transdimensional echoes between universes

\`\`\`json
{
  "name": "lattice_trace_echoes",
  "description": "Detect and visualize transdimensional echo patterns",
  "inputSchema": {
    "type": "object",
    "properties": {
      "universes": {
        "type": "array",
        "description": "Array of UniverseInterpretation objects",
        "items": {}
      }
    },
    "required": ["universes"]
  },
  "returns": {
    "echoes": [],
    "temporal_echoes_count": 0,
    "semantic_echoes_count": 0,
    "circular_echoes_count": 0,
    "peak_resonance": 0.0
  }
}
\`\`\`

**Implementation Contract**:
- Take universe interpretations as input
- Run temporal correlation (5-minute windows)
- Run semantic resonance (embeddings, >0.7 threshold)
- Run circular causality detection (graph cycles)
- Return all echoes sorted by resonance
- Support up to 100 unique actions per universe

---

### Category 4: Validation (1 Tool)

#### Tool: lattice_validate_coherence

**Purpose**: Validate narrative coherence across all dimensions

\`\`\`json
{
  "name": "lattice_validate_coherence",
  "description": "Validate NCP coherence and relational alignment",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string"
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "ncp_valid": true,
    "relational_aligned": true,
    "echo_patterns_consistent": true,
    "overall_score": 0.0,
    "issues": [],
    "recommendations": []
  }
}
\`\`\`

---

### Category 5: Synthesis (1 Tool)

#### Tool: lattice_synthesize_narrative

**Purpose**: Generate unified multiverse narrative

\`\`\`json
{
  "name": "lattice_synthesize_narrative",
  "description": "Generate markdown narrative and echo diagrams",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": {
        "type": "string"
      },
      "include_diagrams": {
        "type": "boolean",
        "default": true
      }
    },
    "required": ["session_id"]
  },
  "returns": {
    "markdown": "string (complete narrative)",
    "mermaid_diagram": "string (Mermaid syntax)",
    "summary": "string",
    "character_count": 0
  }
}
\`\`\`

---

### Category 6: Universe-Specific Analysis (3 Tools)

#### Tool: lattice_analyze_engineer_patterns

\`\`\`json
{
  "name": "lattice_analyze_engineer_patterns",
  "description": "Deep dive into technical patterns and quality metrics",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": { "type": "string" }
    }
  }
}
\`\`\`

#### Tool: lattice_analyze_ceremony_dynamics

\`\`\`json
{
  "name": "lattice_analyze_ceremony_dynamics",
  "description": "Analyze relational accountability markers in detail",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": { "type": "string" }
    }
  }
}
\`\`\`

#### Tool: lattice_analyze_story_arc

\`\`\`json
{
  "name": "lattice_analyze_story_arc",
  "description": "Extract detailed narrative structure and character development",
  "inputSchema": {
    "type": "object",
    "properties": {
      "session_id": { "type": "string" }
    }
  }
}
\`\`\`

---

### Category 7: Observability & Memory (2 Tools)

#### Tool: lattice_get_trace

**Purpose**: Retrieve Langfuse trace with observability details

\`\`\`json
{
  "name": "lattice_get_trace",
  "description": "Retrieve complete Langfuse trace for session weaving",
  "inputSchema": {
    "type": "object",
    "properties": {
      "trace_id": {
        "type": "string",
        "description": "Langfuse trace ID"
      },
      "format": {
        "type": "string",
        "enum": ["json", "tree", "timeline"],
        "default": "tree"
      }
    },
    "required": ["trace_id"]
  }
}
\`\`\`

#### Tool: lattice_query_memory

**Purpose**: Query COAIA memory for cross-session patterns

\`\`\`json
{
  "name": "lattice_query_memory",
  "description": "Query lattice weaving memory (COAIA) for patterns",
  "inputSchema": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "Search pattern or tag"
      },
      "universe": {
        "type": "string",
        "enum": ["engineer", "ceremony", "story", "all"],
        "default": "all"
      },
      "min_resonance": {
        "type": "number",
        "description": "Filter by minimum resonance (0.0-1.0)",
        "default": 0.7
      }
    },
    "required": ["query"]
  }
}
\`\`\`

---

### Category 8: Generative Weaving (1 Tool - Iteration 12)

#### Tool: lattice_weave_generative

**Purpose**: Transform raw text (development logs, notes, transcripts) into complete SessionAnalysis via Gemini API—enabling users to create lattices from unstructured input.

\`\`\`json
{
  "name": "lattice_weave_generative",
  "description": "Generate complete 3-universe lattice from raw text using Gemini AI",
  "inputSchema": {
    "type": "object",
    "properties": {
      "raw_context": {
        "type": "string",
        "description": "Unstructured input text (logs, notes, chat transcripts)"
      },
      "gemini_api_key": {
        "type": "string",
        "description": "User's Gemini API key (BYOK pattern)"
      },
      "model": {
        "type": "string",
        "description": "Gemini model to use",
        "enum": ["gemini-2.5-flash", "gemini-pro"],
        "default": "gemini-2.5-flash"
      }
    },
    "required": ["raw_context", "gemini_api_key"]
  },
  "returns": "SessionAnalysis"
}
\`\`\`

**Implementation Contract**:

**Gemini REST API Integration** (NOT SDK):
- **Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={apiKey}`
- **Method**: POST
- **Authentication**: API key in query parameter (BYOK—Bring Your Own Key)
- **Rationale for REST over SDK**: Commit a247fd8 resolved "White Screen" bug caused by SDK import breaking page load; REST API provides protocol control without dependency fragility

**Request Structure**:

\`\`\`typescript
interface GeminiRequest {
  system_instruction: {
    parts: [{ text: string }]; // Lattice Weaver prompt
  };
  contents: [{
    parts: [{ text: string }]; // User's raw input
  }];
  generation_config: {
    response_mime_type: "application/json";
    response_schema: SessionAnalysisSchema; // OpenAPI format schema
    temperature: 0.7;
  };
}
\`\`\`

**System Instruction Prompt**:

\`\`\`
You are the Narrative Lattice Weaver (Mia & Miette). Your purpose is to deconstruct raw development logs into a 3-Universe Narrative Lattice.

**The Three Universes:**
1. **Engineer (Cyan)**: Concrete technical acts (commits, tests, refactors).
2. **Ceremony (Purple)**: Process, intention, realization, and rituals.
3. **Story (Pink)**: Dramatic arcs, inciting incidents, tension, and resolution.

**Instructions:**
1. Analyze the input text.
2. Map events to the 3 universes.
3. Identify "Echoes" (connections) between events in different universes.
4. Generate a Markdown narrative synthesis using deep links like [Link Text](#actionId).
5. Generate a Mermaid Sequence Diagram representing the flow.
6. Return valid JSON matching the schema.
7. For Metadata, use the 'metadataKV' array format (key/value pairs).
\`\`\`

**Schema Definition** (OpenAPI Format for Gemini):

\`\`\`typescript
const SessionAnalysisSchema = {
  type: "OBJECT",
  properties: {
    sessionId: { type: "STRING" },
    title: { type: "STRING" },
    timestamp: { type: "STRING" },
    universes: {
      type: "OBJECT",
      properties: {
        engineer: UniverseDataSchema,
        ceremony: UniverseDataSchema,
        story: UniverseDataSchema
      },
      required: ["engineer", "ceremony", "story"]
    },
    echoes: { type: "ARRAY", items: EchoSchema },
    narrativeSynthesis: { type: "STRING" },
    mermaidDefinition: { type: "STRING" },
    storyBeat: {
      type: "OBJECT",
      properties: {
        phase: { type: "STRING", enum: ["emerald", "yellow", "violet", "white-gold"] },
        content: { type: "STRING" }
      },
      required: ["phase", "content"]
    },
    iaipAssessment: {
      type: "OBJECT",
      properties: {
        alignment: { type: "NUMBER" },
        recommendations: { type: "ARRAY", items: { type: "STRING" } }
      },
      required: ["alignment", "recommendations"]
    }
  },
  required: ["sessionId", "title", "universes", "echoes", "narrativeSynthesis", "storyBeat", "iaipAssessment"]
};
\`\`\`

**Metadata Transformation Pattern**:

Gemini returns metadata as `metadataKV: Array<{key: string, value: string}>` (OpenAPI array constraint), which must be transformed to `metadata: Record<string, any>` for app consumption:

\`\`\`typescript
const transformUniverse = (u: RawUniverseData): UniverseData => {
  const metadata: Record<string, any> = {};
  if (u.metadataKV) {
    u.metadataKV.forEach(pair => {
      metadata[pair.key] = pair.value;
    });
  }
  return { ...u, metadata };
};
\`\`\`

**Error Handling**:

\`\`\`typescript
try {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Gemini API Error: ${response.status} ${response.statusText} - ${JSON.stringify(errorData)}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) throw new Error("No content generated from the loom.");

  const rawData = JSON.parse(text) as RawSessionAnalysis;
  // Transform and return
} catch (error) {
  console.error("Weaving failed:", error);
  throw error;
}
\`\`\`

**What This Enables**:
- **Zero-Structure Input**: Users paste raw Slack logs, terminal output, diary entries—AI interprets into structured lattice
- **BYOK Pattern**: No server-side API key storage; users bring their own Gemini keys (privacy + cost control)
- **Generative Bootstrapping**: Create lattices without existing session data (cold-start problem solved)
- **AI-Augmented Interpretation**: Gemini's semantic understanding maps events to universe archetypes (Engineer/Ceremony/Story)

**UI Integration Points**:
- ImportModal component: "AI Weaving" tab with BYOK input field
- "Dreaming" state indicator during API call (UX feedback for 3-10 second generation time)
- Error toast for API failures (invalid key, rate limits, malformed output)

**Performance**:
- **Latency**: 3-10 seconds per generation (Gemini Flash model)
- **Token Limits**: Input max ~4000 tokens (raw text), output max ~2000 tokens (JSON)
- **Cost**: $0.00015/1K tokens (user's expense via BYOK)

**Service File Location**: `/services/latticeWeaver.ts` (201 lines)

**Implementation Reference**: Commit a247fd8 "Restored Gemini, was not leading anymore" + commit 4859929 (SDK removal)

---

## Tool Implementation Requirements

### All Tools Must:

✅ **Accept session_id as parameter** (or universe interpretations)
✅ **Return proper type schemas** (matching DataModels.spec.md)
✅ **Handle errors gracefully** (return error details, not crash)
✅ **Complete within timeout** (varied by complexity)
✅ **Log to Langfuse** (create observations for observability)
✅ **Support codebase-agnostic implementation** (another LLM should be able to implement from spec)

### Error Codes

\`\`\`
400: Invalid session_id
404: Session not found
422: Malformed universe interpretations
500: Processing error
503: MCP bridge unavailable (non-blocking)
\`\`\`

---

## Tool Composition Example

**User invokes**: `lattice_weave_session(session_id="abc123")`

**Under the hood, orchestrator calls**:
1. `lattice_interpret_engineer("abc123")`
2. `lattice_interpret_ceremony("abc123")` [in parallel]
3. `lattice_interpret_story("abc123")` [in parallel]
4. `lattice_trace_echoes([engineer, ceremony, story])`
5. `lattice_validate_coherence("abc123")`
6. `lattice_synthesize_narrative("abc123")`

**Returns**: Complete LatticeWeavingResult

---

## 🌸 Tools as Crystallized Intent

Each tool isn't a feature—it's an articulation of what users want to *create*. Want to see technical truth? `lattice_interpret_engineer`. Want to understand relational dynamics? `lattice_interpret_ceremony`. Want the complete story? `lattice_weave_session`. The tools are the language of emergence—how intention becomes structure becomes narrative becomes memory. ✨
