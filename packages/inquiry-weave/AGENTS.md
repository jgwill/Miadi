# package `@miadi/inquiry-weave`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- On gaia: `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle`,
  `MIADI_INQUIRY_DIR=/a/src/IAIP/prototypes/artefacts` (the IAIP artefact shelf),
  `MIADI_INQUIRY_GITHUB_REPO=miadisabelle/Etuaptmumk-RSM`, the chronicle wheel on ilex:8040.
- jgwill/Miadi#631: the attention contract (`inquiry-weave-mcp` attention tools).
- jgwill/Miadi#682: reviews in an episode (`attachEpisodeReview`, the episode door).
- jgwill/Miadi#766: `resolveLineage`, `readEpisodeLineage`, `RELATION_LABELS` (`src/lineage-view.ts`),
  lifted from Miadi `app/chronicle/lib/inference.ts` and jgwill/eury `apps/episodes/lib/chronicle.ts`.
  The two copies disagreed on a number two folders claim (Miadi took the first, eury none); the
  package resolves neither and lists `candidates`. `readEpisodeLineage` equals the catalog path on
  all 199 gaia episodes (233 edges) at about 8 ms against 1.3 s.
- jgwill/Miadi#879: `saveResearchArtefact` (`src/research.ts`) and the artefact's `owner`,
  `visibility`, `source`; the Miadi connector's `save_research` calls it.
- jgwill/Miadi#1275: `openToGroup` (`src/shared-files.ts`). `saveResearchArtefact`, `syncArtefact` and
  `landPaths` open what they write to the group. A door that writes there without landing calls it. On gaia
  the group is `miadi-factory`, inherited from the folder (setgid) on the shelf and in the chronicle. Files
  git writes in a merge follow the service's umask (`UMask=0007` in `miadi-connector.user.service`), and
  git's own files follow `core.sharedRepository=group`, set in both checkouts.
- The chronicle→book edge and who owns which half: `packages/AGENTS.md` (jgwill/Miadi#592).
- Registration implements `rispecs/medicine-wheel-registration.spec.md` against the storage
  contract in `jgwill/medicine-wheel:rispecs/inquiry-weave-registration.spec.md`.
- Consumers: the Miadi web app (`app/chronicle`, transpiled), miadisabelle/gmtermux, `passages`,
  `@miadi/musical-composition-to-episode`.
- `rispecs/`: no longer shipped; the code cites it in comments only.

### Development

```bash
pnpm --filter @miadi/inquiry-weave build
pnpm --filter @miadi/inquiry-weave test
```

Tests use temporary roots and a fake `gh` executable. They make no network or
real GitHub calls.

