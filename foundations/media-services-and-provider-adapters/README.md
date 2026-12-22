# Media services and provider adapters

Grounds the media layer of the Miadi Factory: what separates the **media service** the platform offers from the **provider adapters** that keep bytes with one vendor, and why a media object is named by its content. It teaches the difference between a service, a port and an adapter, with the fields that named them, so the people who build an adapter (Jerry and Sugi first, for Cloudflare R2) know which side of the line each decision belongs on.

| | |
|---|---|
| address | `miadi-foundation:media-services-and-provider-adapters` |
| date | 2026-12-22 |
| method | `deep-research-foundations`, quick look (no parallel lanes), asked by Guillaume in Episode 591 (miadi-chronicle://591) |
| verification | mixed: see [`source-ledger.yaml`](./source-ledger.yaml). Identifiers were resolved on 2026-12-22 (DOIs on Crossref, ISBNs on Open Library, pages HTTP 200). What each source is cited for was written from knowledge, not re-read |
| grounds | `packages/media-provider` (`@miadi/media-provider`), `packages/media-provider-r2`, `packages/media-provider-dropbox`, `rispecs/media-provider/media-provider.spec.md` |
| tracking | jgwill/Miadi#1218 (the media provider) · jgwill/Miadi#1333 (this foundation) |

## The teaching in four lines

1. A **media service** is what the factory offers, in its own words: put a production, reference a take where it is, share it, promote it from working to distributed. `MediaService` in `@miadi/media-provider`.
2. A **port** is the interface the service owns and needs from the outside: `MediaProvider`, shaped by the factory's rules (digest keys, refusals, declared capabilities), not by any vendor's API.
3. An **adapter** is the code that answers the port for one provider: `@miadi/media-provider-r2`, `@miadi/media-provider-dropbox`, `HostProvider`. It is the only code that knows its vendor.
4. Dependencies point inward. Adapters depend on the port. The service never depends on an adapter, so a provider is added or replaced without touching the platform, and the conformance suite proves an adapter can stand in for any other.

## Read in this order

1. [`synthesis.md`](./synthesis.md): the terms side by side across the fields, findings F1 to F6, cautions, and what this changes in the code.
2. [`intent-understanding.md`](./intent-understanding.md): why now, for whom, the decision it supports.
3. [`context-layer.md`](./context-layer.md): the words, the four fields, placement and crosswalk, how to contribute.
4. The fields:
   - [`modularity-and-information-hiding.md`](./modularity-and-information-hiding.md)
   - [`ports-adapters-and-dependency-inversion.md`](./ports-adapters-and-dependency-inversion.md)
   - [`content-addressed-storage-and-integrity.md`](./content-addressed-storage-and-integrity.md)
   - [`preservation-custody-and-production-stages.md`](./preservation-custody-and-production-stages.md)
5. [`source-ledger.yaml`](./source-ledger.yaml): every source, what it supports, how it was checked.

## Crosswalk

- `foundations/bounded-contexts-and-integration-contracts/`: one product offering a domain to another through a contract (the anticorruption layer between products). This packet stays inside one domain, between its service and its providers.
- `foundations/tracing-provider-vocabulary/`: the same split for tracing (`@miadi/tracing`, `@miadi/tracing-langfuse`), and how a layer's name is chosen.
- `foundations/knowledge-organization-archives-and-provenance/`: OAIS and provenance for records. This packet uses OAIS's three packages to read the production stages.
- `foundations/production-script-and-take-records/`: how a production records its takes. This packet says where their bytes live.
