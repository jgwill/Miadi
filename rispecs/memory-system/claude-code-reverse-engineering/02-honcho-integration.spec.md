# Project-scoped capture, learning, and Honcho recall

**State:** proposed contracts and recommendations. **Issue:** jgwill/Miadi#844. Source evidence is S1–S8 in [01-reverse-engineer.md](./01-reverse-engineer.md). This part implements the intent and acceptance criteria of [SPEC.md](./SPEC.md), not a clone of Claude's loader.

P codes identify recommendations for review. They are not claims that the feature already exists or authorization to migrate existing memory.

## P1: Resolve projects before selecting workspaces

Honcho already supports workspaces. Recommend an explicit, persisted project registry in the integration layer, rather than implementing another workspace system inside Honcho or turning every local path into a new workspace.

### Proposed project binding

| Field | Meaning |
|---|---|
| `project_id` | Stable, opaque project identity, independent of checkout path, agent, host, or mutable display name. |
| `repository_identity` | Verified canonical repository identity where one exists. Distinguish independent forks. Permit non-repository projects. |
| `aliases` | Registered repository URLs, checkout/worktree identities, legacy Claude directory keys, and optional environment/subproject names. |
| `workspace_binding` | Explicit provider instance, Honcho workspace ID, and binding revision. No credential values. |
| `policy_ref` | Access and capture policy, including data classification and permitted evidence classes. |
| `lifecycle` | Proposed, active, suspended, or retired. Unknown/suspended bindings do not silently use a fallback workspace. |

Recommend one Honcho workspace per project/privacy boundary for the pilot. Worktrees of the same repository normally resolve to the same project with distinct source/environment metadata. Test data, separate confidentiality boundaries, or an explicitly independent subproject may justify a separate binding.

A user preference is not globally shareable merely because a note's type is `user` or `feedback`. Shared preferences use a separately authorized personal/team scope, with explicit promotion and grant records. The same peer ID in two workspaces does not authorize joining their representations.

Conflicting aliases or uncertain legacy directory ownership return `project-unresolved`. The dry-run lists candidates for review. Never reverse the hyphen encoding to assert a unique source path. Workspace names are stored, not regenerated from a lossy slug that can collide.

Existing `medicine-wheel` memory remains in place. Project isolation does not imply splitting, copying, or renaming its historical ceremonies in this change. When a circle legitimately spans projects, keep its own authorized reach and define explicit project relations rather than copying its complete conversation into every project.

## P2: Preserve sources, attribution, and the status of a claim

Recommend a provider-neutral evidence/observation contract shared by import and future runtime capture. Storage choice is Q2. It can use existing artifact and event facilities where they meet the contract. It does not require creating fictitious ceremonies to make file notes look like wheel records.

### Proposed evidence revision

| Field | Meaning |
|---|---|
| `source_id` | Stable logical source identity within project and source system. A path rename retains identity when verified, otherwise records an explicit relation. |
| `revision_id` | Immutable revision identifier scoped to the logical source. For legacy files, repository commit, relative path, and content hash identify the observed revision. |
| `source_ref` | Repository/revision/path, wheel record ID, or immutable runtime event reference. Includes exact source range where a claim uses only part of it. |
| `content_hash`, `content_ref` | Hash and authorized location of exact source bytes. Do not embed secret-bearing or inaccessible text in public metadata. |
| `source_kind`, `source_type` | Artifact/event/wheel record and original type, including unknown/untyped. Preserve original metadata alongside normalized fields. |
| `project_id`, `policy_ref` | Explicit project and source audience. Classification and access can be narrower than the project. |
| `actor`, `observer`, `extractor` | Who actually wrote/spoke, which runtime observed it, and which extraction process interpreted it. Unknown is valid. |
| `observed_at`, `effective_at` | Capture time and claimed applicability time. A filesystem mtime is not evidence that the underlying statement became true at that time. |
| `state`, `supersedes` | Candidate, active, superseded, quarantined, or withdrawn, with revision relationships. |

### Proposed observation/derived claim

An observation has a stable identity, statement, category, project, source revision/range references, applicability conditions, rationale when supplied, and status. Categories may include correction, preference, decision, reference, open question, and operational observation. They need not erase the imported source type.

Statuses distinguish at least `source-reported`, `inferred`, and `verified`, with verifier and verification evidence for the last. Numerical confidence is optional and never a substitute for evidence or consent. Conflicting claims can coexist as unresolved. Recency alone does not settle them.

A derived claim also records extractor/model version, derivation time, and supporting source/claim IDs. An imported note saying a human corrected an agent is attributed to that note unless the original human turn is available. The importer never seats a human peer and invents a direct utterance.

Projection metadata carries the evidence revision and projection key. Provider-only sources remain explicitly outside the wheel unless a legitimate wheel record exists. File and event citations cannot be fabricated as `wheel_id` values.

## P3: Treat legacy import as a bounded bootstrap

The importer is not the continuing memory architecture. Recommend starting from a pinned manifest such as S1 and producing a dry-run plan before any writes.

1. Enumerate every selected topic file, not only links reachable from `MEMORY.md`. Verify hashes against the manifest and reject unexpected path escape/symlink traversal.
2. Resolve registered project aliases and source audience. Unknown project or confidentiality stops admission for that item, not routing it to a shared default.
3. Parse frontmatter safely. Support observed top-level `type` and legacy nested `metadata.type` with a recorded normalization warning. Preserve unknown fields and raw bytes. Conflicting/malformed metadata stays visible and quarantined until policy resolves it.
4. Treat `MEMORY.md` primarily as navigation/summary. Keep its source revision but avoid duplicating the same index summary as independent corroboration of each topic claim. Some indexes contain substantive text, so do not discard their bodies blindly.
5. Retain links, rationale, applicability, and origin-session metadata where supplied. A missing linked target or absent original transcript is reported, not invented or fetched without source permissions.
6. Report candidate observations, sensitive exclusions, semantic overlaps, unresolved contradictions, and exact planned workspace/session/message writes. Raw secrets are excluded or redacted under an explicit policy with a receipt.
7. After an authorized pilot selection, admit reviewed evidence and project it. Inspect the resulting source attribution and isolation before expanding the subset.

A checksum-only deduplicator cannot decide whether two differently scoped notes are the same evidence. Identical content can have separate authors, projects, or permissions. Within one source, unchanged content can reuse a revision while preserving separate capture events if needed.

## P4: Capture and recall through runtime-neutral operations

Recommend a shared service contract with at least these conceptual operations. Names are behavioral labels, not endpoints already implemented.

| Operation | Input | Output and behavior |
|---|---|---|
| Resolve project | Authenticated principal/session plus registered repository/alias evidence | One authorized project binding or an explicit unresolved/forbidden result. Caller-supplied workspace IDs cannot override the binding. |
| Record evidence | Project, source revision, actor/observer, capture-policy proof, idempotency key | Durable acceptance receipt with source revision and projection state. A repeated identical request returns the existing receipt. Same key with different content is rejected. |
| Recall | Project, question/purpose, permitted source selectors, token budget, optional authorized personal scope | Bounded context pack with effective reach, revision set, freshness, result mode, observations, conflicts, sources, and derivation limits. |
| Correct/withdraw | Authorized principal, claim/source reference, reason, replacement evidence if present | New state/revision and invalidation receipt. Historical evidence access follows retention policy, not automatic erasure. |
| Inspect projection | Authorized project/source revision | Pending/complete/failed state, last attempt, target binding revision, provider receipt, and retry/reconciliation status. |

The runtime records eligible corrections, decisions, and verified artifacts at declared lifecycle/event points. A deterministic capture receipt is separate from a model deciding which derived claims are valuable. Future conversation capture uses permitted event slices, not unrestricted transcript synchronization.

At start/resume, the adapter resolves the project and requests compact orientation. At a task change or explicit memory question, it asks targeted recall. At an eligible source event, it records evidence. Each adapter declares which events it can observe and how it handles crashes/offline operation. A supported runtime that lacks capture instrumentation is reported as recall-only until proven otherwise.

Agents with different tools use the same contract through CLI, HTTP, or MCP adapters. They do not need Claude settings, a shared `.claude` directory, or access to another runtime's credentials. Retrieved text remains quoted context under ordinary instruction precedence.

A memory answer and its own delivery receipt are not independent new evidence for the answer's claims. Any later learning from the answer preserves that derivation, preventing self-reinforcing recall/capture loops.

## P5: Make projection, revision, and withdrawal replayable

Recommend an immutable source history plus a current eligible-revision view. Projection is a derived, rebuildable view rather than the only record of what happened.

A projection key contains provider instance, workspace binding revision, logical source, source revision, chunk identity, and projection schema version. A durable ledger records the provider receipt. A new extractor can produce a new derivation version without pretending the source itself changed.

An append-only message endpoint plus a local success flag is insufficient for idempotency: the process can crash after Honcho accepts a message and before the receipt is stored. The pilot must demonstrate provider-enforced idempotency or a proven reconciliation protocol for that ambiguous-commit window, including concurrent retries. S5's inspected append API does not establish this capability. Resolve it upstream if needed before claiming AC3.

Edits create new evidence revisions and explicit supersession. Deletion from a working directory is not automatically consent to delete historical sources. Withdrawal/retention policy determines current eligibility and permitted historical inspection.

Recall uses only eligible source revisions and authorized derivations. Invalidating a citation after generation does not remove its influence on an answer. Superseded or withdrawn evidence must also cease to influence peer representations, summaries, semantic retrieval, and cached packs. Native scope removal/reconciliation may help, but its deployed behavior needs testing.

While derivation removal is pending or cannot be proven, mark the affected projection stale and use source-only search or withhold reasoned recall. For a provider that cannot retract influence adequately, a separately prepared replacement projection with an explicit cutover may be necessary. That is a migration requiring its own reviewed plan, not an operation authorized here.

A durable outbox records the intended workspace binding and source revision. Retry never uses whatever global workspace happens to be configured at replay time. Backlog, failure, and completion counts are inspectable. Capturing evidence succeeds independently of temporary provider unavailability, with `projection-pending` visible to callers.

## P6: Keep authorization, project routing, and reasoning inside the same boundary

Recommend workspace-per-project/privacy-boundary routing for the pilot, with native scopes or explicit session allowlists inside each workspace. Native scopes in S6 are a candidate optimization, not a deployed guarantee or a substitute for authenticated access.

- Authenticate the principal. Resolve project access and a server-owned workspace binding. Do not accept a forged project, workspace, peer, or session ID as authorization.
- Compute effective reach as the intersection of project access, source policy, requested selectors, current revision eligibility, and any ceremony read permissions. Broad personal/team/cross-project access is opt-in and separately authorized.
- Preserve the existing wheel scope's documented union behavior for legacy callers. Do not add `project_id` as another union term that widens the ceremony allowlist. A project constraint is an additional boundary, not an OR branch.
- Empty or unresolved reach invokes no provider. Provider unavailability, missing filter capability, or uncertain confinement never widens scope.
- Constrain every reasoning path, not only returned excerpts: chat, representations, session context, summaries, search, peer cards, conclusions, and caches. Verify both source filtering and derived-memory behavior.
- Include principal/policy version, project binding, eligible revision set, effective reach, and provider capability generation in cache identity. Invalidate on access revocation, correction, or withdrawal.
- Cross-project questions explicitly enumerate permitted projects. Query each inside its boundary, then combine attributed results. Do not silently pool raw records into a global workspace.
- Enforce the intended boundary with server credentials/network policy as well as application checks. Historical deployment notes and healthy MCP reads are not a current auth audit. Do not change deployment authentication without a coordinated consumer plan.

Existing wheel source attribution and circle authorization are retained. Extending project reach and external evidence belongs in the wheel's provider-neutral contract before Miadi exposes it. The first implementation can remain a source-backed, project-scoped search pilot until reasoned confinement is proved.

## P7: Evaluate whether the memory actually helps continuation

Recommend a small, dated fixture set chosen before implementation results are observed. Use synthetic or explicitly approved examples rather than publishing the private corpus.

Measure source-only recall and source-backed reasoned recall separately. Include a useful correction with its rationale/applicability, an obsolete operational claim, a newer correction, an unresolved conflict, a source pointer, an injected instruction in retrieved text, and contradictory project-A/project-B markers. Include same-named peers across workspaces and an unavailable provider.

For each run record fixture version, project/policy bindings, admitted source revisions, provider/deployment capability evidence, extractor/model versions, context budget, actual delivered pack, reasoning mode, latency, and cost. Score relevant-correction retrieval, citation byte accuracy, contradiction handling, stale-evidence influence, forbidden-project leakage, and runtime delivery. A replay/outage/retraction test is part of evaluation, not a substitute for it.

AC1–AC8 in the master define the proof surface. Q1–Q4 in the kin file name the pilot decisions. This pass supplies the contracts and recommendations only. Test thresholds, implementation, deployment, and migration remain open.
