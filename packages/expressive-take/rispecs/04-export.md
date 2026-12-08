# Export — taking up the expressive receipt

## Development export

Implement the schema, validator, five-state lifecycle, deterministic event
builder and replay described in [`SPEC.md`](./SPEC.md). The public surface is
additive. A host creates the receipt before capture, supplies measured channel
facts after capture, and links a human-chosen composition and timeline guide.

Verification runs from the monorepo root:

```bash
pnpm install --lockfile-only
pnpm --filter @miadi/expressive-take build
pnpm --filter @miadi/expressive-take test
```

No recording driver, filesystem store, network client, composition editor or
timeline editor belongs in this package.

## Field-practice export

The companion practice lives at
`rise://jgwill/miadi-orchestration-kit/rispecs/episode-120-expressive-score-pilot/SPEC.md`.
It supplies device profiles, consent/custody keepers and the human gates. It
consumes this package only to shape and replay receipts.

## Episode export

The pilot is remembered by jgwill/miadi-orchestration-kit#157 and
miadi-chronicle://120. Episode 044 grounds claim classes and transition design.
Episode 257 is the user-named creative lineage. A newer episode identity remains
held until observed.

Publication, package release, raw-media export and episode mutation are outside
this export.
