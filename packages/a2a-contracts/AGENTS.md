# package `@miadi/a2a-contracts`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685. How to work in this package: `CLAUDE.md`.

- Spec: `rispecs/a2a/06-hawk-inspired-next-gen.spec.md` (the architectural direction).
- Foundation packet: `foundations/hAWK/README.md` (architecture, CreAgentive evidence,
  translation boundaries, cautions). HAWK is registered in `foundations/source-ledger.yaml` as
  `mas.cheng-2025-hawk`.
- Consumer: the Miadi web app (`app/a2a`), through a `tsconfig.json` path alias to `src/`.
