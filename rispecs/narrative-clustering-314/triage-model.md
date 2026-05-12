# Triage Model — issue #314 narrative clustering

Status: scaffold for cloud-agent completion.

## Working thesis

Narrative clustering should be treated as triage plus story enrichment. Each cluster should answer:

- What happened?
- Why does it matter?
- Which issue, milestone, PDE, Story Form, or agent should receive it?
- What raw evidence supports the interpretation?
- What remains uncertain or requires human review?

## Proposed pipeline

1. Ingest raw event or artifact.
2. Normalize metadata.
3. Extract semantic/narrative features.
4. Assign or propose a Narrative Bucket.
5. Link the bucket to a Story Form and/or Story Beat when appropriate.
6. Route to GitHub issue/milestone/PDE/agent follow-up.
7. Store raw evidence and interpretation separately.

## Story Form / Story Beat relationship

See `story-forms-and-beats-rise.md`.

Narrative Buckets are operational triage units. Story Forms are durable arcs. Story Beats are transitions or events inside those arcs. A bucket may create a new Story Form, attach to an existing one, or remain operational-only if it does not belong in the chronicle.

## Deterministic metadata first

Recommended initial features:

- repo
- issue number / PR number
- labels
- milestone
- actor
- timestamp
- event type
- changed paths
- submodule touched
- route/tool names mentioned
- linked PDE/spec paths

## Semantic features second

Recommended semantic features:

- desired outcome
- current reality
- tension
- implied actor/agent role
- narrative voice
- Story Form candidate
- Story Beat candidate
- decolonized/accountability concerns
- uncertainty/refusal signals

## Review states

- `raw` — captured but not interpreted
- `suggested` — agent proposed a bucket/beat/form
- `review-needed` — confidence low or accountability-sensitive
- `accepted` — human or trusted agent approved
- `superseded` — replaced by a better interpretation
- `archived` — retained for provenance but no active route

## Cloud-agent fill-in requested

Please complete this file with concrete schema examples and ranked implementation recommendations.
