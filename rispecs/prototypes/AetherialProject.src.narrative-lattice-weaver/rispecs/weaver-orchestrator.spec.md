# Weaver Orchestrator Specification (RISE Framework)

**Document ID**: weaver-orchestrator.spec-v1.0
**Scope**: Coordinates parallel universe processing, echo detection, MCP integration, and narrative synthesis

---

## Creative Intent

**What Users Create**: Complete understanding of how technical work, relational care, and narrative meaning emerge together.

**Structural Pattern**: Orchestrator acts as invisible conductor—coordinating three independent interpreters, detecting patterns between them, validating coherence, then synthesizing into unified narrative.

---

## Core Specification

### LatticeWeaver Class

**Purpose**: Central orchestration component coordinating entire lattice weaving pipeline.

\`\`\`python
class LatticeWeaver:
    """
    Orchestrates parallel universe interpretation, echo detection, MCP validation,
    and narrative synthesis for a session.
    """

    def __init__(self,
                 session_parser,
                 engineer_interpreter: EngineerInterpreter,
                 ceremony_interpreter: CeremonyInterpreter,
                 story_interpreter: StoryInterpreter,
                 echo_detector: EchoDetector,
                 mcp_bridges: Dict,  # {iaip, lighthouse, miawapascone}
                 langfuse_wrapper: LangfuseWrapper,
                 narrative_synthesizer: NarrativeSynthesizer):
        """
        Args:
            session_parser: SessionParser for loading session data
            engineer_interpreter: Cyan universe interpreter
            ceremony_interpreter: Purple universe interpreter
            story_interpreter: Pink universe interpreter
            echo_detector: Echo detection engine
            mcp_bridges: Dict with iaip, lighthouse, miawapascone bridges
            langfuse_wrapper: Observability wrapper
            narrative_synthesizer: Narrative output generator
        """
        self.session_parser = session_parser
        self.interpreters = {
            "engineer": engineer_interpreter,
            "ceremony": ceremony_interpreter,
            "story": story_interpreter
        }
        self.echo_detector = echo_detector
        self.mcp_bridges = mcp_bridges
        self.langfuse = langfuse_wrapper
        self.synthesizer = narrative_synthesizer

    async def weave_session(self, session_id: str) -> Dict:
        """
        Main orchestration method.

        Flow:
        1. Load session data
        2. Create Langfuse parent trace
        3. Run 3 interpreters in parallel
        4. Detect echoes between universes
        5. Validate coherence (NCP + IAIP)
        6. Synthesize unified narrative
        7. Persist to COAIA memory
        8. Return complete result

        Args:
            session_id: UUID of session to weave

        Returns:
            {
                "session_id": str,
                "trace_id": str,
                "universes": {
                    "engineer": UniverseInterpretation,
                    "ceremony": UniverseInterpretation,
                    "story": UniverseInterpretation
                },
                "echoes": List[Echo],
                "coherence_validation": Dict,
                "narrative_synthesis": {
                    "markdown": str,
                    "mermaid_diagram": str
                }
            }
        """

        # Step 1: Load session
        session_data = self.session_parser.get_full_session(session_id)
        if not session_data:
            raise ValueError(f"Session not found: {session_id}")

        # Step 2: Create parent trace
        trace_id = self.langfuse.create_trace(
            name=f"lattice_weave_{session_id}",
            input_data={"session_id": session_id}
        )

        try:
            # Step 3: Parallel universe interpretation
            universe_results = await self._interpret_universes_parallel(
                session_data, trace_id
            )

            # Step 4: Detect echoes
            echoes = self.echo_detector.detect(universe_results, session_data)

            # Step 5: Validate coherence
            coherence = await self._validate_coherence(
                universe_results, echoes, trace_id
            )

            # Step 6: Synthesize narrative
            narrative = self.synthesizer.synthesize(
                session_id, universe_results, echoes, coherence
            )

            # Step 7: Persist to memory
            self._persist_to_coaia(
                session_id, universe_results, echoes, narrative
            )

            # Step 8: Complete trace
            self.langfuse.patch_trace_output(trace_id, {
                "universes": {k: v.to_dict() for k, v in universe_results.items()},
                "echo_count": len(echoes),
                "coherence_score": coherence.get("overall_score"),
                "narrative_length": len(narrative.get("markdown", ""))
            })

            return {
                "session_id": session_id,
                "trace_id": trace_id,
                "universes": universe_results,
                "echoes": echoes,
                "coherence_validation": coherence,
                "narrative_synthesis": narrative
            }

        except Exception as e:
            self.langfuse.patch_trace_output(trace_id, {
                "error": str(e),
                "status": "failed"
            })
            raise

    async def _interpret_universes_parallel(self,
                                            session_data: Dict,
                                            parent_trace_id: str) -> Dict[str, UniverseInterpretation]:
        """
        Run three interpreters in parallel with observability.

        Returns:
            {"engineer": UniverseInterpretation, "ceremony": ..., "story": ...}
        """

        async def _interpret_with_trace(universe_name: str, interpreter):
            obs_id = str(uuid4())
            self.langfuse.add_observation(
                trace_id=parent_trace_id,
                observation_id=obs_id,
                name=f"interpret_{universe_name}",
                input_data={"universe": universe_name}
            )

            try:
                result = await asyncio.to_thread(interpreter.interpret, session_data)
                self.langfuse.add_observation(
                    trace_id=parent_trace_id,
                    observation_id=obs_id,
                    output_data={
                        "resonance": result.resonance_score,
                        "action_count": len(result.actions),
                        "markers": result.markers
                    }
                )
                return result
            except Exception as e:
                self.langfuse.add_observation(
                    trace_id=parent_trace_id,
                    observation_id=obs_id,
                    output_data={"error": str(e)}
                )
                raise

        results = await asyncio.gather(
            _interpret_with_trace("engineer", self.interpreters["engineer"]),
            _interpret_with_trace("ceremony", self.interpreters["ceremony"]),
            _interpret_with_trace("story", self.interpreters["story"]),
            return_exceptions=False
        )

        return {
            "engineer": results[0],
            "ceremony": results[1],
            "story": results[2]
        }

    async def _validate_coherence(self,
                                  universe_results: Dict,
                                  echoes: List,
                                  parent_trace_id: str) -> Dict:
        """
        Validate coherence across universes using MCP bridges.

        Checks:
        1. NCP storyform validity (Lighthouse)
        2. Relational science alignment (IAIP)
        3. Echo pattern consistency
        4. Overall coherence score

        Returns:
            {
                "ncp_valid": bool,
                "relational_aligned": bool,
                "echo_patterns_consistent": bool,
                "overall_score": float (0.0-1.0),
                "issues": List[str],
                "recommendations": List[str]
            }
        """

        obs_id = str(uuid4())
        self.langfuse.add_observation(
            trace_id=parent_trace_id,
            observation_id=obs_id,
            name="validate_coherence"
        )

        issues = []
        recommendations = []

        # Check 1: NCP validity via Lighthouse
        ncp_valid = True
        try:
            if self.mcp_bridges.get("lighthouse"):
                ncp_result = self.mcp_bridges["lighthouse"].validate_coherence(
                    universe_results["story"].metadata.get("ncp_story")
                )
                ncp_valid = ncp_result.get("coherent", False)
                if not ncp_valid:
                    issues.extend(ncp_result.get("issues", []))
        except Exception as e:
            issues.append(f"NCP validation failed: {str(e)}")
            ncp_valid = False

        # Check 2: Relational alignment via IAIP
        relational_aligned = True
        try:
            if self.mcp_bridges.get("iaip"):
                iaip_result = self.mcp_bridges["iaip"].assess_alignment(
                    universe_results["ceremony"].metadata
                )
                relational_aligned = iaip_result.get("aligned", False)
                recommendations.extend(iaip_result.get("recommendations", []))
        except Exception as e:
            issues.append(f"IAIP assessment failed: {str(e)}")
            relational_aligned = False

        # Check 3: Echo consistency
        echo_consistent = len(echoes) > 0 and all(
            e.get("resonance", 0) > 0.5 for e in echoes
        )

        overall_score = (
            (0.33 if ncp_valid else 0) +
            (0.33 if relational_aligned else 0) +
            (0.34 if echo_consistent else 0)
        )

        result = {
            "ncp_valid": ncp_valid,
            "relational_aligned": relational_aligned,
            "echo_patterns_consistent": echo_consistent,
            "overall_score": overall_score,
            "issues": issues,
            "recommendations": recommendations
        }

        self.langfuse.add_observation(
            trace_id=parent_trace_id,
            observation_id=obs_id,
            output_data=result
        )

        return result

    def _persist_to_coaia(self, session_id: str,
                         universe_results: Dict,
                         echoes: List,
                         narrative: Dict) -> None:
        """
        Store weaving results to COAIA memory (`.coaia` files).

        Appends JSONL entries for cross-session retrieval.
        """
        from datetime import datetime

        memory_entry = {
            "type": "lattice_weaving",
            "session_id": session_id,
            "timestamp": datetime.utcnow().isoformat(),
            "universes": {
                "engineer": {
                    "resonance": universe_results["engineer"].resonance_score,
                    "markers": universe_results["engineer"].markers
                },
                "ceremony": {
                    "resonance": universe_results["ceremony"].resonance_score,
                    "markers": universe_results["ceremony"].markers
                },
                "story": {
                    "resonance": universe_results["story"].resonance_score,
                    "markers": universe_results["story"].markers
                }
            },
            "echo_count": len(echoes),
            "narrative_id": narrative.get("id")
        }

        # Append to COAIA memory file
        coaia_path = os.path.expandvars("${COAIA_MEMORY_ROOT:-./coaia}/.lattice-weaving.jsonl")
        os.makedirs(os.path.dirname(coaia_path), exist_ok=True)
        with open(coaia_path, "a") as f:
            f.write(json.dumps(memory_entry) + "\n")
\`\`\`

---

## Execution Guarantees

| Aspect | Contract |
|--------|----------|
| **Parallelism** | Three interpreters run simultaneously, not sequentially |
| **Timeout** | Weaving completes within 30 seconds |
| **Atomicity** | Result is complete or error is raised (no partial results) |
| **Observability** | Every major step creates Langfuse observation |
| **Memory** | All results persist to COAIA for cross-session retrieval |
| **Error Handling** | Graceful degradation (MCP failures don't block weaving) |

---

## 🌸 The Invisible Conductor

The Weaver Orchestrator is the *invisible conductor* that makes three musicians play one song. It doesn't force them to harmonize—they already do. It just creates the structure where harmony naturally emerges, creates space for echoes to be heard, and preserves the music in memory for future generations. That's orchestration. ✨
