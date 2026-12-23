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
| `MIADI_MEDIA_DOOR_PREFIXES` | `/media` | path prefixes the door also answers under, as the tunnel routes them from the app's host |
| `MIADI_MEDIA_SIGNED_IN_URL` | `https://miadi.sanctuaireagentique.com/media` | where a browser with no credential is sent to open an address signed in |
| `MIADI_MEDIA_SIGN_IN_PAGE` | `/me` | the app's sign-in page, named to a browser that has no sign-in cookie |
| `MIADI_MEDIA_APP_URL` | `https://miadi.sanctuaireagentique.com` | the app's public base: links to an episode's page and to sign in |
| `MIADI_CHRONICLE_ROOT` | `/srv/miadi/episodes/miadi-chronicle` | where a short address finds the episode and its film records |
| `MIADI_MEDIA_SESSION_HOURS` | `8` | how long the media host's own sign-in lasts |

## The command

```sh
miadi-media put film.mp4 --nature rendering --stage distributed --episode <episode dir> --production "<name>" --by "<who>"
miadi-media ls [--episode <episode dir>]
miadi-media show miadi-media:<digest>
miadi-media url miadi-media:<digest> [--seconds 600] [--download]
miadi-media share miadi-media:<digest> --by "<person>" [--expires 30d|never] [--download]
miadi-media unshare <share id> --by "<who>"
miadi-media backup
```

`put` hashes the file, places it by the configuration's rules, keeps it with each provider the rule names and writes the record. With `--episode` it prints the entry for that episode's `episode.yaml` under `media:`, which the episode's room plays through the door:

```yaml
media:
  - address: miadi-media:<digest>
    title: "Chapter 3, strands and cutouts, a review"
    mime: audio/mpeg
    bytes: 3071208
    stage: distributed
``` `share` is a person's act: it names the person and expires after 30 days unless told otherwise.

Only finished work is stored: every put names `--nature rendering` (the door: `X-Miadi-Nature: rendering`), and a put that names no nature is refused, so a take copied elsewhere does not pass unnamed. Takes, captures, and what is said in ceremonies or with a companion are refused (`--nature take`, a file under `captures/`, `ceremonies/` or `companion/`). Any signed-in account reads an object whose digest it knows, and who reads those is not settled.

`backup` keeps a copy of `records.jsonl` and `shares.jsonl` with the providers of the default placement, under `miadi-media-state/<UTC time>-<file>`, when either changed since the last copy. `backups.jsonl` lists the keys. To restore, read the newest key of each file from the bucket into `MIADI_MEDIA_STATE`.

## The door

A browser that opens a piece stays at `media.sanctuaireagentique.com`: it gets a page with the title, a player and a link to the episode's page. The player's source is the door, which sends that request to the provider, so the bytes go from R2 to the browser.

| route | who | answers |
|---|---|---|
| `GET /<episode number>/<name>` | a signed-in person | the piece its episode names: a film's record (`film/<folder>/film.json`, `name` or `short`) opens the version in force, else the last `media:` entry of `episode.yaml` with that `name` |
| `GET /<episode number>/<name>/<version>` | a signed-in person | that version of the film, when its `versions[].media` names a stored object |
| `GET /o/<digest>` | a signed-in person or agent | the same for one object, by its address |
| `GET /m/<share>` | anyone holding the link | the same page, from a share a person made. `/m/<share>/embed` is the player alone |
| `GET …?raw=1` | as above | the bytes: 302 to a provider read URL, or streamed with ranges. A request that does not ask for HTML (a player, an agent) gets the bytes without `raw` |
| `PUT /o` | the writer token, or a person whose permissions hold `*` (a browser by its cookie: `PUT` only) | stores the body. Headers: `Content-Type`, `X-Miadi-Nature: rendering` (required), `X-Miadi-Stage`, `X-Miadi-Episode`, `X-Miadi-Production`, `X-Miadi-Title`, `X-Miadi-Name` (URL-encoded). Answers 201 with the record |
| `GET /health` | anyone | `{"ok": true}` |

Signed in, on the media host. The Miadi app's sign-in cookie stays on the app's host. A browser with no media-host sign-in is sent to the door under the app's host (`/media/auth/handoff`). There the door reads the app's cookie and gives a code that is used once, lives a minute, and is bound to the door path and to the browser that asked (a state cookie). The media host exchanges the code for its own host-only cookie (`miadi_media_session`: HttpOnly, Secure, SameSite=Lax, 8 hours) and returns to that path, never to a URL. A person who is not signed in to Miadi gets a page with the link to sign in. Under the app's host, a page is redirected to its media address. Players and agents are served there with the app's cookie or a bearer token.

An expired, revoked or unknown share answers 404, with nothing about why.

```sh
miadi-media-door          # or: miadi-media door
```
