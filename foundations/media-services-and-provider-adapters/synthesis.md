# Synthesis

## The terms side by side

| part of the media layer | what it decides | what it never decides | the fields' names |
|---|---|---|---|
| `MediaService` | identity (the digest), placement by scope and stage, failover, promotion, which custody serves a read | how a vendor is called | application service, service layer, the inside of the hexagon |
| `MediaProvider` | what every provider must answer, and the refusals (differing digest, non-digest delete, overwriting a name) | anything a vendor's API suggests | driven port, repository interface, separated interface |
| an adapter | how its vendor is reached: client, credentials read from `credential_ref`, multipart, signed URLs, retries | who may read, where a stage lands, what a media object is | driven adapter, gateway, plugin |
| the configuration | which providers exist and which rules choose them | code | plugin binding, strategy chosen by data |
| the conformance suite | whether an adapter may stand in for another | how it does it | design by contract, behavioural subtyping |

## Findings

- **F1. The line follows the decision most likely to change.** The vendor changes, identity does not. So the vendor lives in adapters and identity in the contract (Parnas, information hiding).
- **F2. The port belongs to the service.** Adapters import `@miadi/media-provider`. The service imports no adapter. A new provider is a new package and a line of configuration (dependency inversion, ports and adapters).
- **F3. A service and an adapter differ by whose words they speak.** The service speaks the factory's words: production, stage, owner, share. An adapter speaks its vendor's words: bucket, object, presigned URL, upload session. Translating between them is the adapter's whole job.
- **F4. Content addressing is what makes adapters interchangeable.** One digest names the object in every custody, so any provider can hold it and any holder can serve it (Venti, Git, IPFS).
- **F5. Durability is several custodies, not one good store.** Placement in `hold` mode with more than one provider, fixity by digest, and the last custody never dropped (LOCKSS, NDSA, PREMIS).
- **F6. Stages are where a copy is for.** Working material arrives, the produced master is kept, the distributed copy is shaped for its audience (OAIS's SIP, AIP, DIP, as a correspondence).

## What this asks of an adapter, R2 first

1. Implement `MediaProvider` and export a factory `(config, env) => provider`. Import nothing from the platform beyond `@miadi/media-provider`.
2. Keep from Jerry's code what talks to R2: the S3 client, multipart for large files.
3. Leave to the service what Jerry's code decided for the composition: object names (now digest keys), public URLs (now short presigned reads through the factory's door), the record of where a file is (now a custody the platform stores).
4. Declare capabilities as they are (`signedReadMaxSeconds: 604800` at most, `rangeReads: true`, `providerHash: "etag"`, `references: false`).
5. Pass `conformanceCases` against a real bucket when `<ref>_ACCOUNT_ID`, `<ref>_ACCESS_KEY_ID` and `<ref>_SECRET_ACCESS_KEY` are set, and say it skipped when they are not.

## Cautions

- A port shaped like S3 would make every later adapter emulate S3. Keep the port in the factory's words.
- Faking a capability (returning a URL that does not work, ignoring a range) breaks substitutability where the suite cannot always see it. Declare instead.
- This packet is a quick look: its sources are resolved but were not re-read for this writing. A contribution that re-reads one and corrects a line is welcome (see [`context-layer.md`](./context-layer.md)).
