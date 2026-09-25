# package `@miadi/rispecs-builder`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

## Specification links (was `SPEC-LINKS.md`, shipped until 2026-09-25)

`@miadi/rispecs-builder` is governed by:

- jgwill/Miadi#627
- `rispecs/miadi-rispecs-builder/00-miadi-rispecs-builder-master.spec.md`
- `rispecs/miadi-rispecs-builder/01-cli-and-compilation.spec.md`
- `rispecs/miadi-rispecs-builder/02-mcp-surface.spec.md`

The canonical source is the repository-level `rispecs/` tree. The links were in the published
tarball, but they point into a private repository, so they now live here.

## Moved from the README

### Development

From the Miadi workspace:

```bash
pnpm install
pnpm --filter @miadi/rispecs-builder build
pnpm --filter @miadi/rispecs-builder type-check
pnpm --filter @miadi/rispecs-builder test
```

Issue and RISE contracts: [jgwill/Miadi#627](https://github.com/jgwill/Miadi/issues/627)
and `SPEC-LINKS.md`.

