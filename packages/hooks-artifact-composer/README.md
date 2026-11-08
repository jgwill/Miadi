# @miadi/hooks-artifact-composer

Keep a published page up to date from the events that feed it.

In the Miadi stack, a page made from agent work (a report, a diagram, a dashboard) is usually
a snapshot that ages from the moment it is published. This package turns it into a
subscription. A page declares which canonical hook events feed which of its sections, the
composer recomposes only the sections whose events changed, and every section carries the ids
of the exact events it was composed from.

This is a stub (0.1.0): the contract, an in-memory skeleton and a CLI. Wiring it to live events
comes next, through `@miadi/hooks-gateway`'s stream publisher seam.

Works with:

- `@miadi/hooks-core`: the canonical events and envelopes a page subscribes to.
- `@miadi/hooks-gateway`: the stream the composer will subscribe through.

```bash
npx @miadi/hooks-artifact-composer intent     # the full intent, prose
npx @miadi/hooks-artifact-composer contract   # the shapes, JSON
npx @miadi/hooks-artifact-composer demo       # one compose, idempotency shown
```

## Three rules

1. **Every section keeps its sources.** A section without its `composedFrom` trail is a claim,
   not a record.
2. **Every subscriber is named.** `subscriber` is required: a composition nobody is accountable
   for is not allowed.
3. **No second transport.** It uses what already exists: `hooks-core`'s events and envelopes
   and `hooks-gateway`'s `StreamPublisher`.

Zero runtime dependencies. CommonJS and `.d.ts`, so it installs and runs on a phone.
