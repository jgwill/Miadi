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
| `MIADI_API_TOKEN_READER` | | Miadi's shared reader token, when it has one. With it, a credential that is neither that one nor a person's (`mwt_…`) is answered 401 without asking Miadi. Without it, Miadi is asked about every credential |
| `MIADI_MEDIA_READ_SECONDS` | `300` | lifetime of a provider read URL |
| `MIADI_MEDIA_DOOR_MAX_BYTES` | 5 GiB | the largest upload the door takes |
| `MIADI_MEDIA_DOOR_PREFIXES` | `/media` | path prefixes the door also answers under, as the tunnel routes them from the app's host |
| `MIADI_MEDIA_SIGNED_IN_URL` | `https://miadi.sanctuaireagentique.com/media` | where a browser with no credential is sent to open an address signed in |
| `MIADI_MEDIA_SIGN_IN_PAGE` | `/me` | the app's sign-in page, named to a browser that has no sign-in cookie |
| `MIADI_MEDIA_APP_URL` | `https://miadi.sanctuaireagentique.com` | the app's public base: links to an episode's page and to sign in |
| `MIADI_CHRONICLE_ROOT` | `/srv/miadi/episodes/miadi-chronicle` | where a short address finds the episode and its film records, and where the private recordings are (`captures/`, `ceremonies/`, `companion/`, in any episode) |
| `MIADI_FILM_BOOKS_DIR` | `/srv/miadi/factory/film-books` | where the app keeps the books of films (`<sha256 of the film>/book.html`). The page of a film that has one links to it |
| `MIADI_PRIVATE_MEDIA_DIRS` | | more folders whose files are private, whole: absolute paths separated by a colon. The door, the command and the Miadi app each read it |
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

Only finished work is stored: every put names `--nature rendering` (the door: `X-Miadi-Nature: rendering`), and a put that names no nature is refused. Takes, captures, and what is said in ceremonies or with a companion are refused, because any signed-in account reads an object whose digest it knows, and who reads those is not settled. The command and the door tell them three ways:

- by what the piece is said to be (`--nature take`);
- by its name, its title or its path, in any case and through links: a file under `captures/`, `ceremonies/` or `companion/`, or named by the moment it was recorded;
- by its bytes: the size, then the SHA-256, of every file under those folders of the whole Chronicle and under `MIADI_PRIVATE_MEDIA_DIRS`, and of every file named as a take wherever it lies in the Chronicle.

A folder whose name holds the word captures counts as `captures/`: `04-captures/`, `captures-261012/`.

When one of those folders cannot be read, the piece is refused and the reason is given. The account that runs the command or the door reads them all. A recording that was cut or converted has other bytes and passes, so whoever stores it looks at what it is.

`backup` keeps a copy of `records.jsonl` and `shares.jsonl` with the providers of the default placement, under `miadi-media-state/<UTC time>-<file>`, when either changed since the last copy. `backups.jsonl` lists the keys. `unshare` keeps a new copy as soon as the link is closed, and says so when it could not.

To restore the records:

1. Stop the door.
2. Read the newest key of each file from the bucket into `MIADI_MEDIA_STATE`, as `records.jsonl` and `shares.jsonl`.
3. Revoke again every link closed after that copy. Its time is in the key. `unshare` prints `revoked <share id>` where it ran, and warns when it kept no copy: those are the links to look for.
4. Start the door, and open one link you know is live and one you know is closed (404).

A line cut by a full disk or a reset is passed over, and the log names its number. When it is a line of `shares.jsonl`, look at it: a revocation cut before the end of the link's id closes nothing, so revoke that link again.

## The door

A browser that opens a piece stays at `media.sanctuaireagentique.com`: it gets a page with the title, a player and a link to the episode's page. The player's source is the door, which sends that request to the provider, so the bytes go from R2 to the browser. The player and the download ask for the one file the page names (`/o/<digest>`), so a version replaced while somebody watches changes nothing on their page.

| route | who | answers |
|---|---|---|
| `GET /<episode number>/<name>` | a signed-in person | the piece its episode names: a film's record (`film/<folder>/film.json`, `name` or `short`) opens the version in force, else the last `media:` entry of `episode.yaml` with that `name` |
| `GET /<episode number>/<name>/<version>` | a signed-in person | that version of the film, when its `versions[].media` names a stored object |
| `GET /o/<digest>` | a signed-in person or agent | the same for one object, by its address |
| `GET /m/<share>` | anyone holding the link | the same page, from a share a person made. `/m/<share>/embed` is the player alone |
| `GET …?raw=1` | as above | the bytes: 302 to a provider read URL, or streamed with ranges. A request that does not ask for HTML (a player, an agent) gets the bytes without `raw`. A browser that opens or downloads them reads a page when they do not come |
| `GET …?check=1` | as above | why a piece does not play, for the page's script: `{"state", "say", "open"}`, with `state` one of `ready`, `signed_out`, `closed`, `missing`, `storage`, `miadi`, `error` |
| `POST /auth/signout` | anyone | 204. Ends the media sign-ins made from the Miadi credential it carries (a bearer token, or the app's cookie), or the browser's own on the media host. Miadi's sign-out calls it |
| `PUT /o` | the writer token, or a person whose permissions hold `*` (a browser by its cookie: `PUT` only) | stores the body. Headers: `Content-Type`, `X-Miadi-Nature: rendering` (required), `X-Miadi-Stage`, `X-Miadi-Episode`, `X-Miadi-Production`, `X-Miadi-Title`, `X-Miadi-Name` (URL-encoded). Answers 201 with the record, 403 `private_media` for a private recording, 503 `not_compared` when that could not be told |
| `GET /health` | anyone | `{"ok": true}` |

Signed in, on the media host. The Miadi app's sign-in cookie stays on the app's host. A browser with no media-host sign-in is sent to the door under the app's host (`/media/auth/handoff`). There the door reads the app's cookie and gives a code that is used once, lives a minute, and is bound to the door path and to the browser that asked (a cookie for each hand-off, `__Host-miadi_media_state_<state>`, so two links opened together both open). A code is tried once, whatever comes of it. The media host exchanges the code for its own host-only cookie (`__Host-miadi_media_session`: HttpOnly, Secure, SameSite=Lax, at most 8 hours) and returns to that path, never to a URL. A person who is not signed in to Miadi gets a page with the link to sign in. Under the app's host, a page is redirected to its media address. Players and agents are served there with the app's cookie or a bearer token.

That sign-in lasts as long as Miadi's. The door keeps in its memory the Miadi credential it was made from, never on disk or in a log, and asks Miadi again with it once a minute. A revoked token or a deactivated person is out within a minute, and signing out of Miadi ends it at once. A read URL already given to a browser lives until its own end (`MIADI_MEDIA_READ_SECONDS`). A restart of the door ends every media sign-in, and a page that is open says so with a link that goes on at the same second.

When Miadi does not answer, a person it named within the last hour goes on reading. Anybody else reads "Miadi does not answer" (503), and nobody stores.

An expired, revoked or unknown share answers 404, with nothing about why. A share shows the title, the name and the type its piece had when the person made it.

```sh
miadi-media-door          # or: miadi-media door
```
