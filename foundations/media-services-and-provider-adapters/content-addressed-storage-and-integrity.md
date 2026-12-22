# Content-addressed storage and integrity

## Canonical concepts

| concept | source | meaning |
|---|---|---|
| cryptographic hash | NIST FIPS 180-4 [fips-180-4] | SHA-256 maps any bytes to 256 bits. Finding two inputs with the same digest is computationally infeasible |
| hash tree | Merkle 1987 [merkle-1987] | digests of digests let a large whole be verified from its parts |
| content-addressed archival storage | Quinlan and Dorward 2002, Venti [venti-2002] | a block's address is its hash, so a write is idempotent, duplicates are stored once, and stored data cannot be changed in place |
| content-addressed object store | Git objects [git-objects] | every object is named by the hash of its content, and the name verifies the content |
| content-addressed distribution | Benet 2014, IPFS [ipfs-2014] | the same address can be served by any holder, so location and identity separate |
| provider integrity values | Dropbox content hash [dropbox-content-hash] | Dropbox's `content_hash` is SHA-256 over 4 MiB blocks then over their digests, not the plain SHA-256 of the file |

## Findings for the media layer

- Naming a media object by its digest is what makes providers interchangeable. The same `miadi-media:<digest>` can be held by R2, Dropbox and a host at once, as an IPFS address can be served by any node. No record stores a provider URL.
- Venti's two properties hold here: putting the same bytes twice stores them once (the suite's "putting the same bytes again changes nothing"), and two devices can never overwrite each other, which fixes the `<slug>/<filename>` collision in Jerry's first design.
- The digest is also the check on arrival. An adapter hashes while it streams and refuses what does not match. Identity and integrity are one value.
- A provider's own integrity value is kept beside the SHA-256 when it differs, as Dropbox's `content_hash` does. It is how a referenced file that a person edited is noticed without reading it again.

## Cautions

- Content addressing names bytes, not works. Two encodings of the same film are two media objects. The specification's renderings and sets carry what makes them one production.
- A named layout (`/Medias/Miadi/<production>/<title>.mp4`, for Plex) gives up content addressing in the path. It keeps it in the custody record, and refuses to overwrite a name that holds other bytes.
