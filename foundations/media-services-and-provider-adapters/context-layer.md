# Context-layer

## The words this packet uses

| term | in this factory | not to be confused with |
|---|---|---|
| media object | bytes identified by their SHA-256, addressed `miadi-media:<digest>` | a file name or a provider URL |
| media service | what the platform offers about media: put with placement, reference, read with failover, signed reads, promotion between stages. `MediaService` | a vendor's "storage service" (R2, S3, Dropbox), which is a provider here |
| provider | a place that keeps bytes: a host's disk, a Dropbox, an R2 bucket | the Java "service provider", which is the implementation class |
| port | the interface the service owns and asks of every provider: `MediaProvider` | a network port |
| adapter | the code that answers the port for one provider: `@miadi/media-provider-r2` | the GoF Adapter alone, which converts one existing interface into another (an adapter here often is one) |
| custody | one provider holding one media object, under a digest key or a named path | a copy in a cache, which can be dropped |
| placement rule | configuration that chooses which providers hold what, by scope and stage | code |
| stage | `working`, `produced`, `distributed` | a deployment stage (staging, production) |
| conformance suite | the cases every adapter passes, `@miadi/media-provider/conformance` | an adapter's own unit tests |

## The fields (MECE)

| field | what it grounds here | file |
|---|---|---|
| Software modularity and information hiding | where the line is drawn: around the decision most likely to change, the vendor | [modularity-and-information-hiding.md](./modularity-and-information-hiding.md) |
| Ports and adapters, dependency inversion, enterprise patterns | the names of the three parts and the direction of dependency | [ports-adapters-and-dependency-inversion.md](./ports-adapters-and-dependency-inversion.md) |
| Content-addressed storage and integrity | why identity is the digest, and why that makes providers interchangeable | [content-addressed-storage-and-integrity.md](./content-addressed-storage-and-integrity.md) |
| Digital preservation, custody and production stages | many custodies, fixity, the last copy, and stages read through OAIS | [preservation-custody-and-production-stages.md](./preservation-custody-and-production-stages.md) |

Out of scope: access control and sharing (the specification's grants and shares), streaming protocols, transcoding, media asset management products.

## Source quality

Primary papers, standards and books first. Vendor documentation only for what a vendor does (R2, Dropbox, Plex). Each source in [`source-ledger.yaml`](./source-ledger.yaml) says what claim it supports and how it was checked.

## Placement and crosswalk

- Lives in jgwill/Miadi `foundations/`, beside the packages it grounds. Published with `@miadi/foundations`.
- Mighty Eagle and QMD: index it with the other packets. No cross-repo registry entry is needed beyond the crosswalk in [`README.md`](./README.md).

## Contributing to this packet

A contribution comes the same way as code: a branch in your fork of jgwill/Miadi and a pull request that changes this folder.

- Add a source: one entry in `source-ledger.yaml` (id, field, title, DOI, ISBN or URL, what it supports, how you checked it), and the line in a field file that cites it.
- Add a field: one file, one row in the table above, and its sources.
- Correct a reading: change the line and say in the pull request what the source actually says.
- Jerry's R2 practice (his cache with TTL, pinning and LRU in Gerico1007/gmtermux#143 and Gerico1007/gmtermux#146) is a field this packet does not yet hold: caching and eviction.
