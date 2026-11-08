# Field — Creative Narrative Orchestration

**Primary evidence:** Cheng et al. (2025), §§4–4.3, pp. 8–11.

## CreAgentive's iterative loop

CreAgentive applies HAWK to multi-agent novel generation:

1. Load the outline, environment, character profiles, and memory archives.
2. Preserve the outline as a long-term goal and ending condition.
3. Derive short-term, chapter-level goals from current state and agent memory.
4. Produce multiple candidate action plans and story trajectories.
5. Rank candidates with a Decision Agent.
6. Give the selected trajectory to a Writer Agent for chapter realization.
7. Version the environment and character memories.
8. Ask an Ending Determination Agent whether the outline's conclusion has been
   reached; repeat if it has not.

This makes narrative creation a stateful, inspectable workflow rather than a
single generation call. Its strongest reusable ideas are the two-tier goal
hierarchy, explicit candidate selection, versioned world state, and named
termination test.

## Ten-predicate decision vocabulary

HAWK's Decision Agent evaluates two groups of predicates:

| Goal predicates | Plan predicates |
|---|---|
| coherence | feasibility |
| progression | consistency |
| originality | interactivity |
| tension | suspense |
| resonance | cohesion |

The paper represents predicate truth values in `[-1, 1]` and aggregates them
through a differentiable DNF layer adapted from TELLER. This is a useful
evaluation vocabulary, but the transfer from fake-news detection to narrative
selection is a HAWK design move; TELLER does not validate the narrative rubric.

## Memory and traceability

After each chapter, CreAgentive versions the environment state and character
memories. The paper describes memory archives, historical memory, and versioned
character state. It does not define an `EpisodicMemory` schema. Miadi's schema
turns that pattern into a broader durable record with provenance, continuity,
evaluations, and episode lineage.

## Reported prototype observations

HAWK reports, without an independently reproducible evaluation package:

- about 80 minutes for a ten-chapter workflow;
- more than 92% uninterrupted module execution across 50 runs;
- up to five concurrent storylines without observed degradation;
- stronger chapter continuity from Deepseek-V3 in its comparison, while
  Qwen/QwQ-32B and GLM-4-9B were described as stronger at goal and plan
  reasoning.

These observations motivate testing stage-specific model choice. They do not
establish a portable model-routing policy, and the paper does not evaluate the
proposed hybrid router as a system.

## Engineering implications for Miadi

- Keep outline intent, chapter planning, trajectory selection, prose writing,
  and ending judgement as distinct responsibilities.
- Persist rejected candidates or at least their scores when selection matters.
- Record rubric version, model, prompt, and evaluator provenance with scores.
- Pair an LLM ending judgement with deterministic iteration, budget, and
  human-authority gates.
- Re-measure model suitability locally; model releases and workloads change.

## Limits to carry forward

CreAgentive is a preprint proof of concept. The paper does not disclose a
dataset or prompt corpus, human-rating protocol, uncertainty estimates,
complete DNF training details, or a reproducibility artifact. It acknowledges
hallucinations, malformed outputs and tool calls, narrative rule violations,
high-concurrency bottlenecks, and insufficient domain adaptation. Those limits
belong in any design decision that cites its reported performance.

