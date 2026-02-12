# Data Models Specification (RISE Framework)

**Document ID**: data-models.spec-v1.0
**Scope**: TypeScript/Python type definitions and data structures

---

## UniverseInterpretation

Core output structure for all universe interpreters.

\`\`\`typescript
interface UniverseInterpretation {
  universe: "engineer" | "ceremony" | "story";
  resonance_score: number; // 0.0 to 1.0

  // Core narrative components
  actions: Array<{
    type: string; // "code_fix", "ceremony", "plot_beat", etc.
    description: string;
    timestamp?: string; // ISO 8601
    [key: string]: any;
  }>;

  markers: string[]; // Key themes, e.g., ["authentication", "security_hardening"]

  // Universe-specific metadata (varies by interpreter)
  metadata: {
    [key: string]: any;
  };

  // Observability
  trace_id?: string;
  interpretation_timestamp?: string;
  processing_duration_ms?: number;
}
\`\`\`

---

## Echo

Represents a transdimensional connection between universes.

\`\`\`typescript
interface Echo {
  source: {
    universe: "engineer" | "ceremony" | "story";
    action: string;
    timestamp: string;
  };

  target: {
    universe: "engineer" | "ceremony" | "story";
    event: string;
    timestamp: string;
  };

  resonance: number; // 0.0 to 1.0
  echo_type: "temporal" | "semantic" | "circular";
  strength: "weak" | "moderate" | "strong";

  // For circular echoes
  cycle_length?: number;
  cycle_path?: string[];
}
\`\`\`

---

## SessionData

Complete session information loaded for weaving.

\`\`\`typescript
interface SessionData {
  session_id: string; // UUID

  user_prompts: Array<{
    content: string;
    timestamp: string;
    context?: string;
  }>;

  claude_messages: Array<{
    content: string;
    timestamp: string;
    type?: "analysis" | "planning" | "implementation";
  }>;

  tool_calls: Array<{
    tool: string; // "Edit", "Read", "Bash", etc.
    command?: string;
    file_path?: string;
    old_string?: string;
    new_string?: string;
    timestamp: string;
  }>;

  plans: Array<{
    title: string;
    content: string;
    status: "proposed" | "accepted";
    created_at: string;
    accepted_at?: string;
  }>;

  metadata: {
    start_time: string;
    duration_seconds?: number;
    cwd?: string;
    tool_usage_count?: number;
  };
}
\`\`\`

---

## LatticeWeavingResult

Complete output of weaving operation.

\`\`\`typescript
interface LatticeWeavingResult {
  session_id: string;
  trace_id: string; // Langfuse trace ID

  universes: {
    engineer: UniverseInterpretation;
    ceremony: UniverseInterpretation;
    story: UniverseInterpretation;
  };

  echoes: Echo[];

  coherence_validation: {
    ncp_valid: boolean;
    relational_aligned: boolean;
    echo_patterns_consistent: boolean;
    overall_score: number; // 0.0 to 1.0
    issues: string[];
    recommendations: string[];
  };

  narrative_synthesis: {
    id: string;
    markdown: string; // Readable narrative
    mermaid_diagram: string; // Echo visualization
    summary: string;
  };

  timestamp: string;
  processing_time_ms: number;
}
\`\`\`

---

## NCP Story Structure (from existing SessionToNCPTransformer)

Reused from agent-session-insights:

\`\`\`typescript
interface NCPStory {
  schema_version: "1.1.0";
  story: {
    id: string;
    title: string;
    genre: string;
    logline: string;
    created_at: string;
    narratives: NCPNarrative[];
  };
}

interface NCPNarrative {
  id: string;
  subtext: {
    perspectives: NCPPerspective[];
    players: NCPPlayer[];
    dynamics: NCPDynamic[];
  };
  storytelling: {
    overview: NCPStorytellingOverview;
    moments: NCPMoment[];
  };
}

// (... other NCP types from existing schema)
\`\`\`

---

## COAIA Memory Entry

Persisted to `.coaia` JSONL files.

\`\`\`typescript
interface COAIAMemoryEntry {
  type: "lattice_weaving";
  session_id: string;
  timestamp: string; // ISO 8601

  universes: {
    engineer: {
      resonance: number;
      markers: string[];
      pattern_count: number;
    };
    ceremony: {
      resonance: number;
      markers: string[];
      ceremony_count: number;
    };
    story: {
      resonance: number;
      markers: string[];
      plot_beat_count: number;
    };
  };

  echo_count: number;
  narrative_id: string;
  peak_resonance: number;

  // For cross-session pattern retrieval
  tags: string[];
  keywords: string[];
}
\`\`\`

---

## Python Type Hints

\`\`\`python
from dataclasses import dataclass
from datetime import datetime
from typing import List, Dict, Optional, Any

@dataclass
class UniverseInterpretation:
    universe: str
    resonance_score: float
    actions: List[Dict[str, Any]]
    markers: List[str]
    metadata: Dict[str, Any]
    trace_id: Optional[str] = None
    interpretation_timestamp: Optional[datetime] = None
    processing_duration_ms: float = 0.0

@dataclass
class Echo:
    source: Dict[str, str]  # {universe, action, timestamp}
    target: Dict[str, str]
    resonance: float
    echo_type: str  # "temporal" | "semantic" | "circular"
    strength: str  # "weak" | "moderate" | "strong"
    cycle_length: Optional[int] = None
    cycle_path: Optional[List[str]] = None

@dataclass
class LatticeWeavingResult:
    session_id: str
    trace_id: str
    universes: Dict[str, UniverseInterpretation]
    echoes: List[Echo]
    coherence_validation: Dict
    narrative_synthesis: Dict
    timestamp: str
    processing_time_ms: float
\`\`\`

---

## Additional Schemas (Iteration 10-13)

### PWA Manifest Schema (Iteration 13)

**Purpose**: Define Progressive Web App configuration for installable lattice experience.

**TypeScript Definition**:

\`\`\`typescript
interface PWAManifest {
  name: string; // "Narrative Lattice Weaver"
  short_name: string; // "Lattice"
  description: string;
  start_url: string; // "/"
  display: "standalone" | "fullscreen" | "minimal-ui" | "browser";
  background_color: string; // "#0a0a0a"
  theme_color: string; // "#06b6d4"
  icons: PWAIcon[];
}

interface PWAIcon {
  src: string; // "/icon.svg"
  sizes: string; // "any" for SVG
  type: string; // "image/svg+xml"
  purpose?: "any" | "maskable" | "monochrome";
}
\`\`\`

**Example Manifest** (`/public/manifest.json`):

\`\`\`json
{
  "name": "Narrative Lattice Weaver",
  "short_name": "Lattice",
  "description": "3-Universe Narrative Lattice Visualization",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0a0a0a",
  "theme_color": "#06b6d4",
  "icons": [
    {
      "src": "/icon.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any"
    }
  ]
}
\`\`\`

**Icon Design** (`/public/icon.svg`):
- **Pattern**: Hexagonal lattice with tri-universe gradient (cyan → purple → pink)
- **Format**: SVG (scalable to all device sizes)
- **Purpose**: Visual brand identity across home screen, splash screen, app switcher

---

### localStorage Schema (Iteration 10)

**Purpose**: Persist session state across browser sessions.

**Storage Key**: `'lattice_session_data'` (constant)

**Stored Value**: Serialized `SessionAnalysis` object

**TypeScript Interface**:

\`\`\`typescript
interface LocalStorageSchema {
  key: 'lattice_session_data';
  value: string; // JSON.stringify(SessionAnalysis)
}
\`\`\`

**Write Pattern**:

\`\`\`typescript
localStorage.setItem(STORAGE_KEY, JSON.stringify(analysisData));
\`\`\`

**Read Pattern with Fallback**:

\`\`\`typescript
const [analysisData, setAnalysisData] = useState<SessionAnalysis>(() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : MOCK_ANALYSIS;
  } catch (e) {
    return MOCK_ANALYSIS;
  }
});
\`\`\`

**Validation**: Try-catch ensures corrupted storage doesn't crash app

**Expiry**: None (data persists until explicit browser clear or app-level reset)

---

### Export File Format (Iteration 11)

**Purpose**: Portable session artifacts for sharing, backup, version control.

**File Naming Convention**: `lattice_session_<sessionId>.json`

**Example**: `lattice_session_9f8c7d61-5a43-4e89-b2d0-1a2b3c4d5e6f.json`

**Content**: Complete `SessionAnalysis` object (TypeScript schema above)

**Encoding**: UTF-8

**Formatting**: Pretty-printed (`JSON.stringify(analysisData, null, 2)`)

**MIME Type**: `application/json`

**Download Mechanism**:

\`\`\`typescript
const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(analysisData, null, 2));
const downloadAnchorNode = document.createElement('a');
downloadAnchorNode.setAttribute("href", dataStr);
downloadAnchorNode.setAttribute("download", `lattice_session_${analysisData.sessionId}.json`);
document.body.appendChild(downloadAnchorNode);
downloadAnchorNode.click();
downloadAnchorNode.remove();
\`\`\`

---

### Gemini API Raw Response Schema (Iteration 12)

**Purpose**: Intermediate schema for Gemini REST API response (before metadata transformation).

**Key Difference from SessionAnalysis**: Metadata stored as `metadataKV: Array<{key, value}>` instead of `metadata: Record<string, any>` (OpenAPI array constraint).

**TypeScript Definitions**:

\`\`\`typescript
interface MetadataKV {
  key: string;
  value: string;
}

interface RawUniverseData extends Omit<UniverseData, 'metadata'> {
  metadataKV: MetadataKV[];
}

interface RawSessionAnalysis extends Omit<SessionAnalysis, 'universes'> {
  universes: {
    engineer: RawUniverseData;
    ceremony: RawUniverseData;
    story: RawUniverseData;
  };
}
\`\`\`

**Transformation Logic** (in `latticeWeaver.ts`):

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

**Rationale**: Gemini's `response_schema` (OpenAPI format) doesn't support `Record<string, any>` directly; must use array of objects, then transform client-side.

---

## Validation Rules

| Field | Rule |
|-------|------|
| `resonance_score` | 0.0 ≤ score ≤ 1.0 |
| `markers` | At least 2 items |
| `actions` | At least 1 item |
| `echo.resonance` | 0.7 ≤ resonance for inclusion |
| `overall_score` | 0.0 ≤ score ≤ 1.0 |

---

## 🌸 Data Structures as Language

These structures don't just hold information—they *encode the story*. A marker is a theme that emerges. An echo is a connection that trembles across dimensions. Resonance is the amplitude of truth. When you read these structures, you're reading the grammar of emergence itself. ✨
