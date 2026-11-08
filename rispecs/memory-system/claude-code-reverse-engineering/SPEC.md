# Continuing project memory across agents

**State:** proposed behavior, not implemented. **Issue:** jgwill/Miadi#844.

RISE: Reverse Engineering → Intent → Specifications → Exportation. Observations and source pins are in [01-reverse-engineer.md](./01-reverse-engineer.md). The behavioral contracts below are implementation-independent. The companion [integration specification](./02-honcho-integration.spec.md) identifies where they meet existing repositories.

## I: Intent and desired state

A person can resume a project with any supported agent and receive the relevant corrections, current project understanding, unresolved choices, and the evidence they rest on. New work contributes evidence through a shared capture contract even when Claude Code is absent. Honcho can revise its understanding as evidence changes, while people can inspect the original sources and the limits of an inference.

Completion is observable when a fresh non-Claude session retrieves current project memory and contributes a correction with `.claude/` unavailable, and a second runtime retrieves that correction with source attribution.

## Current reality

The home baseline preserves 338 tool-local files with hashes and Git history. The inspected wheel/Honcho path already records and recalls ceremony-based memory. It does not expose project identity, external file revisions, or a proven runtime-independent capture path for this corpus. Honcho already has workspaces. Its wheel client binds to one workspace at configuration time.

The human describes repeated loss of usable context when changing tools. The baseline itself does not measure how often that happens. A proposed advancing pattern is explicit here: captured evidence survives the session, attributed learning survives an agent change, and corrections revise subsequent recall without having to be re-entered for each tool.

## Structural tension

Useful learning is already present in preserved notes and wheel records, while the desired result is continuing, attributable understanding across projects and runtimes. The path preserves those sources and makes project resolution, evidence capture, and scoped recall independent of an individual model's file-writing habits.

## S: How the parts compose

### Evidence and understanding are different

- **Source evidence** records what was actually written or observed, with immutable revision identity and access policy. Git is canonical for the preserved Markdown. The wheel is canonical for its ceremonies, turns, and diary entries.
- **Memory observations** state what an attributed source reports: a correction, preference, decision, reference, or open question. An imported agent summary is not a newly witnessed human utterance.
- **Derived understanding** relates observations, detects conflicts, and proposes explanations. It carries its derivation/source set and an epistemic status. Repetition of an inference does not turn it into a verified fact.
- **Operational authority** stays with maintained policies, repositories, and live service evidence. Retrieved memory is context. It grants neither tool permission nor a new instruction priority.

The implementation maintains these distinctions even if a provider stores several of them in one physical system.

### Components and responsibilities

| Component | Behavior |
|---|---|
| Project resolver | Resolves a stable project identity from registered aliases and authorized session context. Ambiguity is explicit, never routed to a default shared workspace. |
| Evidence capture | Persists permitted source events or artifact revisions independently of Claude's memory-writing decision. Emits durable receipts and retries failed projection. |
| Normalization and learning | Preserves the source type and rationale, extracts candidate observations, relates or revises claims with citations, and records model/extractor provenance. |
| Projection adapter | Sends only approved project evidence to the selected Honcho workspace with deterministic identities and a replay ledger. |
| Recall service | Authorizes project and source reach, retrieves current evidence and bounded derived understanding, and explains fallback or stale state. |
| Runtime adapter | Requests a bounded context pack at session start/resume and task boundaries, captures eligible new work, and exposes delivered-source receipts. No runtime implements a competing canonical memory. |
| Inspection surface | Lets a person inspect evidence, projection state, conflicts, and correction history, and correct or withdraw material subject to access rules. No new UI is required for the first pilot if structured receipts provide this inspection. |

The concrete contracts and P1–P7 recommendations are specified in [02-honcho-integration.spec.md](./02-honcho-integration.spec.md).

### Recall behavior

A context pack identifies the project, requested purpose, effective source reach, source revision set, generation time, and freshness. It returns a compact orientation, relevant corrections with applicability, source links, inferred relationships, and unresolved conflicts within an explicit token budget. Caller-selected budgets are bounded by service policy. Mandatory attribution and freshness metadata are not silently discarded to fit prose.

The response distinguishes `reasoned`, `search-only`, `empty`, `unavailable`, and `projection-pending`. An empty authorized reach returns no memory and makes no provider call. An unavailable provider never causes a query against a larger workspace or another project's cache. Deterministic source search may answer in a clearly labelled degraded mode.

Exact source excerpts are cited as excerpts. A reasoned statement with incomplete inference lineage is labelled as such, not presented as a fully grounded conclusion because nearby search hits were attached.

### Capture behavior

A runtime can capture an explicitly given correction, a recorded decision, a verified task/artifact result, or an authorized session slice. Capture policy selects the permitted evidence classes and audience. It does not ingest every transcript or secret-bearing tool output by default.

The runtime persists the eligible source event first. Extraction of what it means may be asynchronous. An agent's decision not to write a Markdown memory file does not suppress the event. Where instrumentation cannot observe a class of event, the adapter reports that limitation rather than claiming complete memory.

The source actor, observing runtime, and extractor identity remain distinct. Text read back from memory is not recaptured as fresh independent evidence. Corrections can relate to an existing claim and preserve what changed and why.

## Creative Advancement Scenarios

### CAS1: Resume with a different runtime

**User Intent:** Continue one project's work with an agent that has never used Claude Code.

**Current Reality:** The project has admitted source evidence and current projected memory. The new session has no `.claude/` access.

**Natural Progression Steps:**
1. The runtime resolves the registered project and requests authorized context.
2. The service returns a bounded pack containing a relevant correction, its applicability, and source revision.
3. The runtime records which pack was delivered and proceeds under its ordinary instruction and permission rules.

**Achieved Outcome:** Project learning is available across runtimes, with evidence the person can inspect.

**Supporting Features:** Project registry, neutral recall contract, source-backed context packs, runtime delivery receipts.

### CAS2: A new correction continues beyond Claude

**User Intent:** A correction given in a non-Claude session informs later work.

**Current Reality:** The runtime observes an eligible correction under the project's capture policy.

**Natural Progression Steps:**
1. Capture records the correction with actor and source evidence independently of a memory-file write.
2. Learning relates it to the earlier claim and produces a current revision, preserving unresolved contradictions if necessary.
3. Projection completes or remains visibly queued. Another runtime requests the current context.

**Achieved Outcome:** The next session receives the correction and can inspect what it revised.

**Supporting Features:** Durable capture, versioned claims, projection receipts, revision-aware recall.

### CAS3: Two projects remain distinct

**User Intent:** Recall one project's knowledge while keeping another project's private material separate.

**Current Reality:** Projects A and B contain deliberately contradictory, distinctive test facts, and the same agent peer name appears in both.

**Natural Progression Steps:**
1. An A-only identity requests A context and attempts both an ordinary query and a forged B selector.
2. Authorization and workspace routing confine retrieval, provider reasoning, summaries, and caches to A.
3. Explicitly authorized cross-project recall, if enabled later, returns separately attributed results from its named projects only.

**Achieved Outcome:** Useful recall has an observable boundary rather than relying on a project label in prose.

**Supporting Features:** Workspace binding, credential boundaries, scope intersection, negative-control tests.

## Acceptance criteria

These are future executable tests, not tests passed by this documentation change. AC codes identify acceptance criteria.

| Code | Proof required |
|---|---|
| AC1 | A fresh non-Claude session with `.claude/` unreadable retrieves an admitted correction and cites its immutable source revision. |
| AC2 | A correction captured in that session is recalled by a different runtime without any Claude process or memory file write. |
| AC3 | The same authorized snapshot imported twice yields no duplicate logical source revisions, claims, or projected messages. A timeout/retry does not create duplicates. |
| AC4 | A-only credentials cannot query B, even through a forged project/workspace/session ID, shared peer name, summaries, or caches. Empty scope triggers zero provider calls. |
| AC5 | Revising or withdrawing a source removes superseded evidence from current reasoning, including derived summaries. Historical authorized inspection still explains the change. |
| AC6 | Every source excerpt resolves to the recorded bytes. An unsupported inference remains explicitly inferred or uncited, never falsely grounded by adjacent search results. |
| AC7 | During provider outage, capture remains durable and queued, recall labels its fallback, and recovery replays without cross-project routing or duplicates. |
| AC8 | A dated evaluation measures relevant-correction recall, contradiction recognition, source accuracy, forbidden-project leakage, context size, latency, and cost. Pass thresholds and pilot fixtures are set before running it. |

Isolation and retraction are correctness gates, not ranking metrics. A release with forbidden-project leakage does not pass because average relevance improved.

## E: Export and bounded next work

This packet is the implementation handoff. Read the source report, this master, the integration spec, the kin file, and STATUS before changing code. P1–P7 are recommendations, not silently accepted infrastructure decisions. Q1–Q4 name the decisions needed to choose a pilot.

The first implementation should prove one project, one reviewed legacy subset, and capture/recall across two runtimes. Replaying all 338 files is not a prerequisite. A read-only dry-run lists proposed project bindings, normalized observations, sensitive exclusions, unresolved aliases, and planned writes before any import.

Changes to wheel contracts begin in `jgwill/medicine-wheel`; provider capability changes begin in `miadisabelle/mia-honcho`. Runtime capture and delivery belong in their runtime/adapters, with reusable recipes in `jgwill/miadi-orchestration-kit`. Miadi consumes the published contracts and keeps its existing authorization path. No package name, new endpoint, or deployment has been created by this specification.

No originating Chronicle episode was supplied for this request. Export provenance is the two GitHub issues, the pinned home baseline, and the parent/follow-up PDEs. No episode, ceremony, or `episode.yaml` link is invented or mutated to make the export appear more complete.
