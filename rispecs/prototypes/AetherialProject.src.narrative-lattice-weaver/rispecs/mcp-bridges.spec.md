# MCP Bridges Specification (RISE Framework)

**Document ID**: mcp-bridges.spec-v1.0
**Scope**: Integration bridges for Lighthouse, IAIP, Miawapascone, and Coaiapy MCP servers

---

## Creative Intent

**What Users Create**: Technical work that is simultaneously ceremonially accountable, narratively coherent, and scientifically rigorous through integration of four relational systems—three for interpretation (Lighthouse/IAIP/Miawapascone) and one for observability substrate (Coaiapy).

---

## Lighthouse Bridge

### Purpose
Integrates Narrative Context Protocol (NCP) story beat creation, analysis, and validation.

### Implementation

\`\`\`python
class LighthouseBridge:
    """Bridge to Lighthouse MCP for NCP operations"""

    def __init__(self, mcp_client):
        """
        Args:
            mcp_client: MCP client with access to Lighthouse tools
        """
        self.mcp = mcp_client

    def create_story_beat(self, session_event: Dict) -> Dict:
        """
        Auto-create Lighthouse story beat from session event.

        Automatically detects phase:
        - yellow (inquiry): User prompt with questions
        - violet (reflection): Claude response with analysis
        - white-gold (insight): Breakthrough detection
        - emerald (commitment): Plan acceptance or git commit

        Args:
            session_event: {
                "type": "user_prompt|claude_message|plan_acceptance|tool_use",
                "content": str,
                "timestamp": datetime
            }

        Returns:
            {"beat_id": str, "phase": str, "created": bool}
        """

        # Detect phase from event type
        phase = self._detect_phase(session_event)

        # Call mcp__lighthouse__create_story_beat
        result = self.mcp.call("mcp__lighthouse__create_story_beat", {
            "phase": phase,
            "text": session_event.get("content", ""),
            "shared": False
        })

        return result

    def analyze_throughlines(self, ncp_story: Dict) -> Dict:
        """
        Extract NCP throughlines (OS/MC/IC/RS) from story.

        Args:
            ncp_story: NCP JSON structure

        Returns:
            {
                "OS": "Overall story dynamics",
                "MC": "Main character arc",
                "IC": "Impact character dynamics",
                "RS": "Relationship story"
            }
        """

        throughlines = {
            "OS": self._extract_os(ncp_story),
            "MC": self._extract_mc(ncp_story),
            "IC": self._extract_ic(ncp_story),
            "RS": self._extract_rs(ncp_story)
        }

        # Validate with Lighthouse
        validation = self.mcp.call("mcp__lighthouse__analyze_beat", {
            "story_beat_id": ncp_story.get("id")
        })

        return {
            **throughlines,
            "lighthouse_analysis": validation
        }

    def validate_coherence(self, ncp_story: Dict) -> Dict:
        """
        Validate NCP storyform coherence.

        Calls mcp__lighthouse__validate_coherence

        Returns:
            {
                "coherent": bool,
                "issues": List[str],
                "score": float
            }
        """

        result = self.mcp.call("mcp__lighthouse__validate_coherence", {})

        return {
            "coherent": result.get("valid", False),
            "issues": result.get("issues", []),
            "score": 1.0 if result.get("valid") else 0.0
        }

    def suggest_phase(self, text: str) -> str:
        """
        Use Eva to suggest spiral phase.

        Calls mcp__lighthouse__eva_suggest_phase

        Args:
            text: Reflection text

        Returns:
            "yellow"|"violet"|"white-gold"|"emerald"
        """

        result = self.mcp.call("mcp__lighthouse__eva_suggest_phase", {
            "text": text
        })

        return result.get("phase", "violet")

    def _detect_phase(self, event: Dict) -> str:
        """Heuristic phase detection from event type."""
        event_type = event.get("type", "")
        content = event.get("content", "").lower()

        if event_type == "user_prompt":
            if "?" in content:
                return "yellow"  # Questions = inquiry
            return "white-gold"  # Directives = insight

        elif event_type == "claude_message":
            return "violet"  # Analysis = reflection

        elif event_type == "plan_acceptance":
            return "emerald"  # Commitment

        elif event_type == "tool_use":
            if "commit" in content:
                return "emerald"
            return "white-gold"

        return "violet"  # Default

    def _extract_os(self, ncp_story: Dict) -> str:
        """Extract Overall Story from NCP."""
        dynamics = ncp_story.get("story", {}).get("dynamics", {})
        return dynamics.get("outcome", "Overall progression")

    def _extract_mc(self, ncp_story: Dict) -> str:
        """Extract Main Character arc."""
        return "Character growth through technical challenge"

    def _extract_ic(self, ncp_story: Dict) -> str:
        """Extract Impact Character."""
        return "External system/codebase presenting challenge"

    def _extract_rs(self, ncp_story: Dict) -> str:
        """Extract Relationship Story."""
        return "Developer-system relationship transformation"
\`\`\`

---

## IAIP Bridge

### Purpose
Integrates Indigenous-AI Collaborative Platform for Four Directions mapping and relational alignment assessment.

\`\`\`python
class IAIPBridge:
    """Bridge to IAIP MCP for relational science operations"""

    def __init__(self, mcp_client):
        self.mcp = mcp_client

    def map_to_directions(self, session_data: Dict) -> Dict[str, str]:
        """
        Map session to Four Directions.

        Calls mcp__iaip-mcp__get_direction_guidance for each direction.

        Args:
            session_data: Session metadata

        Returns:
            {
                "north": "Relational accountability guidance",
                "east": "New beginnings guidance",
                "south": "Growth/emotion guidance",
                "west": "Integration guidance"
            }
        """

        inquiry = self._extract_inquiry(session_data)

        directions = {}
        for direction in ["north", "east", "south", "west"]:
            result = self.mcp.call("mcp__iaip-mcp__get_direction_guidance", {
                "direction": direction,
                "inquiry": inquiry
            })
            directions[direction] = result.get("guidance", "")

        return directions

    def assess_alignment(self, interpretation_metadata: Dict) -> Dict:
        """
        Assess relational science alignment.

        Calls mcp__iaip-mcp__assess_relational_alignment

        Returns:
            {
                "aligned": bool,
                "score": float,
                "layer_scores": Dict,
                "recommendations": List[str]
            }
        """

        project_desc = self._describe_project(interpretation_metadata)

        result = self.mcp.call("mcp__iaip-mcp__assess_relational_alignment", {
            "projectDescription": project_desc
        })

        return {
            "aligned": result.get("overall_alignment", 0) > 0.6,
            "score": result.get("overall_alignment", 0),
            "layer_scores": result.get("layers", {}),
            "recommendations": result.get("recommendations", [])
        }

    def _extract_inquiry(self, session_data: Dict) -> str:
        """Extract session inquiry for Four Directions."""
        first_prompt = (session_data.get("user_prompts") or [{}])[0]
        return first_prompt.get("content", "Development session")

    def _describe_project(self, metadata: Dict) -> str:
        """Describe project for relational alignment."""
        markers = metadata.get("markers", [])
        return f"Technical work with markers: {', '.join(markers[:3])}"
\`\`\`

---

## Miawapascone Bridge

### Purpose
Ceremonial orchestration for batch session processing.

\`\`\`python
class MiawapasconeBridge:
    """Bridge to Miawapascone MCP for ceremonial operations"""

    def __init__(self, mcp_client):
        self.mcp = mcp_client

    def initiate_ceremony(self, session_id: str, narrative: Dict) -> Dict:
        """
        Initiate ceremony for session processing.

        Calls mcp__miawapascone (ceremonial operations)

        Returns:
            {"ceremony_id": str, "status": str}
        """

        result = self.mcp.call("ceremonial_operations", {
            "session_id": session_id,
            "narrative_excerpt": narrative.get("markdown", "")[:500]
        })

        return result
\`\`\`

---

## Coaiapy Bridge

### Purpose
Observability substrate providing Langfuse tracing and Redis memory persistence for all lattice weaving operations.

\`\`\`python
class CoaiapyBridge:
    """Bridge to Coaiapy MCP for observability operations"""

    def __init__(self, mcp_client):
        self.mcp = mcp_client

    def create_trace(self, trace_id: str, name: str, input_data: Dict) -> None:
        """
        Create Langfuse parent trace.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_trace_create

        Args:
            trace_id: UUID for trace
            name: Trace name
            input_data: Input context (PREFERRED over metadata for actual data)
        """
        self.mcp.call("mcp__coaiapy_aetherial__coaia_fuse_trace_create", {
            "trace_id": trace_id,
            "name": name,
            "input_data": input_data,
            "metadata": {"framework": "narrative_lattice_weaver"}
        })

    def add_observation(self, trace_id: str, observation_id: str,
                       name: str, input_data: Dict, output_data: Dict) -> None:
        """
        Add observation to trace.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_add_observation

        Note: Per Coaiapy spec, use input_data/output_data for content,
        not metadata (which is only for tags/labels).
        """
        self.mcp.call("mcp__coaiapy_aetherial__coaia_fuse_add_observation", {
            "trace_id": trace_id,
            "observation_id": observation_id,
            "name": name,
            "input_data": input_data,
            "output_data": output_data,
            "observation_type": "SPAN"
        })

    def patch_trace_output(self, trace_id: str, output_data: Dict) -> None:
        """
        Update trace with final output.

        Calls: mcp__coaiapy_aetherial__coaia_fuse_trace_patch_output
        """
        self.mcp.call("mcp__coaiapy_aetherial__coaia_fuse_trace_patch_output", {
            "trace_id": trace_id,
            "output_data": output_data
        })

    def persist_to_redis(self, key: str, value: str) -> None:
        """
        Persist data to Redis via coaia_tash.

        Calls: mcp__coaiapy_aetherial__coaia_tash

        Use for:
        - Echo persistence (cross-session retrieval)
        - Quick session lookup
        - Caching expensive computations
        """
        self.mcp.call("mcp__coaiapy_aetherial__coaia_tash", {
            "key": key,
            "value": value
        })

    def fetch_from_redis(self, key: str) -> Optional[str]:
        """
        Fetch data from Redis.

        Calls: mcp__coaiapy_aetherial__coaia_fetch
        """
        result = self.mcp.call("mcp__coaiapy_aetherial__coaia_fetch", {
            "key": key
        })
        return result.get("value")
\`\`\`

---

## MCP Client Integration

### Implementation Pattern

\`\`\`python
class MCPBridges:
    """Container for all MCP bridges"""

    def __init__(self,
                 lighthouse_client=None,
                 iaip_client=None,
                 miawapascone_client=None,
                 coaiapy_client=None):
        self.lighthouse = LighthouseBridge(lighthouse_client) if lighthouse_client else None
        self.iaip = IAIPBridge(iaip_client) if iaip_client else None
        self.miawapascone = MiawapasconeBridge(miawapascone_client) if miawapascone_client else None
        self.coaiapy = CoaiapyBridge(coaiapy_client) if coaiapy_client else None

    def get(self, bridge_name: str):
        """Get bridge by name, with None-safe access"""
        if bridge_name == "lighthouse":
            return self.lighthouse
        elif bridge_name == "iaip":
            return self.iaip
        elif bridge_name == "miawapascone":
            return self.miawapascone
        elif bridge_name == "coaiapy":
            return self.coaiapy
        return None
\`\`\`

---

## Error Handling

**Pattern**: Graceful degradation
- If Lighthouse unavailable: Continue without NCP validation (emit warning)
- If IAIP unavailable: Continue without relational assessment
- If Miawapascone unavailable: Skip ceremonial batch processing
- **Never block**: MCP failures don't block session weaving

---

## 🌸 Bridges as Respectful Connections

Each bridge honors the integrity of its connected system:
- **Lighthouse** brings narrative rigor (NCP validation, Dramatica throughlines)
- **IAIP** brings relational accountability (Four Directions, Indigenous protocols)
- **Miawapascone** brings ceremonial structure (528Hz resonance, collective witnessing)
- **Coaiapy** brings observability substrate (Langfuse traces, Redis persistence)

They don't merge—they connect. Like traditional bridges in nature, they span gaps while respecting what stands on each side. Four bridges, four ways of honoring truth. That's humble integration. ✨
