# RISE Specification: three decomposition lineages, and the phases that bring them into one

## Status: 📋 PROPOSED · Issue: jgwill/Miadi#1081

Phases 2 and 3 of the milestone. Nothing here is built in Phase 1. `04-pde-reading-packages` is Phase 1.

## R — Reverse Engineering

### The three lineages (read 2026-11-22)

| lineage | where | what it does | used by |
|---|---|---|---|
| **IAIP prompt-decomposer** | `/opt/iaip/app/prompt-decomposer`, `/opt/iaip/lib/pde/` | The first decomposer. One LLM call from a web form, the result stored in Redis (`pde::<namespace>::meta/prompt/result`), shown as a compass and four cards | IAIP's own app |
| **miaco** (`mia-co`) | jgwill/mia-code `miaco/src/` (13,292 lines in 0.20.14) | The CLI every agent uses. Nine engines, three strategies (`standard`, `iterative-refinement`, `adversarial-consensus`), nested PDE trees with `meta.json` lineage, `steer`, `continue`, `clarify`, `pde-to-st`, `qmd-inquiry-decompose`, `executor prepare`, `stc`, `memory resolve/settle/apply`, and from jgwill/mia-code#99 `decompose settle` | agents in every seat, `.github-hooks/handlers/milestone_*`, `lib/pde/steer-runner.ts` |
| **`@medicine-wheel/prompt-decomposition`** | jgwill/medicine-wheel `src/prompt-decomposition/` (0.27.16) | A heuristic decomposer with no model (`MedicineWheelDecomposer`: keyword classification by direction, inferred dependencies, ceremony-aware action stacking), a `RelationalEnricher` over `relational-query`, `.pde/` storage. Its lineage line: mcp-pde → ava-langchain-prompt-decomposition → @medicine-wheel/prompt-decomposition | nothing in jgwill/Miadi imports it |

All three share one result shape (`primary`, `secondary`, `context`, `outputs`, `directions`, `actionStack`, `ambiguities`) and one direction vocabulary (`decomposition` in `@medicine-wheel/ontology-core`).

### Factory consumers of miaco today

- The milestone decomposition chain: `.github-hooks/handlers/milestone_chain_helpers.sh` runs `miaco decompose run` and `miaco memory resolve` from a GitHub milestone, `milestone_routing.mjs` routes open items to author, circle or agent (jgwill/Miadi#770), `app/api/pde/milestone-chain` keeps chain state in Redis with a Postgres shadow (`lib/pde-neon.ts`). Its capability row is at stage prototype.
- `lib/pde/steer-runner.ts` shells to `miaco steer` from the workbench (jgwill/Miadi#286).
- Every agent seat, through the skill `pde-vessel-ceremony` (jgwill/miadi-orchestration-kit `skills/pde-vessel-ceremony`, carried by its server plugin).

### What works and stays

miaco's file contract (`.pde/<yymmddHHmm>--<uuid>/`, `meta.json`, `pde-<uuid>.{json,md}`, nested children, `steers/`, `settlements/`) is what every reader and the chronicle already hold. Every phase keeps it readable.

## I — Intent

**Primary intent.** One decomposition stream that the factory imports as packages, that the CLI is a thin shell over, and that eventually lives in the medicine wheel beside the ontology it sorts by, so the wheel's own decomposer is the one people use.

**Structural tension.** The working decomposer is a private CLI whose logic no surface can import, and the wheel's decomposer, which every surface could import, is a heuristic nobody calls.

## S — Specification

### Phase 2 — miaco's logic becomes importable in `packages/`

1. **Service layer into `@miadi/pde-core`** (`04` §Phase 2): `./fs` subpath with the fs-store, tree reader, steers and settlements readers. The app's `lib/pde/*` re-exports, then importers move.
2. **miaco's engine-neutral core into a package.** The pure parts of miaco move into `packages/` as an ESM library the CLI depends on: the result schema and normalizer (`decompose.ts` `normalizeResult`, `decomposition-schema.ts`), the markdown renderer, the PDE folder contract (`pde-metadata.ts`, `storage.ts`), the strategies (`strategies/`), settle and memory apply (pure functions). Engine adapters (`engine.ts`, which spawns CLIs) stay with the CLI. Proposed name: `@miadi/pde-engine` (D3, Guillaume). Its development home is decided with it: jgwill/Miadi `packages/` beside its consumers, with jgwill/mia-code keeping the CLI, is the recommendation, because the factory's surfaces import it and the release path for `@miadi/*` already exists here.
3. **The CLI becomes a shell.** `mia-co` depends on the package; its commands parse arguments, call the package, and spawn engines. `miaco --version` and every command and file stay the same.
4. **The milestone chain becomes a consumer.** The hook handlers call the package through a small node entry instead of parsing CLI output, and `app/api/pde/milestone-chain` reads chain state and PDE folders through `@miadi/pde-core/fs`.

### Phase 3 — consolidation in the medicine wheel

1. An issue in jgwill/medicine-wheel first (`skills/medicine-wheel-upstream-delivery`).
2. `@medicine-wheel/prompt-decomposition` gains the model-backed path beside its heuristic one: the result schema and normalizer, the folder contract, strategies and settle, carried from the Phase 2 package. The heuristic decomposer stays as the offline path. The wheel never imports `@miadi/*`: the code moves into the wheel, and Miadi's package re-exports it, as the wheel's rule requires.
3. The direction vocabulary a record is sorted by is the wheel's to name (jgwill/medicine-wheel#113, `04` D1).
4. `@miadi/pde-engine` becomes a re-export, then is deprecated after one minor.

### What a phase owes the next

Each phase ends with: the capability row updated (`.miadi/capabilities.jsonl`), `skills/miadi-pde-lineage` revised, the milestone's decomposition settled again and committed with the issue reference, and `STATUS.md` here updated.

## E — Exportation

- Phase 2 opens with its own issue in jgwill/Miadi and one in jgwill/mia-code, each citing jgwill/Miadi#1081.
- Phase 3 opens with an issue in jgwill/medicine-wheel.
- D3 (package name and home) is asked once, with the recommendation above, when Phase 2 opens.

## Related

- `04-pde-reading-packages.rispec.md` (Phase 1), `06-pde-observing-seat.rispec.md`
- `03-miaco-upgrade-requirements.rispec.md` (`--on-complete`, `milestone create`, `issue sync`)
- jgwill/Miadi#770, jgwill/Miadi#286, jgwill/mia-code#99, jgwill/medicine-wheel#113
- jgwill/mia-code `rispecs/miaco/epistemological-compaction/04` (the contract the milestone chain builds against)
