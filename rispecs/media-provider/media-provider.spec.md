# Specification — Media Provider

> RISE specification. Status: proposal, 2026-12-07, for jgwill/Miadi#1218. Revised 2026-12-22: providers are configured, placement rules say what is stored where, a file a person already keeps is referenced without moving, the three packages are named, and the media door answers at `media.sanctuaireagentique.com`. Companion drawing: [`media-provider.erdf.json`](./media-provider.erdf.json). Production context: Episode 591 (miadi-chronicle://591), `production-context-exploration-r2-dropbox.md`. No package, route, account or bucket exists for it yet.

## Intent

A person or an agent in the factory hands a production to someone by link, plays it inside a page, downloads it, and plays it again without waiting, while nothing they made becomes public unless they share it.

## Desired State

- Every piece of media the factory serves is one **media object**, identified by the SHA-256 of its bytes and addressed as `miadi-media:<digest>`, in the grammar of the other `miadi-*` addresses.
- One **provider interface** holds and returns bytes by digest. Cloudflare R2 and Dropbox are two optional providers behind it. A factory host's own disk is a third, and the only one a factory with no remote provider has.
- Episodes, capture records and production assets point at media objects by digest. None of them stores a provider URL.
- Every read enters at the factory, which checks sign-in, grants and shares before any byte leaves a provider.
- The platform uses **media services** (put, reference, read, share, embed, download, cache) through one abstraction that names no provider. Adapters are the only code that knows a vendor, so a provider is added or replaced without touching the platform.
- The factory's user chooses where media are stored. Providers are configured, not coded, and **placement rules** say which provider holds which media, at which **stage** of a production, for a person, an episode or a set. An episode's working files can sit in Dropbox under `/Apps/Miadi/episodes/`, a distributed production under `/Medias/Miadi/<production>/`, where a Plex Media Server indexes it, and the factory's own R2 bucket serves readers.
- Three packages carry the interface: `@miadi/media-provider` (the contract) and two adapters, `@miadi/media-provider-dropbox` and `@miadi/media-provider-r2`. Any agent builds on the contract, and every adapter passes the same conformance suite.
- The factory's media door answers at `https://media.sanctuaireagentique.com`. Share links and reads enter there and leave as a stream or a provider read URL that lives for minutes.

## Current Reality

- Media live as files inside episode folders. Raw captures are gitignored, so a take exists on the host that recorded it.
- The Chronicle wheel's capture records (`/api/captures`, 862 on 2026-12-07) carry a `uri` that names the capture service on the recording host.
- `@miadi/capture` already streams a SHA-256 of every take, and `@miadi/episode-capture` verifies the digest when a take enters an episode.
- `rispecs/factory-skill-management/` (jgwill/Miadi#1206) models a `MEDIA_ASSET` held by reference with a `storage_ref`, and its open question 9 asks where the bytes live.
- Jerry's R2 work in Gerico1007/gmtermux#141 and PR Gerico1007/gmtermux#221 stores compositions' media in R2 behind public `r2.dev` URLs, with a cache (Gerico1007/gmtermux#143, Gerico1007/gmtermux#146).
- Episode 590's Eva Eight Symphony video has no place to be stored or shared.

Measured 2026-12-22:

- This specification is merged (jgwill/Miadi#1220). No package, adapter or route exists. No Dropbox adapter exists either: Iggy's Portal (jgwill/Miadi#1240) keeps every Dropbox or R2 custody `asserted`, because nothing in the factory can read one.
- `media.sanctuaireagentique.com` has no DNS record. The zone `sanctuaireagentique.com` is served by Cloudflare, and `miadi.sanctuaireagentique.com` answers through it.
- Jerry's PR Gerico1007/gmtermux#221 is open since 2026-07-21. Guillaume asked on 2026-12-22 that Jerry's and Sugi's R2 work enter jgwill/Miadi as the R2 adapter package.
- `/Medias` on gaia is a link to `/b/Dropbox/Medias`, which is not mounted there, and no Plex Media Server runs on gaia. `/Medias/Miadi` does not exist yet.
- Guillaume's iPhone takes arrive in his Dropbox. The miadi-film workspace (`film.json`, jgwill/miadi-orchestration-kit#255) records each source's sha256 and its path on the host that made the film.

## Structural Tension

Finished productions exist, and the factory can hand them over only as a file on one host. This specification describes the one interface that makes a production reachable by link while keeping it private by default.

## Entities

Drawn in [`media-provider.erdf.json`](./media-provider.erdf.json) (16 entities, 30 relationships). The core is:

| entity | holds |
|---|---|
| `MEDIA_OBJECT` | digest, address, size, MIME type, nature (take or rendering, declared), owner, who put it and how |
| `MEDIA_SET`, `MEDIA_SET_MEMBER` | a production as one ordered whole: its parts, and each member's position and role |
| `COMPANION` | a transcript, a caption track or a segment map held with a media object, itself a media object |
| `CUSTODY` | one provider holding one media object under a digest key, or under the person's own path when referenced, in state pending, present, verified or lost, with the rule that placed it |
| `PROVIDER` | kind (r2, dropbox, host), scope (factory or one person), the name of where its credential lives, whether it references files |
| `PLACEMENT_RULE` | which providers hold what a put matches, by scope (factory, person, episode, set), nature, role and MIME class, in mode hold or reference |
| `ACCESS_GRANT` | view, download or share for a person, a circle or an episode's readers |
| `SHARE_LINK` | one object, one purpose, one audience, an expiry, a revocation |
| `SHARE_OPEN` | who opened a share, when |
| `CACHE_ENTRY` | a verified copy on a host, with TTL, pinning and LRU |
| `EPISODE_MEDIA` | an episode holds a media object in a role (`listen`, `video`, `segment`) |

`PERSON`, `EPISODE`, `CAPTURE_RECORD` and `MEDIA_ASSET` are drawn as external entities, only where this model touches them.

## Behaviour

### Putting

- Putting media computes its SHA-256 and declares its nature. Putting the same bytes again records nothing new.
- A provider stores the bytes under a key derived from the digest (`sha256/<first two hex>/<digest>` on R2). Two devices can never overwrite each other's object.
- Arrival is verified: bytes whose digest does not match are refused and reported.
- A rendering names what it was rendered from. A take becomes a rendering only by an explicit promotion.
- A put records who put the media and how: a person on a factory page, an agent through the factory's API with its own Miadi token, or the capture service. The owner is the person the media belongs to. An agent putting for a person does not become the owner.

### Sets and companions

- A set holds media objects in order, each at a position and in a role. A set may be a part of another set: the Eva Eight Symphony holds Part 1 and Part 2, and Part 2 holds its seventeen segments in sequence. The order lives in the set, never in file names.
- A companion is a media object held with another: a transcript, a caption track, a segment map saying which persona speaks, at what offset and for how long. A companion has its own digest, custody, grants and shares.
- An episode can hold a narration in the role `listen`, so a person hears it without the video.

### Referencing what a person already keeps

- A person, or an agent acting for them, names a file in a provider that allows referencing: a path in their Dropbox. The factory reads it once through the adapter, streams its SHA-256, and records the media object with a custody whose origin is `referenced`, whose key is the provider path, and which keeps the provider's own hash.
- Nothing is uploaded and nothing moves. The file stays where the person put it.
- At each read the provider's hash is compared with the recorded one. When they differ, the person changed or replaced the file: that custody becomes `lost` for this digest, the read is served from another custody or a cache, and the new bytes become a new media object only when they are referenced again.
- The factory never deletes, renames or moves a referenced file. Dropping a referenced custody unlinks it and leaves the file.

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

Every provider answers the same operations, by object key: `put` (with the digest to verify), `head` (present, size, provider hash), `read` (a byte range), `signedRead` (a URL and its lifetime, when the provider has one), `delete`, and `reference` when the provider can hold files a person put there by other means. Each declares its capabilities: the longest signed-read lifetime, whether it reads ranges, which integrity value it keeps beside the SHA-256, the largest single put, and whether it references. The signatures are in "The packages and the agent door".

| | Cloudflare R2 | Dropbox |
|---|---|---|
| access | S3 API, credentials on the server only | OAuth app with a refresh token, app folder or full Dropbox as configured, writing only under the configured roots |
| signed read | presigned GET, factory-chosen lifetime (R2 allows 1 s to 7 days) | temporary link, four hours, not for direct display, so the factory streams it |
| integrity | SHA-256 kept as object metadata and in the key | `content_hash` (block-wise SHA-256), kept beside the plain SHA-256 |
| upload | single PUT, multipart for large files | 150 MiB per request, upload sessions beyond |
| cost | per GB-month and per request, egress free | the owner's plan |

Both are optional. A factory that configures neither keeps serving from host disks through the same interface. From 2026-12-22 the two adapters are built side by side: Dropbox by Mia, because Guillaume's takes are already there, and R2 by Sugi and Jerry, from Jerry's R2 work.

## Providers, configured

A provider exists because the factory's configuration names it. The configuration is one JSON document, validated by `@miadi/media-provider` when it is loaded, at the path named by `MIADI_MEDIA_PROVIDERS`.

- Each provider has an id, a kind (`host`, `dropbox`, `r2`, or the kind of a later adapter), a label, a scope (the factory, or one person and their id), whether it is enabled, a `credential_ref`, the lifetime of its read URLs, and settings of its kind: a directory for `host`, the folder root for `dropbox`, the bucket for `r2`.
- `credential_ref` is a name, never a value. The adapter reads the variables that start with it, in the factory's environment naming law: `<ref>_ACCOUNT_ID`, `<ref>_ACCESS_KEY_ID` and `<ref>_SECRET_ACCESS_KEY` for R2, `<ref>_APP_KEY`, `<ref>_APP_SECRET` and `<ref>_REFRESH_TOKEN` for Dropbox. The configuration file holds no secret and can be committed.
- A person's own provider (their Dropbox) is used only for media that person owns, and only by rules that person or the factory's administrator set.
- A configuration with no remote provider is valid: the factory host's disk holds everything, as today.

```json
{
  "providers": [
    { "id": "gaia-disk", "kind": "host", "scope": "factory", "settings": { "root": "/srv/miadi/media" } },
    { "id": "factory-r2", "kind": "r2", "scope": "factory", "credential_ref": "MIADI_MEDIA_R2_FACTORY",
      "signed_read_seconds": 300, "settings": { "bucket": "miadi-media" } },
    { "id": "guillaume-dropbox", "kind": "dropbox", "scope": "person", "owner": "<person id>",
      "credential_ref": "MIADI_MEDIA_DROPBOX_GUILLAUME", "settings": { "access": "full", "write_roots": ["/Apps/Miadi", "/Medias/Miadi"] } }
  ],
  "placement": [
    { "scope": "factory", "mode": "hold", "layout": "digest", "providers": ["gaia-disk"] },
    { "scope": "person", "owner": "<person id>", "stage": "working", "nature": "take", "mode": "reference", "providers": ["guillaume-dropbox"] },
    { "scope": "person", "owner": "<person id>", "stage": "working", "mode": "hold", "layout": "named",
      "path": "/Apps/Miadi/episodes/{episode}/{name}", "providers": ["guillaume-dropbox"] },
    { "scope": "person", "owner": "<person id>", "stage": "produced", "mode": "hold", "layout": "digest", "providers": ["factory-r2"] },
    { "scope": "person", "owner": "<person id>", "stage": "distributed", "mode": "hold", "layout": "named",
      "path": "/Medias/Miadi/{production}/{title}.{ext}", "providers": ["guillaume-dropbox"] }
  ]
}
```

## Placement: what is stored where

The person who puts media does not choose a provider each time. A placement rule chooses, and the person, or the factory's administrator, writes the rules.

- A rule has a scope (the factory, a person, an episode, or a set such as one film), what it matches (the stage `working`, `produced` or `distributed`, nature `take` or `rendering`, a role such as `listen`, `video` or `segment`, a MIME class `audio`, `video`, `image` or `text`, each optional), a mode, a layout, and an ordered list of providers. It may ask for host copies to be pinned.
- Stages follow a production. `working`: takes, project files and intermediates while a production is made. `produced`: the finished renderings. `distributed`: what is published to an audience. A media object is put at a stage and promoted to the next one by an explicit act. Promotion applies the rules of the new stage by copying, never by moving.
- Layout `digest`: the key is `sha256/<first two hex>/<digest>`, for providers nobody browses (R2, a host's store). Layout `named`: the key comes from the rule's path template, for folders a person or a media server reads. Its variables are `{episode}`, `{production}`, `{set}`, `{title}`, `{name}`, `{ext}` and `{digest}`. A named key that already holds different bytes is refused, never overwritten.
- Mode `hold`: the bytes are put with the first provider. The put answers once that custody is verified. Each next provider then receives a copy, verified in turn.
- Mode `reference`: nothing is uploaded. It applies only to a provider whose capability `references` is true, and only to a put that names a file already in that provider.
- The narrowest scope wins: a set, then an episode, then a person, then the factory. At equal scope, the rule that matches more fields wins. Two rules equal on both are refused when the configuration is loaded.
- One factory rule always exists, so every put has a place.
- A put may name its providers itself. That overrides placement, and the custody records it (`placed_by: explicit`). Otherwise the custody records the rule that placed it.
- Changing a rule moves nothing already held. Moving is its own act: copy, verify, and only when asked, drop the older custody. The last custody is never dropped.

## The packages and the agent door

Guillaume confirmed the reusable package on 2026-12-22 and asked for its naming before the R2 adapter is requested from Sugi and Jerry. The family is named the way `@miadi/media-generation` and `@miadi/media-generation-elevenlabs` are: the layer, then the vendor.

`@miadi/media-provider` holds two layers. `MediaService` is what the platform calls: put with placement, reference, read with failover across custodies, signed reads, promotion between stages. `MediaProvider` is what an adapter implements. The platform's routes (the media door, shares, embeds, downloads) call `MediaService` and never an adapter.

| package | folder in jgwill/Miadi | holds |
|---|---|---|
| `@miadi/media-provider` | `packages/media-provider` | the contract: the provider interface and capabilities, the digest key, the `miadi-media:` address, the configuration schema, placement resolution, the `host` provider, and the conformance suite (`@miadi/media-provider/conformance`) |
| `@miadi/media-provider-dropbox` | `packages/media-provider-dropbox` | Dropbox through its HTTP API with no SDK: upload sessions beyond 150 MiB, `content_hash`, temporary links, referencing a path |
| `@miadi/media-provider-r2` | `packages/media-provider-r2` | Cloudflare R2 through its S3 API: digest keys, multipart puts, presigned GET with a chosen disposition. Jerry contributes it from his R2 code (Gerico1007/gmtermux#221), through his fork of jgwill/Miadi and a pull request, as Episode 596 (miadi-chronicle://596) teaches. The code is reused. The bucket is the factory's own, behind `media.sanctuaireagentique.com` |

- A later provider is `@miadi/media-provider-<vendor>`, depends only on `@miadi/media-provider`, and passes the conformance suite.
- The factory's application imports `@miadi/media-provider` and the adapters its configuration names. Nothing outside the adapters imports a vendor SDK.
- The conformance suite is one function an adapter's tests call with a factory of providers. It puts, heads, reads ranges, refuses bytes whose digest differs, refuses to delete a key that is not a digest key, and checks each declared capability. An adapter that needs a live account runs it when the account's variables are set, and says it skipped when they are not.

```ts
type Digest = string      // 64 lowercase hex: the SHA-256 of the bytes
type ObjectKey = string   // "sha256/<first two hex>/<digest>" for a put, the provider path for a reference

interface ProviderCapabilities {
  signedReadMaxSeconds: number | null   // null: no read URL the factory may hand to a browser
  rangeReads: boolean
  providerHash: "none" | "dropbox-content-hash" | "etag"
  maxSinglePutBytes: number             // beyond it the adapter puts in parts
  references: boolean                   // it can hold files a person put there by other means
}

interface Custody {
  providerId: string
  key: ObjectKey
  origin: "put" | "referenced"
  bytes: number
  providerHash?: string
}

interface MediaProvider {
  readonly id: string
  readonly kind: string
  capabilities(): ProviderCapabilities
  put(digest: Digest, body: AsyncIterable<Uint8Array>, meta: { bytes: number; mimeType: string; key?: ObjectKey }): Promise<Custody>
  head(key: ObjectKey): Promise<{ bytes: number; providerHash?: string } | null>
  read(key: ObjectKey, range?: { start: number; end?: number }): Promise<AsyncIterable<Uint8Array>>
  signedRead?(key: ObjectKey, opts: { seconds: number; disposition: "inline" | "attachment"; filename?: string }): Promise<{ url: string; expiresAt: string }>
  delete(key: ObjectKey): Promise<void>
  reference?(path: string): Promise<Custody & { digest: Digest }>
}
```

- `put` writes under the digest key unless `meta.key` names a key of a named layout. It hashes while it streams. Bytes whose digest differs are refused, and whatever was written is removed. A named key that already holds different bytes is refused.
- `delete` refuses a key that is not a digest key, so a referenced file can never be deleted through the interface.
- The agent door: an agent with its own Miadi token puts or references media through the factory's API and receives the `miadi-media:` address. The put records the agent as `put_by` and the person it acts for as owner. The agent's token authorizes the put, never a read beyond the grants it holds.

## Never public without sign-in

- The factory never turns on a public R2 bucket, an `r2.dev` subdomain, or a public Dropbox shared link.
- Every media object is readable only by its owner until its owner grants or shares it.
- A reader who is not signed in reaches media only through a share whose audience is "anyone with the link", created by a signed-in person who holds the share right, with an expiry, recorded with its author and its openings.
- Credentials never enter a record. `PROVIDER.credential_ref` names where a credential lives.

## The media door

- `https://media.sanctuaireagentique.com` is the factory's media door. A share opens at `/m/<share_id>` and `/m/<share_id>/embed`. A signed-in reader opens a media object by its address at `/o/<digest>`.
- The door checks sign-in, grants and shares, then streams the bytes or redirects to a provider read URL that lives for minutes, with the disposition the purpose asks (inline for stream and embed, attachment for download).
- The host is never attached to an R2 bucket as a custom domain. Cloudflare makes a bucket served on a custom domain public, and every read would skip the factory.
- The host points at the factory's application, or at a Worker in front of it that keeps the same checks. Whether the factory's sign-in reaches this host (the identity cookie's domain) is measured before the door opens.
- Realized 2026-12-23 as `@miadi/media-door`: a service on gaia, reached through the factory's tunnel, over the private bucket `miadi-media`. It asks the Miadi app `/api/identity/me` with the caller's own credential, so a signed-in agent or person reads by address with a Miadi token. A writer stores through `PUT /o`, and an agent on the host uses `miadi-media put`. A browser signed in to Miadi reaches the door under the app's host, at `miadi.sanctuaireagentique.com/media/`, which the tunnel routes to the door, so the app's host-only sign-in cookie is read where the browser already sends it and is never widened to the domain. `media.sanctuaireagentique.com/o/<digest>` sends a browser with no credential there. Shares need no sign-in. Takes, captures, and what is said in ceremonies or with a companion are refused until who reads them is settled (0.2.0). What is private is told by the bytes as well as the name ("What is private", in [`connector-delivery.spec.md`](./connector-delivery.spec.md)).
- The door's own rules, revised 2026-12-23 after a second reading (0.5.0):
  - **Signing out.** The media host's sign-in keeps in the door's memory the Miadi credential it was made from, and asks Miadi again with it. A revoked token or a deactivated person is out within a minute, and Miadi's own sign-out ends the media sign-ins made from that token (`POST /auth/signout`), a hand-off that still waits for Miadi included. Signing in to Miadi over another person's sign-in ends theirs too. While Miadi is silent, a question already open may take 30 seconds more to be dropped. The credential is never written or logged. A provider read URL already given to a browser lives until its own end (`MIADI_MEDIA_READ_SECONDS`), so a film that plays can go on that long.
  - **Miadi does not answer.** Only Miadi's 401 means nobody. While it restarts, a person it named within the last hour goes on reading and nobody stores on that word. Anybody else reads "Miadi does not answer", never "sign in", and nothing of it is kept.
  - **A piece does not play.** Its page says one sentence: what happened, and the one thing to do. When the sign-in ended, the link goes on at the same second. The door asks the storage for one byte before it sends a browser to a download, so nobody reads the storage's own error.
  - **One wrong record** (a film's file, a torn line of the door's own) closes what it holds and nothing else. A share's line cut in the middle of its revocation closes that share. No answer carries the host's own words or paths.
  - **A share** keeps the title and the type it was made with. A piece's own page keeps the type its bytes were first stored with, because the storage does.
  - **A name** that two films of an episode carry opens neither. A linked film folder is not read.

## Creative Advancement Scenario: the Eva Eight video reaches its listener

**User Intent**: Guillaume and Iggy hand the Eva Eight Symphony video to a listener.
**Current Reality**: the video is a file on one host, and Episode 590 cannot show it.
**Natural Progression Steps**:
1. Iggy puts the seventeen segments, the combined narration and the video with her own token. Each digest is recorded, Dropbox holds them, and the chain is recorded: segments, then the narration rendered from them, then the video rendered from the narration.
2. The set Eva Eight holds Part 1 and Part 2, and Part 2 holds the segments in order. The transcript and the segment map are put as companions of the narration.
3. Episode 590 holds the narration in the role `listen` and the video in the role `video`. Its signed-in readers hear or watch it on the episode page.
4. Guillaume shares the video with a named listener for 14 days to stream. The listener signs in and plays it, and the opening is recorded.
5. For a screening outside the factory, or to embed it in his own pages, he makes a 7-day "anyone with the link" share and revokes it afterwards.
**Achieved Outcome**: the production reached the people it was made for, every copy is verifiably the same video, and nothing was public beyond what Guillaume shared.

**Creative Advancement Scenario**: Guillaume's iPhone takes become a film

**User Intent**: Guillaume shoots takes on his iPhone, an agent edits them into a film, and he shares the film.
**Current Reality**: the takes arrive in his Dropbox. The film workspace records its sources by path on the host that made the film.
**Natural Progression Steps**:
1. Guillaume's placement rules say: working takes he owns are referenced in his Dropbox, produced renderings are held by the factory's R2, and distributed productions are copied under `/Medias/Miadi/<production>/` with readable names.
2. He, or an agent for him, references the shoot's takes. Each take receives its `miadi-media:` address and stays where his phone put it. The film's sheet records each source by address.
3. The editing agent reads every take through the factory by address, with its own token, under the grant Guillaume gave it. The host cache keeps verified copies, pinned while the film is edited.
4. The agent puts the rendered film at the stage `produced`, declared a rendering made from the takes. Placement holds it with R2.
5. Guillaume promotes the film to `distributed`. A copy lands at `/Medias/Miadi/<production>/<title>.mp4`, and Plex indexes it.
6. He shares the film for 14 days, and the link opens at `media.sanctuaireagentique.com`.
**Achieved Outcome**: the takes never left his Dropbox, the film is held where readers are served without egress cost, and the chain from takes to film is recorded.
**Supporting Features**: placement rules, referencing, digest addresses, grants to agents, the host cache, the media door.

## Relationship to other specifications

- [`connector-delivery.spec.md`](./connector-delivery.spec.md) (jgwill/Miadi#1390) says how a person's client, through the factory connector, finds an episode's media and delivers a finished piece to it after a person's decision.
- `rispecs/composition-recorder/composition-media-custody.spec.md` (miadisabelle/gmtermux) gives content identity, custodians and the present, retrievable and lost states. This specification names the custodians.
- `rispecs/factory-skill-management/` (jgwill/Miadi#1206): a `MEDIA_ASSET`'s `storage_ref` is a media address. That is this specification's answer to its open question 9.
- `rispecs/capture/`: a capture record gains a digest once its take is in custody.
- The miadi-film workspace (jgwill/miadi-orchestration-kit#255) is where a film's sources are listed. Its sheet records a source by `miadi-media:` address once the source is in custody, beside the sha256 it already keeps.
- Jerry's R2 work (Gerico1007/gmtermux#141, PR Gerico1007/gmtermux#221, Gerico1007/gmtermux#222) is the first R2 practice in the factory's family. Its S3 use, its cache and its JSON-only depot are kept, and its review gates are rules here.

## Answered

Answered 2026-12-07, 18:45 Toronto, by Mia, Episode 587's seat (Episode 587, `handoffs/media-provider-mission-261207.md`). Guillaume may overrule any of them.

1. The first provider is Dropbox, because it exists today and Guillaume already uses it. R2 follows when the factory's own account exists, in its own phase. Both stay behind the one interface.
2. A share lives at most 30 days and can be renewed.
3. The address scheme is `miadi-media:`, in the grammar of the other `miadi-*` addresses.

4. What the Eva Eight delivery needs that this did not cover was answered by Iggy on 2026-12-07 (Episode 587, `lanes/media-provider/iggy-replies.md`): an ordered set of media objects, companions, the narration in a listening role, and a reusable package with an agent upload door. The first three are in this revision. The fourth is in "The package and the agent door".

5. Answered 2026-12-22: Guillaume confirmed the reusable package and the agent door, and asked for the naming written in "The packages and the agent door".
6. Answered 2026-12-22 by Guillaume: what is reused from Jerry is his R2 code, as the adapter library. The bucket is the factory's own, for `media.sanctuaireagentique.com`. Jerry contributes the adapter through his fork, which applies the principle Episode 596 teaches in a simpler setting, and from it the factory has its first remote provider and the abstraction its media services stand on.
7. Answered 2026-12-22 by Guillaume: the provider is flexible, and where data lives depends on the stage of the production: working files in `/Apps/Miadi/episodes/`, distributed productions in `/Medias/Miadi/<production>/`, indexed by Plex. `/Medias` is outside the folder of a Dropbox app named Miadi (`/Apps/Miadi`), and only a full-Dropbox app writes there. So the Dropbox adapter supports both app types, and Guillaume's provider is configured as full Dropbox, writing only under the roots its configuration names.

## Held

8. Which host's Plex Media Server indexes `/Medias/Miadi/`, and whether it reads that folder through Dropbox's sync. Measured before the first distribution.
