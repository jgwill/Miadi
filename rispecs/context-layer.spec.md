# Context Layer
## RISE Specification — Miadi's Consumption of AvaLangStack for Agent-Shared State Across PDE-Tree Orchestration

**Component Purpose**: Name and shape the *single piece of context* every agent in Miadi's orchestration reads and writes as work moves through a PDE tree — so four separate agents can weave one coherent story instead of four disconnected turns.

**Nature of this spec**: **Consumption spec, not greenfield design.** Miadi does not invent the Context Layer — it *composes* it from AvaLangStack packages (`ava-langchainjs` + `ava-langgraphjs`, merging into one library). This document names what Miadi pulls in, how fields align with Miadi's PDE-tree model, and how the merge trajectory consolidates the import surface.

**Status**: 🌱 Scaffold — consumption map named; binding code not yet written.

---

## 🎯 Desired Outcome

A readable document that lets any reader — human or agent — point at one shape and say: *"this is what every node carries, and this is where it comes from."* The typed shared state is provided by AvaLangStack; Miadi is the consumer. Codebase-agnostic per RISE Phase 1–3.

---

## 🌊 Anchor

**GitHub Issue**: [jgwill/workspace#49 — Context Layer v1 — LangGraph-typed state for PDE-tree orchestration (CodeQuest anchor)](https://github.com/jgwill/workspace/issues/49)

That issue carries the eight facets (RISE, rispecs ecosystem, live PDE trees, contrib-f1801807 gaps, mia-qmd corpus-feeders, CodeQuest image, LangGraph-vs-CrewAI differentiator, milestone proposal) and the full source-material trail that seeded this spec.

---

## 📦 Consumption Map — What Miadi Pulls from AvaLangStack

| Miadi Context Layer need | AvaLangStack package | Key exports consumed | Role in Miadi |
|---|---|---|---|
| **Four-direction graph state machine** (EAST→SOUTH→WEST→NORTH, ceremony gate) | `ava-langgraph-inquiry-routing-engine` | `InquiryRoutingState`, `InquiryRoutingGraph`, `createInquiryRoutingStateGraph()`, four directional nodes, `RelationalValidator`, `DispatchFormatter` | PDE-tree fan-out runtime; replaces manual `miaco steer` shell-loop from contrib-f1801807 items 1–2 |
| **Shared narrative state contract** + three-universe synthesis | `ava-langgraph-narrative-intelligence` | `UnifiedNarrativeState`, `StoryBeat`, `CharacterState`, `ThematicThread`, `ThreeUniverseProcessor`, `NarrativeCoherenceEngine`, `NarrativeRedisManager`, `MockRedis`, NCP schema | The typed state every agent reads/writes; Engineer/Ceremony/Story perspectives (matches Miadi's three-universe terminal agent) |
| **Declarative workflow blueprint** + accountability mapping | `ava-langchain-state-machine-spec` | `StateMachineSpec`, `StateSpec`, `TransitionSpec`, `AccountabilityMap`, `validateSpec()`, `generateMermaid()`, `serializeSpecSnakeCase()` | Spec-before-code — Context Layer is specced once, executed by LangGraph, visualized in Mermaid, accountable by design |
| **Relational gating** (ceremony hold, value constraints, Medicine Wheel) | `ava-langchain-relational-intelligence` | `FireKeeper`, `MedicineWheelFilter`, `ValueGate`, `ImportanceUnit`/`ImportanceStore`, `SpiralTracker`, `LiminalBuffer` | Prevents autonomous action on Indigenous/ceremonial content; threads accountability across the PDE tree; what differentiates us from CrewAI |

## 🧵 The Typed State (sketch)

Miadi's Context Layer is not a new type — it is a *composition*:

```
MiadiContextState = {
  // from ava-langgraph-narrative-intelligence
  unifiedNarrative: UnifiedNarrativeState,   // beats, characters, themes, episode
  threeUniverse:    ThreeUniverseAnalysis,   // Engineer / Ceremony / Story

  // from ava-langgraph-inquiry-routing-engine
  inquiryRouting:   InquiryRoutingState,     // pdeId, sessionId, directional status, ceremony_hold

  // from ava-langchain-state-machine-spec
  specReference:    StateMachineSpec,        // the declarative blueprint this run conforms to
  accountability:   AccountabilityMap,       // who holds what at each state

  // Miadi-specific extensions (thin adapters, not reinvention)
  pdeTree:          PdeTreeRef,              // root + children from /src/Miadi/.pde/<ts>--<uuid>/
  ceremonyDirection: "east" | "south" | "west" | "north",
  rispecRefs:       string[],                // active rispec files informing this state
  storyBeat:        StoryBeat                // current beat pulled from unifiedNarrative.beats
}
```

`pdeTree`, `ceremonyDirection`, `rispecRefs`, `storyBeat` are thin Miadi extensions. Everything else is AvaLangStack.

## 🔀 The Merge Trajectory

`ava-langchainjs` and `ava-langgraphjs` will merge into one library. Implication for this spec: imports consolidate, but the **shape** does not change. Miadi should design its adapter seam at the *export surface*, not at the package boundary, so the merge is a transparent refactor.

---

## 🆚 CrewAI Differentiator (answered through consumption)

CrewAI provides role+task sequencing with opaque inter-step memory. AvaLangStack provides **relationally-accountable graph state**: `ceremony_hold`, Four-Directions structure, Medicine Wheel quadrant assessment, Importance Units with accountability decay, three-universe synthesis, consent-gated retrieval. CrewAI ships none of these. By consuming AvaLangStack, Miadi inherits the differentiator — it doesn't have to build it.

---

## 📎 Related

- **Parent PR**: `jgwill/Miadi#240`
- **Source PDE tree**: `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/`
- **Live witness PDEs**: `/a/src/dummass/.pde/2604220902--f1801807-...` + `.../2604221015--fd9e55ee-...`
- **RISE framework**: `/workspace/llms/llms-rise-framework.txt`
- **AvaLangStack sources**:
  - `/workspace/repos/avadisabelle/ava-langchainjs/docs/rispecs/` (relational-intelligence, prompt-decomposition, narrative-tracing, state-machine-spec, 01-inquiry-routing)
  - `/workspace/repos/avadisabelle/ava-langgraphjs/docs/rispecs/` (01-inquiry-routing-engine, narrative-intelligence, prompt-decomposition-engine)
- **Companion**: `./context-layer.kin.md`

---

## ⏭ Next

1. Bind `UnifiedNarrativeState` + `InquiryRoutingState` in a tiny Miadi adapter that reads a live PDE tree (`757ba98d` session) and threads the typed state end-to-end — replacing the manual shell-loop in PR #240.
2. Write the `StateMachineSpec` JSON for "PDE-tree fan-out" and run `validateSpec()` + `generateMermaid()` to produce a reviewable blueprint.
3. Wire `FireKeeper.gateAction()` at the WEST→NORTH transition so ceremony holds are first-class.
4. Revisit this spec once the `ava-langchainjs` + `ava-langgraphjs` merge lands; update imports only, shape stays.
