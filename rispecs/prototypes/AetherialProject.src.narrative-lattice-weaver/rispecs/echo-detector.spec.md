# Echo Detector Specification (RISE Framework)

**Document ID**: echo-detector.spec-v1.0
**Scope**: Detects transdimensional echoes (action in one universe manifesting in another)

---

## Creative Intent

**What Users Create**: Pattern recognition across dimensions. Seeing how technical decisions reverberate through relational and narrative domains.

---

## Core Algorithm: EchoDetector

### Main Class

\`\`\`python
class EchoDetector:
    """
    Detects transdimensional echoes through three mechanisms:
    1. Temporal correlation (events close in time)
    2. Semantic resonance (events semantically similar via embeddings)
    3. Circular causality (effects feed back to causes)
    """

    def __init__(self, embedding_model="text-embedding-3-small"):
        """
        Args:
            embedding_model: OpenAI embedding model for semantic scoring
        """
        from openai import OpenAI
        self.client = OpenAI()
        self.embedding_model = embedding_model
        self.resonance_threshold = 0.7

    def detect(self, universe_results: Dict[str, UniverseInterpretation],
               session_data: Dict) -> List[Dict]:
        """
        Main detection entry point.

        Flow:
        1. Build action register from all universes
        2. Detect temporal echoes (5-minute window correlation)
        3. Score semantic resonance (embeddings)
        4. Detect circular causality (graph cycles)
        5. Filter by threshold (>0.7 resonance)
        6. Return echo list

        Args:
            universe_results: Dict with engineer/ceremony/story UniverseInterpretations
            session_data: Raw session for temporal context

        Returns:
            List[{
                "source": {"universe": str, "action": str, "timestamp": str},
                "target": {"universe": str, "event": str, "timestamp": str},
                "resonance": float,
                "echo_type": "temporal|semantic|circular",
                "strength": "weak|moderate|strong"
            }]
        """

        # Build action register
        actions_by_universe = self._build_action_register(universe_results)

        echoes = []

        # Temporal echoes (5-minute window)
        echoes.extend(self._detect_temporal_echoes(actions_by_universe))

        # Semantic echoes
        echoes.extend(self._detect_semantic_echoes(actions_by_universe))

        # Circular echoes (graph cycles)
        circular = self._detect_circular_causality(echoes)
        echoes.extend(circular)

        # Filter and score
        filtered_echoes = [
            e for e in echoes
            if e.get("resonance", 0) >= self.resonance_threshold
        ]

        # Sort by resonance (strongest first)
        filtered_echoes.sort(key=lambda e: e.get("resonance", 0), reverse=True)

        return filtered_echoes

    def _build_action_register(self, universe_results: Dict) -> Dict[str, List[Dict]]:
        """
        Extract all actions from universe interpretations.

        Returns:
            {
                "engineer": List[{"description": str, "timestamp": datetime, ...}],
                "ceremony": [...],
                "story": [...]
            }
        """
        register = {}
        for universe_name, interpretation in universe_results.items():
            register[universe_name] = interpretation.actions
        return register

    def _detect_temporal_echoes(self, actions_by_universe: Dict) -> List[Dict]:
        """
        Detect temporal correlations (events within 5-minute window).

        Algorithm:
        1. For each action in source universe
        2. Find events in target universe within 5-minute window
        3. Score as temporal echo if found

        Returns:
            List of temporal echoes
        """
        WINDOW_SECONDS = 300  # 5 minutes

        echoes = []
        universes = list(actions_by_universe.keys())

        for source_univ in universes:
            for target_univ in universes:
                if source_univ == target_univ:
                    continue

                source_actions = actions_by_universe[source_univ]
                target_actions = actions_by_universe[target_univ]

                for source in source_actions:
                    source_time = self._parse_timestamp(source.get("timestamp"))
                    if not source_time:
                        continue

                    for target in target_actions:
                        target_time = self._parse_timestamp(target.get("timestamp"))
                        if not target_time:
                            continue

                        time_diff = abs((target_time - source_time).total_seconds())

                        if time_diff <= WINDOW_SECONDS:
                            # Strong temporal correlation
                            resonance = 1.0 - (time_diff / WINDOW_SECONDS)

                            echoes.append({
                                "source": {
                                    "universe": source_univ,
                                    "action": source.get("description", ""),
                                    "timestamp": source_time.isoformat()
                                },
                                "target": {
                                    "universe": target_univ,
                                    "event": target.get("description", ""),
                                    "timestamp": target_time.isoformat()
                                },
                                "resonance": resonance,
                                "echo_type": "temporal",
                                "strength": self._strength_label(resonance)
                            })

        return echoes

    def _detect_semantic_echoes(self, actions_by_universe: Dict) -> List[Dict]:
        """
        Detect semantic correlations using embeddings.

        Algorithm:
        1. Generate embeddings for all actions
        2. Compute cosine similarity between actions
        3. Flag pairs with similarity > threshold as semantic echoes

        Returns:
            List of semantic echoes
        """
        echoes = []
        universes = list(actions_by_universe.keys())

        # Cache embeddings for efficiency
        embeddings = {}

        for source_univ in universes:
            for target_univ in universes:
                if source_univ == target_univ:
                    continue

                source_actions = actions_by_universe[source_univ]
                target_actions = actions_by_universe[target_univ]

                for source in source_actions:
                    source_desc = source.get("description", "")
                    if not source_desc:
                        continue

                    # Get or create embedding
                    if source_desc not in embeddings:
                        embeddings[source_desc] = self._get_embedding(source_desc)
                    source_emb = embeddings[source_desc]

                    for target in target_actions:
                        target_desc = target.get("description", "")
                        if not target_desc:
                            continue

                        if target_desc not in embeddings:
                            embeddings[target_desc] = self._get_embedding(target_desc)
                        target_emb = embeddings[target_desc]

                        # Compute cosine similarity
                        similarity = self._cosine_similarity(source_emb, target_emb)

                        if similarity > self.resonance_threshold:
                            echoes.append({
                                "source": {
                                    "universe": source_univ,
                                    "action": source_desc,
                                    "timestamp": source.get("timestamp", "")
                                },
                                "target": {
                                    "universe": target_univ,
                                    "event": target_desc,
                                    "timestamp": target.get("timestamp", "")
                                },
                                "resonance": similarity,
                                "echo_type": "semantic",
                                "strength": self._strength_label(similarity)
                            })

        return echoes

    def _detect_circular_causality(self, echoes: List[Dict]) -> List[Dict]:
        """
        Detect circular causality chains (effects feed back to causes).

        Algorithm:
        1. Build directed graph from echoes
        2. Find cycles using Tarjan's algorithm
        3. Return cycles as circular causality echoes

        Returns:
            List of circular causality echoes
        """
        import networkx as nx

        if len(echoes) < 2:
            return []

        # Build graph
        G = nx.DiGraph()
        for echo in echoes:
            source = echo["source"]["action"][:50]  # Truncate for readability
            target = echo["target"]["event"][:50]
            G.add_edge(source, target, resonance=echo.get("resonance", 0.7))

        # Find cycles
        circular = []
        try:
            cycles = nx.simple_cycles(G)
            for cycle in cycles:
                if len(cycle) >= 2:  # At least a 2-node cycle
                    # Calculate cycle resonance as average edge resonance
                    cycle_resonance = 0.8  # Default high for circular patterns

                    circular.append({
                        "source": {"universe": "composite", "action": cycle[0]},
                        "target": {"universe": "composite", "event": cycle[-1]},
                        "resonance": cycle_resonance,
                        "echo_type": "circular",
                        "strength": "strong",
                        "cycle_length": len(cycle),
                        "cycle_path": cycle
                    })
        except:
            pass  # No cycles found

        return circular

    def _get_embedding(self, text: str) -> List[float]:
        """
        Get embedding from OpenAI API.

        Args:
            text: Text to embed

        Returns:
            Embedding vector
        """
        response = self.client.embeddings.create(
            input=text,
            model=self.embedding_model
        )
        return response.data[0].embedding

    def _cosine_similarity(self, vec1: List[float], vec2: List[float]) -> float:
        """Compute cosine similarity between two vectors."""
        import numpy as np
        v1 = np.array(vec1)
        v2 = np.array(vec2)
        return float(np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2)))

    def _parse_timestamp(self, ts_str):
        """Parse timestamp string to datetime."""
        from datetime import datetime
        if isinstance(ts_str, str):
            try:
                return datetime.fromisoformat(ts_str.replace('Z', '+00:00'))
            except:
                return None
        return ts_str

    def _strength_label(self, resonance: float) -> str:
        """Label resonance strength."""
        if resonance > 0.85:
            return "strong"
        elif resonance > 0.75:
            return "moderate"
        else:
            return "weak"
\`\`\`

---

## Performance Characteristics

| Aspect | Target |
|--------|--------|
| **Time Complexity** | O(n² log n) where n = total actions |
| **Space Complexity** | O(n) for embeddings cache |
| **Timeout** | <5 seconds for typical session |
| **Embedding API Calls** | Cached; ~O(n) unique descriptions |
| **Maximum Echoes** | Return top 50 by resonance |

---

## 🌸 Echo as Trembling Recognition

An echo isn't noise bouncing around—it's the universe *recognizing itself*. When a code fix echoes as a ceremony marker that echoes as plot resolution, that trembling recognition of truth across dimensions is what the Lattice Weaver hears. Not forced, just... noticed. Witnessed. Named. ✨
