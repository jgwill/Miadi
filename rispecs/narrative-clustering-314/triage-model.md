# Triage Model — issue #314 narrative clustering

Traceability: jgwill/Miadi#314

## Working thesis

Narrative clustering in Miadi should do **two jobs at once**:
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

## Normalized event shape (local contract proposal)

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
    "name": "Mia",
    "full_name": "jgwill/Mia"
  },
  "actor": {
    "login": "jgwill",
    "id": "23141173"
  },
  "subject": {
    "kind": "issue",
    "number": 27,
    "title": "OpenAPI Specifications inventory",
    "state": "open",
    "labels": [],
    "milestone": null
  },
  "links": {
    "html_url": "https://github.com/jgwill/Mia/issues/27"
  },
  "raw_payload_ref": {
    "sample_path": "/home/runner/work/Miadi/Miadi/samples/issues/github:webhook:250702104207.json"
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
- `accountability_risk` (consent/provenance/voice ambiguity)
- `uncertainty_signals` (missing context, conflicting evidence)

## Narrative bucket schema

```json
{
  "bucket_id": "nb_2026-05-12_jgwill_miadi_issues_opened_314",
  "bucket_title": "Issue #314 narrative clustering triage",
  "bucket_kind": "issue-thread",
  "status": "suggested",
  "confidence": 0.86,
  "noise_score": 0.12,
  "noise_reason": [],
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
  "routing": {
    "github_labels_add": ["narrative", "triage", "spec"],
    "milestone_target": null,
    "pde_route": "needs-pde-validation",
    "agent_route": ["miadi-analyze-narrative-event", "miadi-create-story-beat"]
  },
  "evidence": [
    {
      "event_id": "github:webhook:250702104207",
      "raw_payload_ref": "samples/issues/github:webhook:250702104207.json",
      "extracted_claims": ["issue opened", "title references inventory work"]
    }
  ],
  "story_links": {
    "story_form_ids": [],
    "story_beat_ids": []
  },
  "review": {
    "human_review_state": "review-needed",
    "review_notes": "Confirm PDE mapping and milestone route",
    "review_authority": []
  }
}
```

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
- `review-needed`: low confidence, accountability-sensitive, or cross-issue ambiguity
- `accepted`: human (or delegated trusted reviewer) approved
- `superseded`: replaced by corrected interpretation
- `archived`: historical evidence retained, no active routing

## GitHub label + milestone routing rules

Initial deterministic rules:

- If issue number resolved -> add `bucket.issue_ref` and preserve `issue:<n>` in bucket metadata.
- If milestone present -> route bucket to that milestone family first.
- If event is `issues.opened` + no milestone -> label candidate `needs-triage`.
- If bucket confidence < 0.6 -> label candidate `review-needed`.
- If bucket links to PDE refs -> add label candidate `pde-linked` and route to PDE chain validation.

## Relation to Miadi issue/PDE orchestration

Buckets become the bridge between webhook fragments and orchestration:

1. Bucket maps raw events to issue/milestone/PDE references.
2. Accepted bucket triggers or updates Story Beat (`ncp:beat:*`).
3. Repeated accepted buckets on same tension/outcome update Story Form.
4. PDE routes consume bucket evidence so execution history stays traceable to human intent.

## Storage proposal (incremental, low-risk)

Keep existing keys; add clustered layer without breaking routes:

- `ncp:bucket:{bucket_id}` (hash/json)
- `ncp:buckets:issue:{issue_number}` (list)
- `ncp:buckets:milestone:{milestone_id_or_name}` (list)
- `ncp:bucket:review:queue` (list)

No replacement of current beat keys required in phase 1.

## Why this works before embeddings are perfect

- Deterministic keys do the initial routing reliably.
- Semantic enrichment is additive, not required for first routing pass.
- Human/agent review makes corrections explicit and auditable.
- Raw evidence remains linked, so narrative interpretation is reversible and accountable.
