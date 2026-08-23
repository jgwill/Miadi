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

| Package | Version | Purpose |
|---------|---------|---------|
| `@miadi/episodic-memory-schema` | 0.1.1 | Episodic memory types & JSON Schema for narrative state |
| `@miadi/a2a-contracts` | 0.1.1 | HAWK-inspired A2A v2 contract types |
| `@miadi/tide` | 0.1.4 | Typed client for ironsilk tide runtime |
| `@miadi/tide-contract` | 0.1.3 | Schema-first Tide API contract |
| `@miadi/hooks-core` | 0.3.0 | Hook taxonomy, event envelope, validators |

Workspace resolution: pnpm monorepo at `/a/src/Miadi-18/packages/`.

## Core Components

**To Extract & Publish:**
- Story NCP Display (graph rendering)
- Narrative visualization components
- Schema bridging (NCP ↔ Wampum Narrative Engine)
- Editor-operator surface integration

**Sub-packages (future):**
- `@miadi/ncp-story-studio/graph` - Story graph visualization
- `@miadi/ncp-story-studio/schema` - NCP + Wampum schema definitions
- `@miadi/ncp-story-studio/editor` - Editor operator surface

-----
Prototype
-----

`https://github.com/miadisabelle/a1f8409e-1a36-495e-9ac2-84f617e6447c-ncp-story-studio-251125` which should be in `/workspace/repos/miadisabelle/a1f8409e-1a36-495e-9ac2-84f617e6447c-ncp-story-studio-251125` has to be observed as the experience in there really was interesting and has sort of influenced the `../../app/ncp` but we never get somewhere in this app


## Added files to help

### `concordia-deep-research-report-Martin-Lefebvre-Academic-Profile-2608-6a7e19e2-6a9c-83ea-b079-336ac53136fa.md`

### `mia-ncp-studio-enhancements-260820-rispecs-45cdd676-ba35-47bb-ab1e-cc52997eeff1-app-overview-perplexity.md`


