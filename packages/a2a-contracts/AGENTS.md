# package `@miadi/a2a-contracts`

TypeScript contract types for Miadi-A2A v2 — 16 standardized interfaces modeled on the HAWK hierarchical agent workflow framework (Cheng et al. 2025, arXiv:2507.04067).

## How to Work Here

This package is the shared covenant that lets v2 modules be built independently. Every interface change is a breaking change for downstream consumers. Add new interfaces rather than mutating existing ones. The HAWK layer separation (Workflow → Operator → Agent → Resource) must be preserved in naming and structure.

## The 16 Interfaces

Four layers, four interfaces each:
- **Workflow layer** — top-level orchestration contracts
- **Operator layer** — coordination and routing contracts
- **Agent layer** — task execution contracts
- **Resource layer** — tool/capability access contracts

See `src/index.ts` for the full typed surface.

## Key Decisions

- Grounded in `rispecs/a2a/06-hawk-inspired-next-gen.spec.md` — check there before adding new interface shapes
- A2A v2 is the active direction; A2A v1 (in `rispecs/a2a/` historical material) is reference only
- This package is compile-time only — no runtime logic, no side effects

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Modifying an existing interface shape | Add a new versioned interface instead |
| Adding runtime logic to this package | Types only — move logic to consumer packages |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Spec: `rispecs/a2a/06-hawk-inspired-next-gen.spec.md` (the architectural direction).
- Foundation packet: `foundations/hAWK/README.md` (architecture, CreAgentive evidence,
  translation boundaries, cautions). HAWK is registered in `foundations/source-ledger.yaml` as
  `mas.cheng-2025-hawk`.
- Consumer: the Miadi web app (`app/a2a`), through a `tsconfig.json` path alias to `src/`.
