# MiaCO Coordination Note — 2026-05-02

Related issues:
- Miadi sync issue: `jgwill/Miadi#283`
- Miadi implementation context: `jgwill/Miadi#281`
- MiaCO upstream anchor: `jgwill/mia-code#45`

## Simplest Recommendation

Do not make Miadi wait for full `tree fanout` or `strand-split`.

Miadi should implement its PDE reader/consume path against the current `meta.json` tree shape and raw MiaCO inquiry artifacts. Miadi owns the synthesis artifacts generated from that foundation.

## MiaCO Owns

- Produce raw inquiry artifacts from the canonical pass:
  `clarify -> formulate-qmd-queries -> qmd-inquiry-decompose`
- Preserve parseable files:
  `pde-clarifications.md`, `pde-qmd-queries.json`, `pde-qmd-queries.md`, `pde-inquiry-enrichment.md`
- Preserve session lineage in `meta.json`: root, parent, children, engine, model, `session_id`.
- Refresh metadata when follow-up commands receive a newer session id or fall back to another engine.
- Provide tests/fixtures proving a downstream reader can parse the raw artifacts and validate lineage without terminal scraping.

## Miadi Owns

- Build `lib/pde/tree-reader.ts` around current `meta.json` and raw MiaCO inquiry artifacts.
- Generate `pde-context-state.json` as the machine-readable synthesis/consume manifest.
- Generate `pde-context-layer.md` as the narrative/ceremony composition layer.
- Keep `app/api/pde/consume` behind that reader.
- Validate session continuity before ceremony composition.
- Store consumed-tree state in Redis only after the reader contract is clear.

## Later Dependencies

- `miaco tree fanout`
- fanout artifact index JSON
- `qmd-inquiry-decompose` strand-split child PDEs
- richer per-child status/exit-code tracking

These should plug into the same reader/consume path later.

## Decision

First shared contract: readable PDE tree + raw inquiry artifacts + hardened lineage.

Miadi's context manifest/layer and future fanout behavior are extensions built on that foundation.
