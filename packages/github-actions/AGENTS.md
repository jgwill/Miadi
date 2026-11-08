# package `@miadi/github-actions`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Replaces hand-written GitHub calls in `app/api/pde/milestone-chain/route.ts` (milestone GET)
  and `lib/github-reactions-store.ts` (`githubFetch`, `githubList`, Link pagination up to 10
  pages). Not yet wired in.
- Consumer planned: Asterion (`miadisabelle/asterion`, `app/`) installs it from npm to create
  sub-issues.
- Sub-issue endpoints take the child's numeric `id`, not its `number`.
