# Observability & Memory Specification (RISE Framework)

**Document ID**: observability.spec-v1.0
**Scope**: Langfuse tracing wrapper and COAIA memory persistence (Phase 6)

---

## Creative Intent

**What Users Create**: Complete transparency into how sessions transform into multidimensional narratives, with persistent memory for cross-session pattern recognition.

---

## Langfuse Wrapper

### Purpose
Wraps Coaiapy MCP Langfuse tools to provide tracing infrastructure for all lattice weaving operations.

### Implementation

\`\`\`python
from uuid import uuid4
import json
from typing import Dict, Any, Optional

class LangfuseWrapper:
    """
    Wrapper for Langfuse observability via Coaiapy MCP bridge.

    Provides tracing for:
    - Session weaving (parent trace)
    - Universe interpretations (observations)
    - Echo detection (observations)
    - MCP bridge calls (nested observations)
    """

    def __init__(self, coaia_mcp_client):
        """
        Args:
            coaia_mcp_client: MCP client with access to coaiapy tools
        """
        self.coaia = coaia_mcp_client

    def create_trace(self, name: str, input_data: Dict[str, Any],
                     session_id: Optional[str] = None,
                     user_id: Optional[str] = None) -> str:
        """
        Create parent Langfuse trace for session weaving.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_trace_create

        Args:
            name: Trace name (e.g., "lattice_weave_abc123")
            input_data: Input context (prefer this over metadata for actual data)
            session_id: Optional session identifier for grouping
            user_id: Optional user identifier

        Returns:
            trace_id: UUID for this trace
        """
        trace_id = str(uuid4())

        self.coaia.call("mcp__coaiapy_aetherial__coaia_fuse_trace_create", {
            "trace_id": trace_id,
            "name": name,
            "input_data": input_data,  # PREFERRED for context
            "session_id": session_id,
            "user_id": user_id,
            "metadata": {
                "framework": "narrative_lattice_weaver",
                "version": "1.0"
            }
        })

        return trace_id

    def add_observation(self,
                       trace_id: str,
                       observation_id: str,
                       name: str,
                       input_data: Optional[Dict] = None,
                       output_data: Optional[Dict] = None,
                       observation_type: str = "SPAN",
                       parent_id: Optional[str] = None,
                       start_time: Optional[str] = None,
                       end_time: Optional[str] = None) -> None:
        """
        Add observation to trace.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_add_observation

        Args:
            trace_id: Parent trace UUID
            observation_id: Unique observation UUID
            name: Observation name (e.g., "interpret_engineer")
            input_data: PREFERRED - Input/context for this observation
            output_data: PREFERRED - Output/result from this observation
            observation_type: "SPAN" (default), "EVENT", or "GENERATION"
            parent_id: Parent observation ID for nesting
            start_time: ISO 8601 timestamp
            end_time: ISO 8601 timestamp

        Note:
            Per Coaiapy docs: Use input_data and output_data for actual content,
            metadata only for tags/labels.
        """
        self.coaia.call("mcp__coaiapy_aetherial__coaia_fuse_add_observation", {
            "trace_id": trace_id,
            "observation_id": observation_id,
            "name": name,
            "input_data": input_data or {},
            "output_data": output_data or {},
            "observation_type": observation_type,
            "parent_id": parent_id,
            "start_time": start_time,
            "end_time": end_time,
            "metadata": {
                "component": "narrative_lattice_weaver"
            }
        })

    def patch_trace_output(self, trace_id: str, output_data: Dict) -> None:
        """
        Update trace output after completion.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_trace_patch_output

        Args:
            trace_id: Trace UUID to update
            output_data: Final output data (can be dict, string, or array)
        """
        self.coaia.call("mcp__coaiapy_aetherial__coaia_fuse_trace_patch_output", {
            "trace_id": trace_id,
            "output_data": output_data
        })

    def get_trace(self, trace_id: str, json_output: bool = False) -> Dict:
        """
        Retrieve complete trace with all observations.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_trace_get

        Args:
            trace_id: Trace UUID
            json_output: If True, return raw JSON; if False, return formatted tree

        Returns:
            Trace data with observations
        """
        result = self.coaia.call("mcp__coaiapy_aetherial__coaia_fuse_trace_get", {
            "trace_id": trace_id,
            "json_output": json_output
        })
        return result

    def view_session_traces(self, session_id: str, json_output: bool = False) -> Dict:
        """
        View all traces for a specific session.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_traces_session_view

        Args:
            session_id: Session identifier
            json_output: If True, return raw JSON; if False, return formatted table

        Returns:
            All traces for session
        """
        result = self.coaia.call("mcp__coaiapy_aetherial__coaia_fuse_traces_session_view", {
            "session_id": session_id,
            "json_output": json_output
        })
        return result
\`\`\`

---

## COAIA Memory Persistence

### Purpose
Persist lattice weaving results to COAIA memory (`.coaia` JSONL files) for cross-session pattern retrieval and Redis caching.

### Implementation

\`\`\`python
import json
import os
from datetime import datetime
from pathlib import Path

class COAIAMemoryPersistence:
    """
    Persist lattice weaving results to COAIA memory.

    Storage:
    - JSONL files for structured data persistence
    - Redis via coaia_tash for fast key-value retrieval
    """

    def __init__(self, coaia_mcp_client, memory_root: Optional[str] = None):
        """
        Args:
            coaia_mcp_client: MCP client with coaia tools
            memory_root: Path to COAIA memory directory (default: $COAIA_MEMORY_ROOT or ./coaia)
        """
        self.coaia = coaia_mcp_client
        self.memory_root = Path(memory_root or os.getenv("COAIA_MEMORY_ROOT", "./coaia"))
        self.memory_root.mkdir(parents=True, exist_ok=True)

    def persist_weaving_result(self,
                               session_id: str,
                               universes: Dict,
                               echoes: List,
                               coherence: Dict,
                               narrative_id: str) -> None:
        """
        Persist complete weaving result to COAIA memory.

        Writes to:
        1. JSONL file: .lattice-weaving.jsonl (append-only log)
        2. Redis: session-specific key for fast retrieval

        Args:
            session_id: Session UUID
            universes: Dict with engineer/ceremony/story interpretations
            echoes: List of detected echoes
            coherence: Coherence validation results
            narrative_id: Generated narrative UUID
        """

        # Create memory entry
        memory_entry = {
            "type": "lattice_weaving",
            "session_id": session_id,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "universes": {
                "engineer": {
                    "resonance": universes["engineer"].resonance_score,
                    "markers": universes["engineer"].markers,
                    "action_count": len(universes["engineer"].actions)
                },
                "ceremony": {
                    "resonance": universes["ceremony"].resonance_score,
                    "markers": universes["ceremony"].markers,
                    "ceremony_count": len([a for a in universes["ceremony"].actions if a.get("type") == "ceremony"])
                },
                "story": {
                    "resonance": universes["story"].resonance_score,
                    "markers": universes["story"].markers,
                    "plot_beat_count": len([a for a in universes["story"].actions if a.get("type") == "plot_beat"])
                }
            },
            "echo_count": len(echoes),
            "peak_resonance": max([e.get("resonance", 0) for e in echoes], default=0.0),
            "coherence_score": coherence.get("overall_score", 0.0),
            "narrative_id": narrative_id,
            "tags": self._extract_tags(universes, echoes),
            "keywords": self._extract_keywords(universes)
        }

        # 1. Append to JSONL file
        jsonl_path = self.memory_root / ".lattice-weaving.jsonl"
        with open(jsonl_path, "a") as f:
            f.write(json.dumps(memory_entry) + "\n")

        # 2. Store in Redis via coaia_tash (for fast retrieval)
        redis_key = f"lattice:session:{session_id}"
        self.coaia.call("mcp__coaiapy_aetherial__coaia_tash", {
            "key": redis_key,
            "value": json.dumps(memory_entry)
        })

    def retrieve_session_memory(self, session_id: str) -> Optional[Dict]:
        """
        Retrieve lattice weaving memory for a session.

        Calls: mcp__coaiapy_aetherial__coaia_fetch

        Args:
            session_id: Session UUID

        Returns:
            Memory entry dict or None if not found
        """
        redis_key = f"lattice:session:{session_id}"
        result = self.coaia.call("mcp__coaiapy_aetherial__coaia_fetch", {
            "key": redis_key
        })

        if result and result.get("value"):
            return json.loads(result["value"])
        return None

    def query_by_tags(self, tags: List[str], min_resonance: float = 0.7) -> List[Dict]:
        """
        Query memory by tags and minimum resonance.

        Reads JSONL file and filters entries.

        Args:
            tags: List of tags to match (OR logic)
            min_resonance: Minimum peak resonance threshold

        Returns:
            List of matching memory entries
        """
        jsonl_path = self.memory_root / ".lattice-weaving.jsonl"
        if not jsonl_path.exists():
            return []

        matches = []
        with open(jsonl_path, "r") as f:
            for line in f:
                entry = json.loads(line.strip())

                # Check tags
                entry_tags = set(entry.get("tags", []))
                if not any(tag in entry_tags for tag in tags):
                    continue

                # Check resonance
                if entry.get("peak_resonance", 0) < min_resonance:
                    continue

                matches.append(entry)

        return matches

    def _extract_tags(self, universes: Dict, echoes: List) -> List[str]:
        """Extract tags from universes for memory indexing."""
        tags = set()

        # Add universe markers as tags
        for univ_name, univ in universes.items():
            tags.update([m.split(":")[0] for m in univ.markers])

        # Add echo types
        for echo in echoes:
            tags.add(f"echo:{echo.get('echo_type', 'unknown')}")

        return list(tags)[:10]  # Limit to 10 tags

    def _extract_keywords(self, universes: Dict) -> List[str]:
        """Extract keywords from universe markers for search."""
        keywords = set()
        for univ_name, univ in universes.items():
            for marker in univ.markers:
                # Split composite markers (e.g., "code_changes:5" → "code_changes")
                if ":" in marker:
                    keywords.add(marker.split(":")[0])
                else:
                    keywords.add(marker)
        return list(keywords)[:20]  # Limit to 20 keywords
\`\`\`

---

## Trace Visualization

### Purpose
Render Langfuse traces as narrative timelines for human understanding.

\`\`\`python
class TraceVisualizer:
    """Convert Langfuse traces into narrative timeline visualizations"""

    def __init__(self, langfuse_wrapper: LangfuseWrapper):
        self.langfuse = langfuse_wrapper

    def render_as_timeline(self, trace_id: str) -> str:
        """
        Render trace as narrative timeline (markdown).

        Args:
            trace_id: Langfuse trace UUID

        Returns:
            Markdown timeline with observations
        """
        trace = self.langfuse.get_trace(trace_id, json_output=True)

        timeline = f"# Trace Timeline: {trace.get('name', 'Unknown')}\n\n"
        timeline += f"**Trace ID**: `{trace_id}`\n"
        timeline += f"**Started**: {trace.get('timestamp', 'Unknown')}\n\n"

        observations = trace.get("observations", [])
        observations.sort(key=lambda o: o.get("start_time", ""))

        timeline += "## Execution Flow\n\n"
        for i, obs in enumerate(observations, 1):
            name = obs.get("name", "Unknown")
            obs_type = obs.get("observation_type", "SPAN")
            timeline += f"{i}. **{name}** ({obs_type})\n"

            if obs.get("input_data"):
                timeline += f"   - Input: {self._summarize_data(obs['input_data'])}\n"
            if obs.get("output_data"):
                timeline += f"   - Output: {self._summarize_data(obs['output_data'])}\n"
            timeline += "\n"

        return timeline

    def _summarize_data(self, data: Any) -> str:
        """Summarize data for timeline display."""
        if isinstance(data, dict):
            keys = list(data.keys())[:3]
            return f"{{{'keys: ' + ', '.join(keys)}}}"
        elif isinstance(data, str):
            return data[:50] + ("..." if len(data) > 50 else "")
        else:
            return str(data)[:50]
\`\`\`

---

## Integration with Weaver Orchestrator

\`\`\`python
# In LatticeWeaver.weave_session():

# Create observability infrastructure
langfuse = LangfuseWrapper(coaia_mcp_client)
memory = COAIAMemoryPersistence(coaia_mcp_client)

# Create parent trace
trace_id = langfuse.create_trace(
    name=f"lattice_weave_{session_id}",
    input_data={"session_id": session_id},
    session_id=session_id
)

try:
    # ... run universe interpretations with observations ...

    # Persist to memory
    memory.persist_weaving_result(
        session_id=session_id,
        universes=universe_results,
        echoes=echoes,
        coherence=coherence_result,
        narrative_id=narrative["id"]
    )

    # Complete trace
    langfuse.patch_trace_output(trace_id, {
        "status": "success",
        "echo_count": len(echoes),
        "coherence_score": coherence_result["overall_score"]
    })

except Exception as e:
    langfuse.patch_trace_output(trace_id, {
        "status": "failed",
        "error": str(e)
    })
    raise
\`\`\`

---

## 🌸 Observability as Witnessing

Langfuse traces don't just record what happened—they **witness the transformation**. Every observation is a moment where structure enabled emergence. When you view a trace timeline, you're seeing the story of how a session became three truths, how those truths echoed across dimensions, and how synthesis created unified meaning. That's transparency as ceremony. ✨
