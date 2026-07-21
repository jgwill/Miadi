# Story Forms + Story Beats Enrichment Spec — issue #314

Traceability: jgwill/Miadi#314

## RISE frame

### Result

Miadi can transform webhook fragments, GitHub issue/push events, agent reports, PDE artifacts, and chronicle materials into narrative clusters that are useful for triage and also enrich Story Forms + Story Beats.

### Insight

The current narrative work is not only a reporting layer. It is a sensemaking layer. A webhook event can be an operational fact, a triage signal, a story beat, and evidence inside a longer Story Form at the same time.

### Structure

Narrative clustering should produce two linked outputs:

1. Operational triage bucket
   - What needs attention?
   - Which issue/milestone/PDE/agent should receive it?
   - What confidence/noise state applies?

2. Story enrichment artifact
   - What Story Form is emerging?
   - What Story Beat just happened?
   - Which voice, provenance, consent, and review boundaries apply?

### Experience

The agent reviewing #314 should read the existing narrative routes and specs as early attempts at Miadi telling herself what is happening. The improvement should make that self-reflection more structured, accountable, and refactorable.

## Proposed vocabulary

### Story Form

A durable narrative arc that groups related events, issues, commits, PDEs, and agent interventions around a purpose/tension.

Candidate fields:

- `id`
- `title`
- `purpose`
- `current_reality`
- `desired_outcome`
- `tension`
- `primary_issue_refs`
- `milestone_refs`
- `pde_refs`
- `voices`
- `provenance`
- `review_status`
- `decolonized_context`

### Story Beat

A time-bound event or transition inside a Story Form.

Candidate fields:

- `id`
- `story_form_id`
- `timestamp`
- `source_event_refs`
- `beat_type`
- `summary`
- `evidence`
- `agent_interpretation`
- `human_review_state`
- `next_routes`
- `uncertainties`

### Narrative Bucket

A triage grouping that may become, update, or attach to a Story Form.

Candidate fields:

- `bucket_id`
- `bucket_title`
- `bucket_kind`
- `issue_refs`
- `source_events`
- `semantic_features`
- `metadata_features`
- `confidence`
- `noise_reason`
- `recommended_route`
- `story_form_links`
- `story_beat_links`

## Minimum viable mechanism

1. Normalize incoming GitHub/webhook/agent events.
2. Extract deterministic metadata first: repo, issue, labels, milestone, paths, actor, timestamp, event type.
3. Extract narrative features second: tension, outcome, role, voice, affected Story Form, possible Story Beat.
4. Cluster by issue/milestone/path/topic before embedding-based clustering.
5. Create reviewable narrative buckets with raw evidence links.
6. Promote reviewed buckets into Story Forms / Story Beats.
7. Let Miadi route next actions to issues, PDEs, agents, or upstream schema recommendations.

## Relationship to Miadi Chronicle skills

Miadi Chronicle work suggests that narrative artifacts should carry:

- a durable archive location
- enough context for future audio/visual retelling
- revision notes that distinguish raw event from interpreted story
- a chain from artifact -> beat -> episode -> issue/PDE

For #314, the cloud agent should treat Miadi Chronicle not as a separate creative layer, but as a proving ground for Story Forms + Story Beats.

## Acceptance criteria for the #314 recommendation

- Identifies current narrative mechanisms and historical attempts.
- Proposes fields for Story Forms, Story Beats, and Narrative Buckets.
- Shows how webhook-derived fragments become triage artifacts.
- Explains how triage artifacts become chronicle-ready narrative memory.
- Gives an upstream-ready NCP upgrade path that supports decolonized story/accountability fields.
- Keeps runtime, product routing, and upstream schema authority clearly separated.
