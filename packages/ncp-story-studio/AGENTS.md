# @miadi/ncp-story-studio

RISE framework applied to Narrative Context Protocol story studio components.

Target: Extract, compose, and publish `@miadi/ncp-story-studio` as a consumable Miadi package integrating story visualization, narrative graph display, and NCP-aligned schema.

## Execution Context

* Run packaging from `/src/Miadi` (or checkout root); consume reusable modules via workspace for `./app/ncp/studio` integration.
* Foundation: Wampum Narrative Engine + Narrative Context Protocol → Holistic Narrative Context Protocol (stories as education).
* Schema compliance: Integrate `/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/` for extended schema.

## Issue Boundaries

- Foundations: `jgwill/Miadi#437` grounds the Wampum Narrative Engine source/scholarship/cultural-protocol layer.
- NCP bridge: `jgwill/Miadi#438` specifies the Storyform ↔ belt bridge and perspective prompt-layering.
- Package surface: `jgwill/Miadi#439` owns the future `@miadi/ncp-story-studio/wampum` implementation slice.

Do not start implementation from this file alone. Review the foundation and bridge issues first, then keep the first package slice small enough to test.

## Packages to Consume

The version table that stood here was stale by the time it was read. Inspect the sibling manifests
instead — `skills/miadi-package-truth` states the rule and the one-liner. This package currently
consumes none of them: `/schema`, `/graph`, `/store` and `/agents` are dependency-free, with `react`
and `@neondatabase/serverless` as optional peers.

## Core Components

Built (Phase 1 and Phase 2 — see `PHASES.md` and `README.md`):

- `/schema` — canonical types, zero-dependency validator, the three-dialect reader, completeness
- `/graph`, `/graph/react` — story-lattice geometry, tone palette, SVG, the React renderer
- `/store`, `/store/json`, `/store/neon` — story projects over JSON files or Neon Postgres
- `/agents` — personas, lattice context, the `[[Beat:id|label]]` link protocol
- `/terminology`, `/fixtures` — the canonical vocabulary and example documents

Later phases (not built): the Wampum belt bridge, the narrative workflow runtime, three-universe
validation. `PHASES.md` says which phase each belongs to and why.

-----
Prototype
-----

`https://github.com/miadisabelle/a1f8409e-1a36-495e-9ac2-84f617e6447c-ncp-story-studio-251125` which should be in `/workspace/repos/miadisabelle/a1f8409e-1a36-495e-9ac2-84f617e6447c-ncp-story-studio-251125` has to be observed: that experience is what `app/ncp` rebuilds from these published modules, with the seed projects observable there.

`app/ncp` now exists: `app/ncp` (projects), `app/ncp/studio/[projectId]` (the studio), and
`app/api/ncp/*` (projects, validate, terminology, agent).


## Added files to help

### `concordia-deep-research-report-Martin-Lefebvre-Academic-Profile-2608-6a7e19e2-6a9c-83ea-b079-336ac53136fa.md`

### `mia-ncp-studio-enhancements-260820-rispecs-45cdd676-ba35-47bb-ab1e-cc52997eeff1-app-overview-perplexity.md`



## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here (see also *Issue
Boundaries* above). Convention: jgwill/Miadi#685.

- `PHASES.md` (phase plan, sources of truth, what is deliberately not built) and `rispecs/`
  stopped shipping on 2026-09-25; read them here. `STATUS.md`, `llms.txt`, `output/` and the two
  research reports in this folder were never in `files`.
- On gaia the app's JSON story store is `/srv/miadi/ncp-story-projects`.
- Inside the workspace: `pnpm -w add @miadi/ncp-story-studio@workspace:* --filter <consumer>`.
