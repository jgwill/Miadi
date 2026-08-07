# @miadi/hooks-artifact-composer

**The audience subscribes to the page, not the other way around.**

Stub 0.1.0 — the contract, an honest in-memory skeleton, and a CLI. The
wiring (a `StreamPublisher` on `@miadi/hooks-gateway`'s fan-out seam)
follows in the wake-not-build wave.

```bash
npx @miadi/hooks-artifact-composer intent     # the full intent, prose
npx @miadi/hooks-artifact-composer contract   # the shapes, JSON
npx @miadi/hooks-artifact-composer demo       # one compose, idempotency shown
```

## What it is

An artifact today is a snapshot: composed, published, aging from the moment
it lands. This package makes an artifact a **subscription** — a page
declares which canonical events feed which of its sections; the composer
recomposes only what changed; the page republishes carrying, in every
section, the ids of the exact envelopes it was composed from.

Three laws, from the episodes that bore it:

1. **Stewardship** (`miadichronicle://311` — écoute factorisation
   logiciels): every input and output tracked; a section without its
   `composedFrom` trail is a claim, not a record.
2. **Named relations** (`miadichronicle://090` — Networking Ceremonies,
   branch `2-1-miadi-hooks-pub-sub`): every subscriber is a named relation
   with obligations — `subscriber` is required, because an unattributed
   composition is a wiretap wearing a page's clothes.
3. **Wake, not build**: it plugs into seams that already exist —
   hooks-core's canonical events and envelopes, hooks-gateway's
   `StreamPublisher`, the first-witness ledger. No second transport, no
   second truth.

## First audience

The ceremony-event-architecture visualization (2026-08-05), composed by
hand the day this stub was named — the page this package exists to make
self-composing.

Zero runtime dependencies. CJS + `.d.ts`. What a phone can install, a phone
can run.
