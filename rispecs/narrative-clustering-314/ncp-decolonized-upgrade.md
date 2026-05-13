# NCP Decolonized Upgrade — issue #314

Traceability: jgwill/Miadi#314
Status: **Draft** — pending `lib/ncp` initialization and upstream schema inspection in this checkout.

## Scope and boundary

This recommendation targets upstream evolution for:
- `avadisabelle/holisticagnostic-narrative-context-protocol` (vendored at `lib/ncp`)

Boundary stance:
- `lib/ncp` remains **schema authority**.
- Miadi runtime should consume stable local contracts/adapters and should not hide runtime logic in the submodule.
- In this checkout, `lib/ncp` content is not initialized locally; proposals below are draft schema recommendations, not runtime imports.

## Decolonized schema goals (concrete)

Schema evolution should support:
1. plural epistemologies
2. provenance and consent traceability
3. situated voice / narrator position
4. accountable community review authority
5. translation between story systems
6. uncertainty/refusal as first-class fields
7. relational accountability links

## Proposed additive fields (vNext, non-breaking)

Add as optional fields on Story / Story Form / Story Beat / Narrative Context entities.

### 1) provenance block

```json
"provenance": {
  "source_type": "webhook|human_interview|agent_inference|archive",
  "source_refs": ["github:webhook:250702104207"],
  "captured_by": "miadi-analyze-narrative-event",
  "captured_at": "2026-05-12T16:00:00Z",
  "transformation_chain": [
    "raw_event",
    "normalized_event",
    "narrative_bucket",
    "story_beat"
  ]
}
```

### 2) consent context

```json
"consent_context": {
  "consent_status": "granted|restricted|revoked|unknown",
  "sensitivity_level": "public|team|restricted|sacred",
  "usage_boundaries": ["no_training", "no_public_excerpt"],
  "retention_policy": "90d|project_lifetime|manual"
}
```

### 3) situated voice

```json
"situated_voice": {
  "narrator_position": "maintainer|contributor|observer|community_reviewer|agent",
  "perspective_scope": "first_hand|second_hand|inferred",
  "voice_notes": "Interpretation derived from webhook + issue text"
}
```

### 4) plural knowledge systems

```json
"knowledge_system_refs": [
  {
    "system": "software_delivery",
    "role": "primary"
  },
  {
    "system": "ceremonial_relational_accountability",
    "role": "co-equal"
  }
]
```

### 5) translation between story systems

```json
"translation": {
  "source_framework": "github_event_model",
  "target_framework": "ncp_storybeat",
  "mapping_notes": "issues.opened -> inciting_incident",
  "losses_or_distortions": ["intent confidence inferred, not explicit"]
}
```

### 6) review authority

```json
"review_authority": {
  "required": true,
  "review_roles": ["maintainer", "community_reviewer"],
  "review_state": "review_needed|accepted|superseded",
  "review_log_refs": ["review:bucket:nb_2026..."]
}
```

### 7) uncertainty + refusal

```json
"uncertainty": {
  "confidence": 0.63,
  "unknowns": ["milestone intent not explicit"],
  "contradictions": []
},
"refusal": {
  "refused": false,
  "reason": null,
  "safe_alternative": null
}
```

### 8) relational accountability

```json
"accountability_links": [
  {
    "relation": "affects",
    "target": "issue#314",
    "responsibility": "triage validation"
  },
  {
    "relation": "depends_on_review_from",
    "target": "maintainer",
    "responsibility": "accept/supersede narrative interpretation"
  }
]
```

## Migration notes

### Compatibility strategy

- Introduce fields as optional (`additionalProperties` allowed where needed).
- Preserve current required fields for existing NCP objects.
- Version with additive `schema_version` bump (e.g., `1.x -> 1.x+decolonized`) before any required-field promotion.

### Suggested migration phases

1. **Phase A**: add optional fields + validators + examples.
2. **Phase B**: emit warnings when high-sensitivity records miss `consent_context`.
3. **Phase C**: require select fields for designated narrative classes (e.g., community-bound records).

## Compatibility risks

1. **Strict validators** may reject unknown fields in downstream consumers.
   - Mitigation: update validators first; release migration guide and fixture set.
2. **Field duplication** with local runtime metadata could diverge.
   - Mitigation: designate NCP canonical names and map from local adapter.
3. **Over-collection risk** (capturing sensitive context by default).
   - Mitigation: default conservative values (`unknown`, `restricted`, `review_needed`).

## Validation ideas (upstream)

- JSON Schema examples for each new block (pass/fail fixtures).
- Lint rule: if `sensitivity_level` is `restricted|sacred`, `review_authority.required` must be true.
- Lint rule: `provenance.source_refs` required when record is derived (`source_type=agent_inference`).
- Lint rule: if `refusal.refused=true`, generated narrative summary fields must be empty/redacted.

## What should remain outside runtime imports

Keep outside submodule runtime imports:
- Miadi-specific routing decisions (GitHub labels/milestone assignment/PDE actions)
- Redis key naming (`ncp:beats:*`, `ncp:bucket:*`)
- provider/tool selection logic (`miadi-*` MCP tool calls)
- UI rendering preferences and Chronicle presentation choices

These should live in Miadi adapters/runtime code, using NCP as schema contract—not executable runtime policy.

## Draft upstream PR recommendation (pending schema inspection)

Precondition before opening upstream PR:
1. Initialize `lib/ncp` submodule content in the working tree.
2. Inspect current upstream schema field names and validation patterns.
3. Reconcile naming differences before proposing additive fields below.
4. Compare framing with creative-orientation guidance (for example `__llms` narrative guidance files in submodule scope) before final wording, so "decolonized" remains future-constructive rather than only deficit-framed.

Proposed upstream PR set:
1. Add `provenance`, `consent_context`, `situated_voice`, `knowledge_system_refs`, `translation`, `review_authority`, `uncertainty`, `refusal`, `accountability_links` as optional schema blocks.
2. Add example documents (minimal + full decolonized examples).
3. Add validator fixtures and migration notes.
4. Publish compatibility matrix for consumers that still expect legacy-only fields.

## Miadi local impact summary

- Near-term: map existing narrative buckets/beats into these fields through adapter code; do not bind runtime directly to submodule internals.
- Medium-term: adopt shared contract package or generated schema types consumed by both TS and Python parity routes.
- Long-term: enforce accountability fields for sensitive/community-bound narrative artifacts.
