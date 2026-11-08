# v-next Contract Sketch

Refs: jgwill/Miadi#534, jgwill/Miadi#535.

## Proposed new records
- `PlanArtifactManifest` — plan id, version, source provenance, audiences, phase list, artifact refs.
- `PlanValidationReport` — schema result, completeness result, implementation-parity result, warnings.
- `PlanLifecycleState` — raw-intent, drafted, perspective-ready, validation-ready, implementation-requested, implementation-authorized, implemented, published, superseded.
- `PlanVisualArtifactRef` — relative path, media type, generator provenance, prompt hash, intended audience.

## Non-goals
- No LLM prose generation in `@miadi/plan-insight`.
- No direct package publish from lifecycle state alone.
- No direct Chronicle commit or Medicine Wheel write without adapter/runtime authorization.
