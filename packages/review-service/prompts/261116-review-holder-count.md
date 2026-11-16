# A review's page says it is held when an episode the page cannot name holds it

Ref: jgwill/Miadi#1032 · 2026-11-16. This is an implementation request for v0. One condition on the review page changes. Nothing else does.

## Context

The review page asks the Miadi front which episodes hold the review: `referenceResolver("miadi-review:<id>")` in `app/review/[id]/page.tsx`, which calls `GET <MIADI_PUBLIC_URL>/api/chronicle/resolve?uri=miadi-review:<id>` with no sign-in. The front answers `holders` with only the episodes a visitor may read. An episode shared with the community is never named to a visitor, so its holder is left out.

Measured on 2026-11-16 for review `4c59843a-6d11-4f79-9d84-e31aacac4fc8`: Episode 120 holds it and is shared with the community. The front answered the review page `"holders": []`, and the page showed "No episode holds this review yet: the pass stops until one does." under Ready for Deep Diver. That sentence is false: an episode holds it.

The front now also answers `holder_count`: how many episodes on the host hold the review, the ones a visitor may not read included. It names none of them. For that review it answers `"holders": [], "holder_count": 1`.

## What to change

In `app/review/[id]/page.tsx`, where `holders` is computed from `referenceHolders(self)`:

1. Read the count from the same answer, falling back to the list when the front does not send it:
   ```ts
   const holderCount =
     typeof (self as { holder_count?: unknown } | null)?.holder_count === "number"
       ? ((self as { holder_count: number }).holder_count)
       : holders.length
   ```
2. Pass `noHolders={holderCount === 0}` to `DiverReadyControl` instead of `noHolders={holders.length === 0}`.

`components/diver-ready-control.tsx`, the sentence it shows, and the list of holders the page draws from `holders` stay as they are.

## What stays

The page still names only the holders the front names. No episode number, folder or title of a community episode appears on the page. A front that does not send `holder_count` gives the page its present behaviour.

## How to know it worked

- The page of `4c59843a-6d11-4f79-9d84-e31aacac4fc8`, opened with a portal session, no longer shows "No episode holds this review yet".
- The page of `575d122d-ccd9-4f28-b42c-3646ec2e9e04`, which no episode holds (the front answers `"holder_count": 0`), still shows it.
