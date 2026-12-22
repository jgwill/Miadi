# Intent-understanding

## Why now

On 2026-12-22 the factory's media layer gained its domain package, `@miadi/media-provider` 0.1.0 (jgwill/Miadi#1329), and its specification gained placement by production stage (jgwill/Miadi#1328). The first remote adapter, Cloudflare R2, is asked of Jerry and his agent Sugi, from Jerry's own R2 code (Gerico1007/gmtermux#221), through his fork of jgwill/Miadi. Guillaume asked for a teaching that grounds that work in the fields that separate a service from an adapter, so the contribution is made knowing why the line is where it is.

## For whom

- Jerry and Sugi, who build `@miadi/media-provider-r2`.
- Any agent who adds a provider later (`@miadi/media-provider-<vendor>`).
- Guillaume and the circle of Episode 596 (miadi-chronicle://596), where the contribution through a fork is taught.

## Current reality

- Jerry's R2 code uploads with the S3 API, names objects `<slug>/<filename>`, and serves public `r2.dev` URLs. Upload, naming, access and the composition record are one piece of code in his house.
- The factory's media layer now separates them: the service decides placement, identity and access, and an adapter keeps bytes.
- No document in the factory says why that separation is drawn there, or what a contributor may decide inside an adapter.

## Desired outcome

A contributor reads one packet and can say, for any decision in their adapter, whether it belongs to the service, the port or the adapter, and which field says so.

## Structural tension

Working R2 code exists in Jerry's house with its decisions mixed together, and the factory needs it as an adapter behind a service it does not know. This packet names the separation in the fields' own terms, so moving the code across is a design act and not a copy.

## Decisions it supports

- What the R2 adapter keeps from Jerry's code (the S3 client, multipart) and what moves to the service (identity, access, placement).
- Whether a new capability goes into the port (every provider must answer it) or stays declared as optional (`signedRead`, `reference`).
- How the media layer is named and taught in the circle.

## Tracking

- jgwill/Miadi#1218: the media provider.
- This foundation's issue: jgwill/Miadi#1333 (opened 2026-12-22).
- Episode 591 (miadi-chronicle://591), where it was asked. Episode 596 (miadi-chronicle://596), chapter 2, where it is shared with Jerry and Sugi.
