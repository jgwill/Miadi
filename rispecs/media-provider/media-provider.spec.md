# Specification — Media Provider

> RISE specification. Status: proposal, 2026-12-07, for jgwill/Miadi#1218. Companion drawing: [`media-provider.erdf.json`](./media-provider.erdf.json). Production context: Episode 591 (miadi-chronicle://591), `production-context-exploration-r2-dropbox.md`. No package, route, account or bucket exists for it yet.

## Intent

A person or an agent in the factory hands a production to someone by link, plays it inside a page, downloads it, and plays it again without waiting, while nothing they made becomes public unless they share it.

## Desired State

- Every piece of media the factory serves is one **media object**, identified by the SHA-256 of its bytes and addressed as `miadi-media:<digest>`, in the grammar of the other `miadi-*` addresses.
- One **provider interface** holds and returns bytes by digest. Cloudflare R2 and Dropbox are two optional providers behind it. A factory host's own disk is a third, and the only one a factory with no remote provider has.
- Episodes, capture records and production assets point at media objects by digest. None of them stores a provider URL.
- Every read enters at the factory, which checks sign-in, grants and shares before any byte leaves a provider.

## Current Reality

- Media live as files inside episode folders. Raw captures are gitignored, so a take exists on the host that recorded it.
- The Chronicle wheel's capture records (`/api/captures`, 862 on 2026-12-07) carry a `uri` that names the capture service on the recording host.
- `@miadi/capture` already streams a SHA-256 of every take, and `@miadi/episode-capture` verifies the digest when a take enters an episode.
- `rispecs/factory-skill-management/` (jgwill/Miadi#1206) models a `MEDIA_ASSET` held by reference with a `storage_ref`, and its open question 9 asks where the bytes live.
- Jerry's R2 work in Gerico1007/gmtermux#141 and PR Gerico1007/gmtermux#221 stores compositions' media in R2 behind public `r2.dev` URLs, with a cache (Gerico1007/gmtermux#143, Gerico1007/gmtermux#146).
- Episode 590's Eva Eight Symphony video has no place to be stored or shared.

## Structural Tension

Finished productions exist, and the factory can hand them over only as a file on one host. This specification describes the one interface that makes a production reachable by link while keeping it private by default.

## Entities

Drawn in [`media-provider.erdf.json`](./media-provider.erdf.json) (12 entities, 18 relationships). The core is:

| entity | holds |
|---|---|
| `MEDIA_OBJECT` | digest, address, size, MIME type, nature (take or rendering, declared), owner |
| `CUSTODY` | one provider holding one media object under a digest key, in state pending, present, verified or lost |
| `PROVIDER` | kind (r2, dropbox, host), scope (factory or one person), the name of where its credential lives |
| `ACCESS_GRANT` | view, download or share for a person, a circle or an episode's readers |
| `SHARE_LINK` | one object, one purpose, one audience, an expiry, a revocation |
| `SHARE_OPEN` | who opened a share, when |
| `CACHE_ENTRY` | a verified copy on a host, with TTL, pinning and LRU |
| `EPISODE_MEDIA` | an episode holds a media object in a role |

`PERSON`, `EPISODE`, `CAPTURE_RECORD` and `MEDIA_ASSET` are drawn as external entities, only where this model touches them.

## Behaviour

### Putting

- Putting media computes its SHA-256 and declares its nature. Putting the same bytes again records nothing new.
- A provider stores the bytes under a key derived from the digest (`sha256/<first two hex>/<digest>` on R2). Two devices can never overwrite each other's object.
- Arrival is verified: bytes whose digest does not match are refused and reported.
- A rendering names what it was rendered from. A take becomes a rendering only by an explicit promotion.

### Reading

- A read names a digest and a reader. The factory answers only a reader who is the owner, holds a grant, or presents a live share.
- The factory streams the bytes, or redirects to a provider read URL that lives for minutes. A provider URL is never stored in a record and never handed out as a share.
- Range reads let a player seek.

### Sharing

- A signed-in person holding the share right creates a share for one object, with one purpose (stream, embed, download), one audience (signed-in readers, named people, anyone with the link) and an expiry. A share without an expiry is refused. A share lives at most 30 days and can be renewed.
- The share's URL is the factory's (`/m/<share_id>`, `/m/<share_id>/embed`). Revoking it stops it at the next request.
- Each opening is recorded, with the reader when signed in.

### Caching

- A host keeps a copy keyed by digest, verified before it is served, with a TTL, optional pinning, and LRU eviction under a size limit.
- Dropping a cache entry never touches a custody.

### Removing

Three acts, never collapsed: unbinding a media object from an episode, dropping a copy from a host or provider, and deleting it everywhere. Each reports what it is about to do before it does it. The last custody of a media object is never dropped by a cleanup.

## The provider interface

Every provider answers the same operations, by digest key: `put` (with the digest to verify), `head` (present, size, provider hash), `read` (a byte range), `signedRead` (a URL and its lifetime, when the provider has one), `delete`. Each declares its capabilities: the longest signed-read lifetime, whether it reads ranges, and which integrity value it keeps beside the SHA-256.

| | Cloudflare R2 | Dropbox |
|---|---|---|
| access | S3 API, credentials on the server only | OAuth app limited to its app folder |
| signed read | presigned GET, factory-chosen lifetime (R2 allows 1 s to 7 days) | temporary link, four hours, not for direct display, so the factory streams it |
| integrity | SHA-256 kept as object metadata and in the key | `content_hash` (block-wise SHA-256), kept beside the plain SHA-256 |
| upload | single PUT, multipart for large files | 150 MiB per request, upload sessions beyond |
| cost | per GB-month and per request, egress free | the owner's plan |

Both are optional. A factory that configures neither keeps serving from host disks through the same interface. Dropbox is the first remote provider, because it exists today and Guillaume already uses it. R2 follows when the factory's own account exists, in its own phase.

## Never public without sign-in

- The factory never turns on a public R2 bucket, an `r2.dev` subdomain, or a public Dropbox shared link.
- Every media object is readable only by its owner until its owner grants or shares it.
- A reader who is not signed in reaches media only through a share whose audience is "anyone with the link", created by a signed-in person who holds the share right, with an expiry, recorded with its author and its openings.
- Credentials never enter a record. `PROVIDER.credential_ref` names where a credential lives.

## Creative Advancement Scenario: the Eva Eight video reaches its listener

**User Intent**: Guillaume and Iggy hand the Eva Eight Symphony video to a listener.
**Current Reality**: the video is a file on one host, and Episode 590 cannot show it.
**Natural Progression Steps**:
1. Iggy puts the video. Its digest is recorded, R2 and Dropbox each hold it, and it is recorded as rendered from the narration.
2. Episode 590 holds it in the role "video". Its signed-in readers play it on the episode page.
3. Guillaume shares it with a named listener for 14 days to stream. The listener signs in and plays it, and the opening is recorded.
4. For a screening outside the factory he makes a 7-day "anyone with the link" share and revokes it afterwards.
**Achieved Outcome**: the production reached the people it was made for, every copy is verifiably the same video, and nothing was public beyond what Guillaume shared.

## Relationship to other specifications

- `rispecs/composition-recorder/composition-media-custody.spec.md` (miadisabelle/gmtermux) gives content identity, custodians and the present, retrievable and lost states. This specification names the custodians.
- `rispecs/factory-skill-management/` (jgwill/Miadi#1206): a `MEDIA_ASSET`'s `storage_ref` is a media address. That is this specification's answer to its open question 9.
- `rispecs/capture/`: a capture record gains a digest once its take is in custody.
- Jerry's R2 work (Gerico1007/gmtermux#141, PR Gerico1007/gmtermux#221, Gerico1007/gmtermux#222) is the first R2 practice in the factory's family. Its S3 use, its cache and its JSON-only depot are kept, and its review gates are rules here.

## Answered

Answered 2026-12-07, 18:45 Toronto, by Mia, Episode 587's seat (Episode 587, `handoffs/media-provider-mission-261207.md`). Guillaume may overrule any of them.

1. The first provider is Dropbox, because it exists today and Guillaume already uses it. R2 follows when the factory's own account exists, in its own phase. Both stay behind the one interface.
2. A share lives at most 30 days and can be renewed.
3. The address scheme is `miadi-media:`, in the grammar of the other `miadi-*` addresses.

## Open question

4. What the Eva Eight delivery needs that this does not cover. Iggy answered on 2026-12-07 (Episode 587, `lanes/media-provider/iggy-replies.md`): an ordered set of media objects, companions (transcript, captions, segment map), the narration held in a listening role, and a reusable package with an agent upload door. This specification is revised from her answer in its next phase.
