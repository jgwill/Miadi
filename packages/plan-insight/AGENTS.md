# package `@miadi/plan-insight`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- `TDD-EVIDENCE.md` records the red/green sequence for each 0.1.0 behaviour.
- `./reading`, `./answer` and `./rooms` (0.4.0) serve a page where a person answers a plan: jgwill/Miadi#1512, spec `rispecs/plan-room/`. Consumers: `@miadi/plan-ui` in a browser, `lib/plan-room-server.ts` and the plugin `miette-plan-insight` 0.2.0 on a host.
- The Next.js route `app/api/session/plan-insight` is a future consumer, not this package's
  transport. Consumer today: miadisabelle/gmtermux.
- `rispecs/` (no longer shipped): `plan-perspective-registration.spec.md`,
  `episode-128-next-cycle.spec.md` and the package's RISE pair. The code cites them in comments
  only.
- Episode 128 fixtures: `miadi-chronicle/2026-07-13-episode-128-gmtermux-cloudflare-r2-jerry-miette-plan-insight`
  supplied every fixture value in `test/run.test.ts` verbatim (credit Jerry, G.Music, and
  Salix; the live Salix→Chronicle contribution lane).

## Moved from the README

### Who writes a reading, and who carries it

Miette writes `plans/miette_perspective.md` in her own seat, opened by the plugin
`miette-plan-insight` (jgwill/miadi-orchestration-kit, `claude/` and `hermes-agent/`), which then
runs `plan-insight-register`. This package carries the file to the medicine wheel and never writes
prose. The shell scripts that came before both, in jgwill/binscripts, are not used and are not a
reference for either (Guillaume, 2026-12-31). `git log -- packages/plan-insight/PROVENANCE.md`
holds their history.


The three-spec workstream is anchored by `jgwill/Miadi#483`:

- [`rispecs/plan-perspective-registration.spec.md`](rispecs/plan-perspective-registration.spec.md)
- `jgwill/medicine-wheel:rispecs/plan-insight-perspective-registration.spec.md`
- `miadisabelle/forgewright:rispecs/10-plan-perspective-visibility.spec.md`


### Episode 128 next cycle

Episode 128 adds evidence for the package's outer lifecycle: two distinct agent sessions, a durable-worker need, independent producer/permission states, partial external outcomes, and the first live Salix-to-Chronicle contribution lane.

The focused implementation-and-publication recommendation is in [`rispecs/episode-128-next-cycle.spec.md`](rispecs/episode-128-next-cycle.spec.md). It preserves this package as a pure provider-neutral contract; filesystem drops, Herdr, Telegram, R2, Chronicle commits, and credentials remain adapter/runtime responsibilities.

### Delivered in 0.3.0 (`jgwill/Miadi#485`, anchor `jgwill/Miadi#484`)

The spec targeted `0.2.0`, but `0.2.0` shipped the PerspectiveRecord/carriage slice first; these contracts therefore land as `0.3.0`, in `src/run.ts`:

- `RunManifest` (`miadi.plan-insight.run/v1`) + `validateRunManifest` — source and producer identity kept distinct, source-bytes and stored-artifact hashes carried separately, declared side effects, fail-closed schema/version errors.
- Four independent state axes — `producer_phase`, `plan_permission` (type shared with `@miadi/hooks-core`), `review_delivery`, `implementation_authorization`. `runManifestAuthorizesImplementation` is the only reading of authorization; Episode 128's real end state (`completed` + `requested`) authorizes nothing.
- Typed partial artifact outcomes — perspective `verified` while chart/trace stay `unverified` is the Episode 128 fixture, not an edge case.
- `mapLegacyExitPlanRun` — Episode 128's `miette.exit-plan-run/v1` fails direct validation with a schema/version error and enters only through this mapper, which retains the original manifest hash as evidence and surfaces the `launch_argv_redacted` decision as a warning.
- `ContributionReceipt` + validator + `mergeContributionReceipts` — the live Salix→Chronicle lane, typed: contributor, relationship, drop state (`draft/ready/superseded/witnessed`), artifact hash/bytes, witness commit. The package validates receipts; it never writes or commits Chronicle files.

Credit: Jerry (G.Music) and Salix, whose Episode 128 cycle — chronicled in `miadi-chronicle/2026-07-13-episode-128-gmtermux-cloudflare-r2-jerry-miette-plan-insight` — supplied every fixture value in `test/run.test.ts` verbatim.


### Development

```bash
npm test
npm run type-check
npm run build
npm pack --dry-run
```

`TDD-EVIDENCE.md` records the red/green sequence used for each 0.1.0 behavior.
