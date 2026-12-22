# @miadi/media-provider

The media layer of the Miadi Factory. A media object is the SHA-256 of its bytes, addressed as `miadi-media:<digest>`. Providers keep the bytes. The platform calls `MediaService` and never a provider directly, so a provider is added or replaced without touching the platform.

- `MediaProvider`: the interface every storage adapter implements (`put`, `head`, `read`, `signedRead`, `delete`, `reference`).
- `MediaService`: put with placement, reference a file where it is, read with failover across custodies, signed reads, promotion between production stages.
- The configuration and its placement rules: which provider holds what, by scope (factory, person, episode, set), stage (`working`, `produced`, `distributed`), nature, role and MIME class, under digest keys or named paths.
- `HostProvider`: a host's own disk, the provider every factory has.
- `@miadi/media-provider/conformance`: the cases every adapter passes.

Adapters: `@miadi/media-provider-dropbox`, `@miadi/media-provider-r2`.

## Configuration

One JSON document. It holds no secret: `credential_ref` names the variables an adapter reads (`<ref>_ACCESS_KEY_ID` and so on).

```json
{
  "providers": [
    { "id": "gaia-disk", "kind": "host", "scope": "factory", "settings": { "root": "/srv/miadi/media" } },
    { "id": "factory-r2", "kind": "r2", "scope": "factory", "credential_ref": "MIADI_MEDIA_R2_FACTORY", "signed_read_seconds": 300, "settings": { "bucket": "miadi-media" } }
  ],
  "placement": [
    { "scope": "factory", "mode": "hold", "providers": ["gaia-disk"] },
    { "scope": "factory", "stage": "produced", "mode": "hold", "providers": ["factory-r2", "gaia-disk"] },
    { "scope": "factory", "stage": "distributed", "mode": "hold", "layout": "named", "path": "/Medias/Miadi/{production}/{title}.{ext}", "providers": ["gaia-disk"] }
  ]
}
```

- The narrowest scope wins (set, episode, person, factory), then the rule matching more fields. Two rules that would tie are refused when the configuration is loaded.
- Mode `hold` puts with the first provider, then copies to each next one. Mode `reference` uploads nothing and holds a file where the person keeps it.
- Layout `digest` keys an object `sha256/<first two hex>/<digest>`. Layout `named` builds the key from the rule's path template (`{episode}`, `{production}`, `{set}`, `{title}`, `{name}`, `{ext}`, `{digest}`), for folders a person or a media server reads. A named key holding other bytes is refused, never overwritten.

## Use

```js
import { MediaService, hostProviderFromConfig, fileSource } from "@miadi/media-provider"
import { r2ProviderFromConfig } from "@miadi/media-provider-r2"

const media = await MediaService.fromConfig(config, { host: hostProviderFromConfig, r2: r2ProviderFromConfig })
const film = await media.put({ source: fileSource("part2.mp4", "video/mp4"), owner, stage: "produced", nature: "rendering" })
// film.address, film.custodies: store them; the service keeps no records
const link = await media.signedRead(film.custodies, { seconds: 300, disposition: "inline" })
const shown = await media.promote(film, { owner, stage: "distributed", production: "Eva Eight Symphony", title: "Part 2" })
```

## Writing an adapter

Implement `MediaProvider` and export a factory `(config, env) => provider`. Then run the suite:

```js
import test from "node:test"
import { conformanceCases } from "@miadi/media-provider/conformance"

for (const c of conformanceCases(() => makeProvider())) test(c.name, c.run)
```

The rules it checks: `put` hashes while it streams and keeps nothing when the digest or size differs, the same bytes put twice change nothing, ranges read exactly, `delete` refuses any key that is not a digest key, a missing key answers `not_found`, a signed read stays within the declared lifetime, and a named key refuses other bytes.
