# Issue Execution Map

- Parent: jgwill/Miadi#532
- Extraction: jgwill/Miadi#533
- Schema: jgwill/Miadi#534
- Workflow: jgwill/Miadi#535
- Visualization: jgwill/Miadi#536
- Release gate: jgwill/Miadi#537

## Path mapping
- `src/types.ts` — contracts for manifests/lifecycle states.
- `src/prepare.ts` or new `src/validate.ts` — validation helpers.
- `src/cli.ts` / `src/bin.ts` — validate/update command path if adopted.
- `test/*.test.ts` — fail-closed schema, lifecycle state, artifact-ref tests.
- `rispecs/` — RISE spec for relational development lifecycle.
- `research/episode-294-plan-f3/` — source extraction and review artifacts.
