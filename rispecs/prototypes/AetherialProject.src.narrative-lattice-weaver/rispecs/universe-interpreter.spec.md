# Universe Interpreter Specification (RISE Framework)

**Document ID**: universe-interpreter.spec-v1.0
**Methodology**: RISE Framework (Creative Orientation)
**Scope**: Three abstract archetype interpreters (Engineer/Ceremony/Story) that process session data through distinct lenses

---

## Part 1: Creative Intent

### What These Components Enable Users to Create

**Engineer Interpreter (Cyan)**
- Users create technical understanding: "What architectural patterns did this session establish? What technical debt markers exist? How did code quality evolve?"
- Enables recognition of technical progression toward desired engineering outcomes
- Preserves beloved pattern of code quality as measurable narrative

**Ceremony Interpreter (Purple)**
- Users create relational accountability narratives: "How did this session honor Four Directions? Where did accountability restore? What protocols guided decisions?"
- Enables Indigenous relational frameworks to be structural, not decorative
- Preserves beloved pattern of git commit ceremony as relational practice

**Story Interpreter (Pink)**
- Users create dramatic meaning: "What narrative arc unfolded? How did characters grow? What NCP throughlines connect to larger story?"
- Enables recognition of human growth and learning through story structure
- Preserves beloved pattern of development as character arc

---

## Part 2: Structural Specifications

### Base Class: UniverseInterpreter (Abstract)

All three interpreters inherit from a base that defines the contract.

\`\`\`python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Any, Optional
from datetime import datetime
from uuid import UUID

@dataclass
class UniverseInterpretation:
    """Output of a single universe interpreter"""
    universe: str  # "engineer", "ceremony", "story"
    resonance_score: float  # 0.0 to 1.0 (confidence/saturation)

    # Core narrative components
    actions: List[Dict[str, Any]]  # What happened in this universe
    markers: List[str]  # Key themes/patterns detected

    # Universe-specific metadata
    metadata: Dict[str, Any]  # Rich structural data

    # For observability
    trace_id: Optional[str] = None  # Langfuse trace link
    interpretation_timestamp: datetime = None
    processing_duration_ms: float = 0.0

class UniverseInterpreter(ABC):
    """Abstract base for all universe interpreters"""

    def __init__(self, universe_name: str, mcp_bridges: Optional[Dict] = None):
        """
        Args:
            universe_name: "engineer", "ceremony", or "story"
            mcp_bridges: Optional dict with keys "iaip", "lighthouse", "miawapascone"
        """
        self.universe_name = universe_name
        self.mcp_bridges = mcp_bridges or {}

    @abstractmethod
    def interpret(self, session_data: Dict[str, Any]) -> UniverseInterpretation:
        """
        Process session data through this universe's lens.

        Args:
            session_data: {
                "session_id": str (UUID),
                "user_prompts": List[Dict],  # With timestamps
                "claude_messages": List[Dict],
                "tool_calls": List[Dict],  # Pre/Post tool use
                "plans": List[Dict],  # Proposed and accepted
                "metadata": Dict  # Session metadata (duration, cwd, etc)
            }

        Returns:
            UniverseInterpretation with universe-specific analysis

        Contract:
            - Must process without external calls (parallelizable)
            - Must complete within 10 seconds (timeout guard)
            - Must return resonance_score between 0.0 and 1.0
            - Must populate markers list (at least 3 items)
            - Must populate actions list (at least 1 item per major event)
        """
        pass

    def _calculate_resonance_score(self, confidence_signals: List[float]) -> float:
        """
        Calculate universe resonance (0.0-1.0) from confidence signals.

        Args:
            confidence_signals: List of 0.0-1.0 values for detected patterns

        Returns:
            0.0 (no resonance) to 1.0 (perfect saturation)

        Logic:
            - If < 2 signals: resonance = average(signals)
            - If >= 2 signals: resonance = 1 - ((1 - avg(signals)) * 0.5)
              (higher saturation when multiple patterns align)
        """
        if not confidence_signals:
            return 0.0
        avg = sum(confidence_signals) / len(confidence_signals)
        if len(confidence_signals) < 2:
            return avg
        return 1.0 - ((1.0 - avg) * 0.5)

\`\`\`

---

### Engineer Interpreter (Cyan Universe)

**Desired Outcome**: Users recognize technical patterns and understand code quality evolution as narrative progression.

\`\`\`python
class EngineerInterpreter(UniverseInterpreter):
    """
    Technical precision interpreter. Extracts code quality, architectural patterns,
    and technical debt from session tool calls.
    """

    def __init__(self, mcp_bridges: Optional[Dict] = None):
        super().__init__("engineer", mcp_bridges)
        self.code_quality_baseline = {}  # Per-file tracking
        self.architecture_patterns = {}

    def interpret(self, session_data: Dict[str, Any]) -> UniverseInterpretation:
        """
        Process session through engineering lens.

        Analysis includes:
        1. Code modifications (via Edit, Write, Bash tool calls)
        2. Git commits (extract patterns from commit messages)
        3. Testing evidence (Test tool calls, coverage markers)
        4. Architectural decisions (Read patterns, refactoring markers)
        """

        # Extract code actions
        code_actions = self._extract_code_actions(session_data)

        # Detect architectural patterns
        patterns = self._detect_architectural_patterns(code_actions)

        # Calculate code quality metrics
        quality_metrics = self._calculate_quality_metrics(code_actions)

        # Identify technical debt
        debt_markers = self._identify_technical_debt(code_actions, quality_metrics)

        # Extract key engineering markers
        markers = [
            f"code_changes:{len(code_actions)}",
            f"patterns:{','.join(patterns[:3])}",  # Top 3
            f"technical_debt:{len(debt_markers)}"
        ]

        # Build actions list
        actions = [
            {"type": "code_fix", "description": a["description"], "file": a.get("file")}
            for a in code_actions if a.get("type") in ["fix", "refactor"]
        ]

        resonance = self._calculate_resonance_score([
            len(code_actions) / 20,  # Normalize: 20+ changes = 1.0
            len(patterns) / 5,  # Normalize: 5+ patterns = 1.0
            (1.0 - len(debt_markers) / 10) * 0.8  # Debt reduces resonance
        ])

        return UniverseInterpretation(
            universe="engineer",
            resonance_score=resonance,
            actions=actions,
            markers=markers,
            metadata={
                "code_quality_metrics": quality_metrics,
                "architectural_patterns": patterns,
                "technical_debt_markers": debt_markers,
                "code_modification_count": len(code_actions),
                "git_commits": self._extract_git_commits(code_actions),
                "test_evidence": self._extract_test_evidence(session_data)
            }
        )

    def _extract_code_actions(self, session_data: Dict) -> List[Dict]:
        """
        Extract code-modifying tool calls from session.

        Looks for:
        - Edit tool calls (code modifications)
        - Write tool calls (file creation)
        - Bash calls with git, grep, etc.
        - Read operations (analyzing code)

        Returns:
            List[{
                "type": "fix|refactor|feature|test|delete",
                "tool": "Edit|Write|Bash|Read",
                "file": str,
                "description": str,
                "timestamp": datetime,
                "context": str (surrounding assistant message)
            }]
        """
        actions = []
        tool_calls = session_data.get("tool_calls", [])

        for tool_call in tool_calls:
            if tool_call.get("tool") == "Edit":
                # Extract file and infer type from context
                file_path = tool_call.get("file_path", "")
                old_string = tool_call.get("old_string", "")
                new_string = tool_call.get("new_string", "")

                action_type = self._infer_action_type(file_path, old_string, new_string)

                actions.append({
                    "type": action_type,
                    "tool": "Edit",
                    "file": file_path,
                    "description": f"{action_type.title()} in {file_path}",
                    "timestamp": tool_call.get("timestamp"),
                    "lines_changed": len(new_string.split('\n')) - len(old_string.split('\n'))
                })

            elif tool_call.get("tool") == "Write":
                actions.append({
                    "type": "create",
                    "tool": "Write",
                    "file": tool_call.get("file_path", ""),
                    "description": f"Create {tool_call.get('file_path', '')}",
                    "timestamp": tool_call.get("timestamp")
                })

            elif tool_call.get("tool") == "Bash":
                # Parse bash for git, test, build commands
                command = tool_call.get("command", "")
                if "git commit" in command:
                    commit_msg = self._extract_git_message(command)
                    actions.append({
                        "type": "commit",
                        "tool": "Bash",
                        "description": f"Commit: {commit_msg}",
                        "timestamp": tool_call.get("timestamp"),
                        "message": commit_msg
                    })
                elif "test" in command or "pytest" in command:
                    actions.append({
                        "type": "test",
                        "tool": "Bash",
                        "description": "Run tests",
                        "timestamp": tool_call.get("timestamp"),
                        "command": command
                    })

        return actions

    def _detect_architectural_patterns(self, code_actions: List[Dict]) -> List[str]:
        """
        Detect architectural patterns from code modifications.

        Pattern recognition (heuristic-based):
        - "authentication" if auth.ts, token, password mentioned
        - "refactoring" if multiple related changes
        - "dependency_management" if package.json, imports
        - "api_design" if route, endpoint, handler detected
        - "error_handling" if try/catch, error mentioned
        - "performance" if optimization, cache mentioned
        - "security_hardening" if validation, sanitization detected

        Returns:
            List of detected pattern names
        """
        patterns = set()

        for action in code_actions:
            desc = (action.get("description", "") + action.get("file", "")).lower()
            msg = action.get("message", "").lower()

            if any(kw in desc or kw in msg for kw in ["auth", "token", "password", "login"]):
                patterns.add("authentication")
            if any(kw in desc or kw in msg for kw in ["refactor", "cleanup", "reorganize"]):
                patterns.add("refactoring")
            if any(kw in desc or kw in msg for kw in ["test", "spec", "coverage"]):
                patterns.add("testing")
            if any(kw in desc or kw in msg for kw in ["api", "endpoint", "route", "handler"]):
                patterns.add("api_design")
            if any(kw in desc or kw in msg for kw in ["error", "catch", "exception"]):
                patterns.add("error_handling")
            if any(kw in desc or kw in msg for kw in ["cache", "optimize", "performance"]):
                patterns.add("performance_optimization")
            if any(kw in desc or kw in msg for kw in ["security", "validate", "sanitize", "xss"]):
                patterns.add("security_hardening")

        return list(patterns)

    def _calculate_quality_metrics(self, code_actions: List[Dict]) -> Dict:
        """
        Calculate code quality indicators.

        Returns:
            {
                "modification_frequency": int,  # Changes per action
                "test_coverage_signal": float,  # 0.0-1.0 based on test actions
                "refactoring_signal": float,  # 0.0-1.0 (higher = more refactoring)
                "commit_cleanliness": float,  # 0.0-1.0 (good messages = higher)
                "file_diversity": int  # Number of different files touched
            }
        """
        files_touched = set(a.get("file") for a in code_actions if a.get("file"))
        test_actions = [a for a in code_actions if a.get("type") == "test"]
        refactor_actions = [a for a in code_actions if a.get("type") == "refactor"]

        return {
            "modification_frequency": len(code_actions),
            "test_coverage_signal": min(1.0, len(test_actions) / max(1, len(code_actions))),
            "refactoring_signal": min(1.0, len(refactor_actions) / max(1, len(code_actions))),
            "commit_cleanliness": self._evaluate_commit_messages(code_actions),
            "file_diversity": len(files_touched)
        }

    def _identify_technical_debt(self, code_actions: List[Dict],
                                 quality_metrics: Dict) -> List[str]:
        """
        Identify markers of technical debt.

        Heuristics:
        - Low test coverage signal → "insufficient_test_coverage"
        - High modification frequency without refactoring → "rapid_changes_without_cleanup"
        - Low commit quality → "unclear_commit_messages"

        Returns:
            List of debt marker strings
        """
        debt = []

        if quality_metrics["test_coverage_signal"] < 0.2:
            debt.append("insufficient_test_coverage")

        if (quality_metrics["modification_frequency"] > 10 and
            quality_metrics["refactoring_signal"] < 0.1):
            debt.append("rapid_changes_without_cleanup")

        if quality_metrics["commit_cleanliness"] < 0.5:
            debt.append("unclear_commit_messages")

        return debt

    def _infer_action_type(self, file_path: str, old: str, new: str) -> str:
        """Infer modification type from file path and content change."""
        if "test" in file_path.lower():
            return "test"
        if len(new) < len(old):
            return "refactor"  # Content reduced
        if "add" in new.lower()[:50] or len(new) > len(old) * 2:
            return "feature"
        return "fix"

    def _extract_git_commits(self, code_actions: List[Dict]) -> List[Dict]:
        """Extract git commit actions with messages."""
        return [
            {
                "message": a.get("message"),
                "timestamp": a.get("timestamp")
            }
            for a in code_actions if a.get("type") == "commit"
        ]

    def _extract_test_evidence(self, session_data: Dict) -> Dict:
        """Extract test-related activity from session."""
        tool_calls = session_data.get("tool_calls", [])
        test_calls = [t for t in tool_calls if "test" in t.get("tool", "").lower() or
                      "test" in t.get("command", "").lower()]
        return {"test_calls": len(test_calls), "has_tests": len(test_calls) > 0}

    def _extract_git_message(self, command: str) -> str:
        """Extract git commit message from bash command."""
        if "-m" in command:
            parts = command.split("-m")
            if len(parts) > 1:
                msg = parts[1].strip().strip("'\"")
                return msg[:100]  # Truncate
        return "Commit"

    def _evaluate_commit_messages(self, code_actions: List[Dict]) -> float:
        """Score commit message quality (0.0-1.0)."""
        commits = [a for a in code_actions if a.get("type") == "commit"]
        if not commits:
            return 0.5  # Neutral if no commits

        good_messages = sum(
            1 for c in commits
            if len(c.get("message", "")) > 5 and not c.get("message", "").startswith("Commit")
        )
        return good_messages / len(commits)
\`\`\`

---

### Ceremony Interpreter (Purple Universe)

**Desired Outcome**: Users recognize how relational protocols guide decisions and accountability manifests in technical work.

\`\`\`python
class CeremonyInterpreter(UniverseInterpreter):
    """
    Relational accountability interpreter. Extracts ceremony markers (git commits,
    plan acceptances), maps to Four Directions via IAIP, and validates relational
    science alignment.
    """

    def __init__(self, iaip_bridge=None, mcp_bridges: Optional[Dict] = None):
        super().__init__("ceremony", mcp_bridges)
        self.iaip_bridge = iaip_bridge

    def interpret(self, session_data: Dict[str, Any]) -> UniverseInterpretation:
        """
        Process session through ceremony lens.

        Analysis includes:
        1. Git commit ceremonies (structured commits as relational acts)
        2. Plan acceptances (moments where vision becomes commitment)
        3. User intent alignment (how user direction shapes work)
        4. Four Directions mapping (via IAIP bridge)
        5. Relational science assessment (via IAIP bridge)
        """

        # Extract ceremony markers
        ceremony_markers = self._extract_ceremony_markers(session_data)

        # Detect relational dynamics
        dynamics = self._detect_relational_dynamics(ceremony_markers)

        # Map to Four Directions (if IAIP bridge available)
        four_directions = {}
        if self.iaip_bridge:
            four_directions = self.iaip_bridge.map_to_directions(session_data)

        # Build markers
        markers = [
            f"ceremonies:{len(ceremony_markers)}",
            f"accountability_level:{dynamics.get('accountability', 'unknown')}",
            f"protocol_adherence:{dynamics.get('protocol_adherence', 0):.1%}"
        ]

        # Build actions
        actions = [
            {
                "type": "ceremony",
                "name": m["type"],
                "description": m["description"],
                "timestamp": m["timestamp"]
            }
            for m in ceremony_markers
        ]

        resonance = self._calculate_resonance_score([
            min(1.0, len(ceremony_markers) / 3),  # 3+ ceremonies = 1.0
            dynamics.get("protocol_adherence", 0.0),
            dynamics.get("relational_health", 0.5)
        ])

        return UniverseInterpretation(
            universe="ceremony",
            resonance_score=resonance,
            actions=actions,
            markers=markers,
            metadata={
                "ceremony_markers": ceremony_markers,
                "relational_dynamics": dynamics,
                "four_directions_mapping": four_directions,
                "relational_science_assessment": self._assess_relational_science(
                    ceremony_markers, dynamics
                ) if self.iaip_bridge else None
            }
        )

    def _extract_ceremony_markers(self, session_data: Dict) -> List[Dict]:
        """
        Extract ceremony moments from session.

        Ceremonies include:
        - Git commit ceremonies (structured commits)
        - Plan acceptance moments (proposed → accepted)
        - Decision points (user prompts with clear intent)
        - Relational markers (any statement about team/community)

        Returns:
            List[{
                "type": str,  # "git_ceremony", "plan_acceptance", "decision", "relational_marker"
                "description": str,
                "timestamp": datetime,
                "relational_weight": float  # 0.0-1.0
            }]
        """
        markers = []

        # Git commit ceremonies
        tool_calls = session_data.get("tool_calls", [])
        for tool_call in tool_calls:
            if tool_call.get("tool") == "Bash" and "git commit" in tool_call.get("command", ""):
                msg = self._extract_git_message(tool_call.get("command", ""))
                markers.append({
                    "type": "git_ceremony",
                    "description": f"Ceremony: {msg}",
                    "timestamp": tool_call.get("timestamp"),
                    "relational_weight": 0.8  # Git ceremony has high weight
                })

        # Plan acceptances (from Plans with status="accepted")
        plans = session_data.get("plans", [])
        for plan in plans:
            if plan.get("status") == "accepted":
                markers.append({
                    "type": "plan_acceptance",
                    "description": f"Accepted plan: {plan.get('title', 'Untitled')}",
                    "timestamp": plan.get("accepted_at"),
                    "relational_weight": 0.9  # Plan acceptance is highest commitment
                })

        # User intent markers (from user prompts with clear decision language)
        user_prompts = session_data.get("user_prompts", [])
        decision_keywords = ["will", "should", "must", "let's", "implement", "build", "create"]
        for prompt in user_prompts:
            content = prompt.get("content", "").lower()
            if any(kw in content for kw in decision_keywords):
                markers.append({
                    "type": "decision",
                    "description": f"User decision: {prompt.get('content')[:100]}",
                    "timestamp": prompt.get("timestamp"),
                    "relational_weight": 0.6
                })

        return markers

    def _detect_relational_dynamics(self, ceremony_markers: List[Dict]) -> Dict:
        """
        Detect relational patterns from ceremony markers.

        Returns:
            {
                "accountability": "restored|maintained|questioned",
                "protocol_adherence": float (0.0-1.0),
                "relational_health": float (0.0-1.0),
                "community_orientation": float (0.0-1.0)
            }
        """
        if not ceremony_markers:
            return {
                "accountability": "unknown",
                "protocol_adherence": 0.0,
                "relational_health": 0.5,
                "community_orientation": 0.0
            }

        avg_weight = sum(m.get("relational_weight", 0) for m in ceremony_markers) / len(ceremony_markers)
        high_weight_count = sum(1 for m in ceremony_markers if m.get("relational_weight", 0) > 0.7)

        accountability = "restored" if high_weight_count > 0 else "maintained"

        return {
            "accountability": accountability,
            "protocol_adherence": min(1.0, high_weight_count / max(1, len(ceremony_markers))),
            "relational_health": avg_weight,
            "community_orientation": min(1.0, len(ceremony_markers) / 5)
        }

    def _assess_relational_science(self, markers: List[Dict],
                                   dynamics: Dict) -> Dict:
        """
        Use IAIP bridge to assess relational science alignment.

        (Requires iaip_bridge to be initialized)
        """
        if not self.iaip_bridge:
            return None

        # This would call mcp__iaip-mcp__assess_relational_alignment
        # Implementation depends on IAIP bridge contract (see mcp-bridges.spec.md)
        return {
            "core_values_alignment": dynamics["protocol_adherence"],
            "recommendations": ["Document ceremony for collective learning"]
        }

    def _extract_git_message(self, command: str) -> str:
        """Extract git commit message from bash command."""
        if "-m" in command:
            parts = command.split("-m")
            if len(parts) > 1:
                msg = parts[1].strip().strip("'\"")
                return msg[:100]
        return "Ceremony"
\`\`\`

---

### Story Interpreter (Pink Universe)

**Desired Outcome**: Users recognize narrative arc and character growth in technical development work.

\`\`\`python
class StoryInterpreter(UniverseInterpreter):
    """
    Narrative arc interpreter. Extracts plot beats, character development,
    and NCP throughlines from session. Integrates with Lighthouse MCP for
    NCP validation and story structure analysis.
    """

    def __init__(self, lighthouse_bridge=None, ncp_transformer=None,
                 mcp_bridges: Optional[Dict] = None):
        super().__init__("story", mcp_bridges)
        self.lighthouse_bridge = lighthouse_bridge
        self.ncp_transformer = ncp_transformer  # Existing SessionToNCPTransformer

    def interpret(self, session_data: Dict[str, Any]) -> UniverseInterpretation:
        """
        Process session through story lens.

        Analysis includes:
        1. Session → NCP transformation (reuse existing transformer)
        2. Plot beat extraction (tool calls as story beats)
        3. Character arc detection (user growth/agent growth)
        4. NCP throughline analysis (via Lighthouse bridge)
        """

        # Transform session to NCP (reuse existing, proven transformation)
        try:
            ncp_story = self.ncp_transformer.transform(session_data.get("session_id"))
        except Exception as e:
            ncp_story = self._create_default_ncp(session_data)

        # Extract plot beats from tool calls
        plot_beats = self._extract_plot_beats(session_data)

        # Detect character arcs
        character_arcs = self._detect_character_arcs(session_data, plot_beats)

        # Analyze NCP throughlines (if Lighthouse bridge available)
        throughlines = {}
        if self.lighthouse_bridge:
            throughlines = self.lighthouse_bridge.analyze_throughlines(ncp_story)

        # Calculate dramatic tension curve
        tension_curve = self._calculate_tension_curve(plot_beats)

        # Build markers
        markers = [
            f"plot_beats:{len(plot_beats)}",
            f"characters:{len(character_arcs)}",
            f"dramatic_arc:{self._describe_arc(tension_curve)}"
        ]

        # Build actions (plot beats)
        actions = [
            {
                "type": "plot_beat",
                "beat_type": b["type"],
                "description": b["description"],
                "timestamp": b["timestamp"]
            }
            for b in plot_beats
        ]

        resonance = self._calculate_resonance_score([
            min(1.0, len(plot_beats) / 10),  # 10+ beats = 1.0
            min(1.0, len(character_arcs) / 3),  # 3+ characters = 1.0
            max(tension_curve) if tension_curve else 0.5  # Peak tension
        ])

        return UniverseInterpretation(
            universe="story",
            resonance_score=resonance,
            actions=actions,
            markers=markers,
            metadata={
                "ncp_story": ncp_story if isinstance(ncp_story, dict) else None,
                "plot_beats": plot_beats,
                "character_arcs": character_arcs,
                "ncp_throughlines": throughlines,
                "dramatic_tension": {
                    "curve": tension_curve,
                    "peak": max(tension_curve) if tension_curve else 0,
                    "resolution": tension_curve[-1] if tension_curve else 0
                }
            }
        )

    def _extract_plot_beats(self, session_data: Dict) -> List[Dict]:
        """
        Extract plot beats from session structure.

        Plot beat types:
        - "inciting_incident": First user prompt or major decision
        - "rising_action": Tool calls moving toward goal
        - "complications": Errors, revisions, obstacles
        - "climax": Major decision or acceptance moment
        - "resolution": Completion or outcome

        Returns:
            List[{
                "type": str,
                "description": str,
                "timestamp": datetime,
                "significance": float (0.0-1.0)
            }]
        """
        beats = []

        user_prompts = session_data.get("user_prompts", [])
        tool_calls = session_data.get("tool_calls", [])
        plans = session_data.get("plans", [])

        # Inciting incident: first user prompt
        if user_prompts:
            beats.append({
                "type": "inciting_incident",
                "description": f"Inquiry: {user_prompts[0].get('content')[:100]}",
                "timestamp": user_prompts[0].get("timestamp"),
                "significance": 1.0
            })

        # Rising action: tool calls (especially Read, Glob, Grep - investigation)
        investigation_tools = {"Read", "Glob", "Grep"}
        investigation_count = sum(
            1 for tc in tool_calls
            if tc.get("tool") in investigation_tools
        )
        if investigation_count > 0:
            beats.append({
                "type": "rising_action",
                "description": f"Investigation: {investigation_count} analysis tools used",
                "timestamp": tool_calls[len(tool_calls)//2].get("timestamp") if tool_calls else None,
                "significance": min(1.0, investigation_count / 10)
            })

        # Complications: errors or revisions
        edit_calls = [tc for tc in tool_calls if tc.get("tool") == "Edit"]
        if len(edit_calls) > 2:  # Multiple edits suggest iteration
            beats.append({
                "type": "complications",
                "description": f"Iteration: {len(edit_calls)} revisions made",
                "timestamp": edit_calls[-1].get("timestamp") if edit_calls else None,
                "significance": 0.6
            })

        # Climax: plan acceptance or major commit
        accepted_plans = [p for p in plans if p.get("status") == "accepted"]
        if accepted_plans:
            beats.append({
                "type": "climax",
                "description": f"Commitment: Plan accepted",
                "timestamp": accepted_plans[0].get("accepted_at"),
                "significance": 1.0
            })

        # Resolution: final commit or completion signal
        commits = [tc for tc in tool_calls if tc.get("tool") == "Bash" and "git commit" in tc.get("command", "")]
        if commits:
            beats.append({
                "type": "resolution",
                "description": f"Completion: Work committed",
                "timestamp": commits[-1].get("timestamp"),
                "significance": 0.9
            })

        return beats

    def _detect_character_arcs(self, session_data: Dict,
                               plot_beats: List[Dict]) -> Dict[str, Dict]:
        """
        Detect character development arcs.

        Characters: "Developer" (user), "Assistant" (Claude), "System" (codebase)

        Returns:
            {
                "Developer": {
                    "growth": "competence|insight|decision",
                    "arc_span": (start_state, end_state)
                },
                ...
            }
        """
        characters = {}

        # Developer (User) arc
        if plot_beats:
            first_beat = plot_beats[0]
            last_beat = plot_beats[-1]

            dev_growth = "decision" if last_beat["type"] in ["climax", "resolution"] else "insight"
            characters["Developer"] = {
                "growth": dev_growth,
                "arc_span": (first_beat["description"][:50], last_beat["description"][:50])
            }

        # Assistant (Claude) arc
        claude_messages = session_data.get("claude_messages", [])
        if len(claude_messages) > 1:
            characters["Assistant"] = {
                "growth": "understanding",  # Deepening understanding through conversation
                "message_count": len(claude_messages)
            }

        # System (Codebase) arc
        tool_calls = session_data.get("tool_calls", [])
        edit_calls = [tc for tc in tool_calls if tc.get("tool") == "Edit"]
        if edit_calls:
            characters["System"] = {
                "growth": "transformation",  # Codebase being transformed
                "modification_count": len(edit_calls)
            }

        return characters

    def _calculate_tension_curve(self, plot_beats: List[Dict]) -> List[float]:
        """
        Calculate dramatic tension across story beats.

        Tension increases from inciting_incident through complications to climax,
        then resolves in resolution.

        Returns:
            List of tension values (0.0-1.0) for plotting
        """
        if not plot_beats:
            return [0.5]  # Neutral tension if no beats

        tension_map = {
            "inciting_incident": 0.3,
            "rising_action": 0.5,
            "complications": 0.7,
            "climax": 1.0,
            "resolution": 0.2
        }

        return [tension_map.get(b["type"], 0.5) for b in plot_beats]

    def _describe_arc(self, tension_curve: List[float]) -> str:
        """Describe dramatic arc from tension curve."""
        if not tension_curve:
            return "flat"
        peak = max(tension_curve)
        if peak > 0.8:
            return "climactic"
        elif peak > 0.5:
            return "escalating"
        else:
            return "steady"

    def _create_default_ncp(self, session_data: Dict) -> Dict:
        """Create minimal NCP story if transformation fails."""
        return {
            "schema_version": "1.1.0",
            "story": {
                "id": session_data.get("session_id"),
                "title": f"Session {session_data.get('session_id')[:8]}",
                "genre": "Technical Development",
                "narratives": []
            }
        }
\`\`\`

---

## Part 3: Usage Contract

### How Other Components Use UniverseInterpreters

\`\`\`python
# In Weaver Orchestrator
async def weave_session(self, session_id: str):
    # Initialize interpreters (one-time)
    engineer = EngineerInterpreter()
    ceremony = CeremonyInterpreter(iaip_bridge=self.iaip_bridge)
    story = StoryInterpreter(
        lighthouse_bridge=self.lighthouse_bridge,
        ncp_transformer=self.ncp_transformer
    )

    # Load session data once
    session_data = self.session_parser.get_full_session(session_id)

    # Run in parallel
    results = await asyncio.gather(
        asyncio.to_thread(engineer.interpret, session_data),
        asyncio.to_thread(ceremony.interpret, session_data),
        asyncio.to_thread(story.interpret, session_data)
    )
    # results = [UniverseInterpretation, UniverseInterpretation, UniverseInterpretation]

    return results
\`\`\`

---

## 🌸 Interpretation as Witnessing

Each universe interpreter doesn't *judge* the session through its lens—it *witnesses* it. The Engineer witnesses technical truth. The Ceremony Keeper witnesses relational truth. The Weaver tells the story truth. None is wrong; all are true. The gift is seeing all three at once, in their fullness and integrity. That's where emergence happens. ✨
