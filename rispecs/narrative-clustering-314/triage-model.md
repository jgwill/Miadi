# Triage Model — issue #314 narrative clustering

Traceability: jgwill/Miadi#314

## Working thesis

Narrative clustering in Miadi performs **two jobs simultaneously**:
1. **Triage**: decide what needs action, where to route it, and with what urgency/confidence.
2. **Story enrichment**: preserve and evolve Story Forms + Story Beats without losing raw evidence.

The model should work when embeddings are weak or unavailable by prioritizing deterministic metadata first.

## Incremental pipeline (deterministic -> semantic -> review)

1. **Ingest fragments** (webhook payloads, issue/PR updates, push commits, MCP/tool output, PDE artifacts).
2. **Normalize event shape** into a stable local contract.
3. **Deterministic grouping** into provisional buckets (repo/issue/milestone/path/event-type keyed).
4. **Semantic enrichment** (tension/outcome/role/voice/story candidates).
5. **Confidence + noise scoring** with explicit reasons.
6. **Review loop** (agent suggestion + human acceptance/supersede).
7. **Routing** to GitHub issue/milestone/labels and PDE chain.
8. **Promotion** to Story Beat and/or Story Form links.

QMD-aware extension note:
- When local context is insufficient, include QMD inquiry artifacts as optional ingest fragments (for example via `scripts/whispering_inquiry.sh`).

## Normalized event shape (local contract proposal)

> Example uses `jgwill/Miadi` issue context for contract readability. Historical `samples/issues/*.json` fixtures may still include `jgwill/Mia` payloads and should be treated as source examples, not target naming.

```json
{
  "event_id": "github:webhook:250702104207",
  "source": "github_webhook",
  "source_type": "issues",
  "source_action": "opened",
  "captured_at": "2025-07-02T14:58:27.579Z",
  "occurred_at": "2025-07-02T14:42:07.158Z",
  "repository": {
    "owner": "jgwill",
    "name": "Miadi",
    "full_name": "jgwill/Miadi"
  },
  "actor": {
    "login": "jgwill",
    "id": 23141173
  },
  "subject": {
    "kind": "issue",
    "number": 314,
    "title": "narrative clustering",
    "state": "open",
    "labels": [],
    "milestone": null
  },
  "links": {
    "html_url": "https://github.com/jgwill/Miadi/issues/314"
  },
  "raw_payload_ref": {
    "resolver": "redis_key",
    "resolver_key": "github:webhook:250702104207",
    "archive_path": "samples/issues/github:webhook:250702104207.json",
    "content_sha256": "sha256:<payload-hash>"
  },
  "deterministic_features": {
    "event_key": "issues.opened",
    "changed_paths": [],
    "mentions": [],
    "submodule_touched": false
  }
}
```

## Feature extraction model

### 1) Deterministic metadata features (required, first-pass)

- `event_key` (`issues.opened`, `pull_request.merged`, `push`)
- repository + branch + timestamp
- issue/pr numbers + labels + milestone
- actor identity
- changed file paths (for push/pr)
- known refs in text (`#issue`, `PDE`, rispec path hints)
- route/tool family (`narrative-bridge`, `narrative-performance`, `stc`)

### 2) Semantic features (second-pass)

- `tension` (problem pressure)
- `desired_outcome` / `current_reality`
- `intent_role` (build/review/triage/repair/celebrate)
- `narrative_voice_hint` (engineer/ceremony/story emphasis)
- `story_form_candidate`
- `story_beat_candidate`
- `community_collaborator_signal` (potential collaborator/consumer/contributor opportunity)
- `accountability_risk` (consent/provenance/voice ambiguity)
- `uncertainty_signals` (missing context, conflicting evidence)

`community_collaborator_signal` guidance:
- Shape: `{ "source": "<event|text|routing>", "kind": "<consumer|contributor|reviewer>", "reason": "<short evidence-backed rationale>" }`
- Populate only when evidence references collaboration intent (for example: onboarding asks, contribution offers, cross-repo coordination requests).
- Use as a routing hint, not as an auto-promotion trigger; review gates still apply.
- Contract status: guidance-first for this repair pass; add schema validation rules when promotion logic starts consuming this field directly.

## Narrative bucket schema

```json
{
  "bucket_id": "nb_v1_a6d78b6fef7f9a55",
  "bucket_identity": {
    "algorithm": "sha256(repo|event_family|primary_ref|window_start_utc)",
    "window_start_utc": "2026-05-12T00:00:00Z",
    "collision_strategy": "append-seq-2digit"
  },
  "bucket_title": "Issue #314 narrative clustering triage",
  "bucket_kind": "issue-thread",
  "status": "suggested",
  "confidence": 0.86,
  "noise_score": 0.12,
  "noise_reason": [],
  "provenance": {
    "source_type": "github_webhook",
    "source_refs": ["github:webhook:250702104207"],
    "captured_by": "miadi-analyze-narrative-event",
    "captured_at": "2026-05-12T16:00:00Z"
  },
  "consent_context": {
    "consent_status": "unknown",
    "sensitivity_level": "team",
    "usage_boundaries": ["internal_triage_only"]
  },
  "situated_voice": {
    "narrator_position": "agent",
    "perspective_scope": "inferred"
  },
  "review_authority": {
    "required": true,
    "review_roles": ["maintainer"],
    "review_state": "review_needed"
  },
  "deterministic_keys": {
    "repository": "jgwill/Miadi",
    "event_family": "issues",
    "issue_refs": [314],
    "milestone_refs": []
  },
  "semantic_summary": {
    "tension": "fragmented narrative signals across webhook/runtime/spec surfaces",
    "desired_outcome": "traceable triage buckets linked to Story Forms/Beats",
    "story_form_candidate": "Narrative Clustering Upgrade",
    "story_beat_candidate": "Scaffold -> inventory -> model definition"
  },
  "story_candidates": {
    "story_form_candidates": ["Narrative Clustering Upgrade"],
    "story_beat_candidates": ["issues.opened"]
  },
  "routing": {
    "github_labels_add": ["narrative", "triage", "spec"],
    "milestone_target": null,
    "pde_route": "needs-pde-validation",
    "agent_route": ["miadi-analyze-narrative-event", "miadi-create-story-beat"]
  },
  "evidence": [
    {
      "event_id": "github:webhook:250702104207",
      "raw_payload_ref": {
        "resolver": "redis_key",
        "resolver_key": "github:webhook:250702104207",
        "archive_path": "samples/issues/github:webhook:250702104207.json",
        "content_sha256": "sha256:<payload-hash>"
      },
      "extracted_claims": ["issue opened", "title references inventory work"]
    }
  ],
  "story_links": {
    "story_form_ids": [],
    "story_beat_ids": []
  },
  "review": {
    "human_review_state": "review_needed",
    "review_notes": "Confirm PDE mapping and milestone route",
    "review_authority": []
  }
}
```

## Production semantics for identity and evidence fields

- `bucket_id` is generated, not hand-written:
  - base input: `repo|event_family|primary_ref|window_start_utc`
  - hash: `sha256(base_input)` truncated to 16 hex chars
  - format: `nb_v1_<hash16>`
  - collision handling: append `-01`, `-02`, ...
- `raw_payload_ref` is resolver-first:
  - required: `resolver`, `resolver_key`
  - recommended: `archive_path`
  - integrity: `content_sha256`
  - runtime should never assume a local sample path is the source of truth.

## Confidence and noise handling

### Confidence calculation (pragmatic)

`confidence = (metadata_completeness * 0.45) + (rule_match_strength * 0.35) + (semantic_alignment * 0.20)`

Where:
- `metadata_completeness`: required deterministic fields present
- `rule_match_strength`: known route/issue/milestone mapping found
- `semantic_alignment`: similarity with existing approved buckets/forms

### Noise flags

Mark as noisy when any of:
- payload missing key references (issue/pr/repo)
- conflicting milestone/label signals
- giant push payload with low narrative relevance
- uncertain authorship/provenance
- high disagreement between deterministic and semantic inference

## Manual review states

- `raw`: captured only, no cluster suggestion yet
- `suggested`: bucket proposed by deterministic/semantic model
- `review_needed`: low confidence, accountability-sensitive, or cross-issue ambiguity
- `accepted`: human (or delegated trusted reviewer) approved
- `superseded`: replaced by corrected interpretation
- `archived`: historical evidence retained, no active routing

## GitHub label + milestone routing rules

Initial deterministic rules:

- If issue number resolved -> add `bucket.issue_ref` and preserve `issue:<n>` in bucket metadata.
- If milestone present -> route bucket to that milestone family first.
- If event is `issues.opened` + no milestone -> label candidate `needs-triage`.
- If bucket confidence < 0.6 -> set `bucket.review_state=review_needed` and add GitHub label `bucket-review-needed`.
- If bucket links to PDE refs -> add label candidate `pde-linked` and route to PDE chain validation.

Mapping rule:
- Bucket state is canonical for orchestration.
- GitHub labels mirror state (`review_needed -> bucket-review-needed`) but are not the source of truth.

## Relation to Miadi issue/PDE orchestration

Buckets become the bridge between webhook fragments and orchestration:

1. Bucket maps raw events to issue/milestone/PDE references.
2. Accepted bucket triggers or updates Story Beat (`ncp:beat:*`).
3. Repeated accepted buckets on same tension/outcome update Story Form.
4. PDE routes consume bucket evidence so execution history stays traceable to human intent.

## Inquiry prompts for milestone/session and branch/worktree coupling

Use these prompts to evaluate edge-cases before implementation rollout:

1. If an issue is opened directly into a milestone and triggers PDE decomposition plus agent-session launch, which bucket evidence fields are required to keep session intent traceable to the webhook event?
2. When a PR event causes branch checkout/worktree activity, which changed paths and refs must remain in deterministic features so clustering can explain downstream agent actions?
3. Which bucket-to-session links should be persisted so Story Beat promotion preserves branch-level causality (`pull_request.*` -> changed paths -> generated artifacts)?
4. Which inferences require human review before promotion into Story Form updates?

## Storage proposal (incremental, low-risk)

Namespace decision for #314 repair pass:
- Keep bucket storage under `ncp:*` for phase 1 to align with existing narrative bridge keys.

Keep existing keys; add clustered layer without breaking routes:

- `ncp:bucket:{bucket_id}` (hash/json)
- `ncp:buckets:issue:{issue_number}` (list)
- `ncp:buckets:milestone:{milestone_id_or_name}` (list)
- `ncp:bucket:review:queue` (list, canonical queue for `review_needed`)

No replacement of current beat keys required in phase 1.

## Why this works before embeddings are perfect

- Deterministic keys do the initial routing reliably.
- Semantic enrichment is additive, not required for first routing pass.
- Human/agent review makes corrections explicit and auditable.
- Raw evidence remains linked, so narrative interpretation is reversible and accountable.
