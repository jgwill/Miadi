# @miadi/media-door

The Miadi Factory's media door, `https://media.sanctuaireagentique.com`, and the `miadi-media` command. Both use `@miadi/media-provider` (the service, placement, the provider interface) and its adapters. R2 comes first, through `@miadi/media-provider-r2`.

Media objects are private. A bucket is never made public. A reader receives a provider read URL that lives for minutes, or the bytes streamed by the door.

## Configuration

| variable | default | holds |
|---|---|---|
| `MIADI_MEDIA_STATE` | `/srv/miadi/factory/media` | `records.jsonl` (what is stored, where) and `shares.jsonl` (the links people created) |
| `MIADI_MEDIA_PROVIDERS` | `$MIADI_MEDIA_STATE/providers.json` | the providers and placement rules, as `@miadi/media-provider` reads them |
| `MIADI_MEDIA_R2_<REF>_*` | | the credentials an R2 provider names by `credential_ref` |
| `MIADI_MEDIA_DOOR_URL` | `https://media.sanctuaireagentique.com` | the public base of the links |
| `MIADI_MEDIA_DOOR_PORT`, `MIADI_MEDIA_DOOR_HOST` | `3371`, `127.0.0.1` | where the door listens |
| `MIADI_MEDIA_IDENTITY_URL` | `http://127.0.0.1:3335` | the Miadi app that answers `/api/identity/me` |
| `MIADI_API_TOKEN_WRITER` | | the factory's writer token, which may store media through the door |
| `MIADI_MEDIA_READ_SECONDS` | `300` | lifetime of a provider read URL |
| `MIADI_MEDIA_DOOR_MAX_BYTES` | 5 GiB | the largest upload the door takes |

## The command

```sh
miadi-media put film.mp4 --stage distributed --episode <episode dir> --production "<name>" --by "<who>"
miadi-media ls [--episode <episode dir>]
miadi-media show miadi-media:<digest>
miadi-media url miadi-media:<digest> [--seconds 600] [--download]
miadi-media share miadi-media:<digest> --by "<person>" [--expires 30d|never] [--download]
miadi-media unshare <share id> --by "<who>"
```

`put` hashes the file, places it by the configuration's rules, keeps it with each provider the rule names and writes the record. `share` is a person's act: it names the person and expires after 30 days unless told otherwise.

## The door

| route | who | answers |
|---|---|---|
| `GET /m/<share>` | anyone holding the link | 302 to a read URL (inline, or attachment for a download share), or the bytes with range support |
| `GET /m/<share>/embed` | anyone holding the link | a page holding the video, audio or image |
| `GET /o/<digest>` | a signed-in person (`Authorization: Bearer` with a Miadi token) | the same, `?download=1` for an attachment |
| `PUT /o` | the writer token, or a person whose permissions hold `*` | stores the body. Headers: `Content-Type`, `X-Miadi-Stage`, `X-Miadi-Episode`, `X-Miadi-Production`, `X-Miadi-Title`, `X-Miadi-Name` (URL-encoded). Answers 201 with the record |
| `GET /health` | anyone | `{"ok": true}` |

An expired, revoked or unknown share answers 404, with nothing about why.

```sh
miadi-media-door          # or: miadi-media door
```
