# Specification: a person's client delivers a finished piece to an episode

> RISE specification. Status: built, 2026-12-23, for jgwill/Miadi#1390, written by Mia in Mission Q of Episode 587 (miadi-chronicle://587), from Guillaume's take 261223142537. The reading side is `list_episode_media` in `@miadi/connector` 0.1.69, the delivering side `request_media_delivery`, `deliver_media` and `PUT /deliveries/<id>` in 0.1.70, with Miadi's door `app/api/chronicle/episodes/[ref]/media`. Not observed yet: a file handed over by ChatGPT itself (Order of the work, 1). Revised the same day after a second reading of the code: what is private is told by its bytes, the signature has a secret of its own and a list of approvals beside it, and the card says the file's name (`@miadi/connector` 0.1.71, `@miadi/media-door` 0.5.0, `@miadi/inquiry-weave` 0.22.9).

## Intent

A person who works with a client (ChatGPT, Claude, an agent on their own machine) hands a finished piece to an episode, reads what will be stored before it is stored, and finds the piece in the episode afterwards at one address.

## Desired State

- A client asks that **one finished piece** be delivered to **one episode**. The request is a connector record that awaits a person's decision, like an episode mint or a review operation.
- **Nothing is stored before the decision.** No byte is kept in the factory's storage, in the episode or on the connector's disk. What the request keeps is a description: the title, the media type, the size, the SHA-256.
- The person's card names the episode and who can read it, the piece with its size and duration, whether it is a film's version or another piece, and who will be able to open it once stored.
- After the approval the bytes arrive, their SHA-256 is compared with the approved one, they are stored through the media door, the episode's own record names their address, and that record is committed and pushed. The request then shows the address the person opens.
- Bytes that differ from what was approved are refused, and the request says so.
- Takes, captures, ceremony files and a companion's voice cannot be delivered this way, whatever name the file carries now. Who reads them is settled in miadi-ceremony://fa3864d2-e47e-4b3c-86d4-af7b8ed85d39, and nothing here opens them.

## Current Reality

Observed on 2026-12-23, before the delivering side was built.

| part | what exists |
|---|---|
| The media door, `@miadi/media-door` 0.4.0 | `PUT /o` stores a body with the header `X-Miadi-Nature: rendering`, for the writer token or for a person whose permissions hold `*`. Any person signed in to Miadi opens a stored piece by its address: the door does not check an episode's audience |
| The films | `film/<folder>/film.json`, schema `miadi.film.v1`. A version is stored when it carries `media`. `made[]` holds the SHA-256 and the size of each file made. Its writer is `film.py` (jgwill/miadi-orchestration-kit#255) |
| The other pieces | entries under `media:` in `episode.yaml`, written by hand |
| Miadi's episode doors | they hold a review, a foundation, a notebook and others, and land the commit. None writes a media entry or a film version's `media` |
| The connector | requests with `approval_state: awaiting_approval`, run once as the approver, whose token is held for that run only |

### What a client can hand over

| client | how a file reaches a tool | known limits |
|---|---|---|
| ChatGPT | the tool names its file fields in `_meta["openai/fileParams"]`. Each is `{ download_url, file_id, mime_type?, file_name? }`. "ChatGPT always includes `download_url` and `file_id`; it may omit `mime_type` and `file_name`." | The URL is temporary. How long it lives, the largest size, the accepted types and whether it can be renewed are **not written** in the reference (https://developers.openai.com/apps-sdk/reference, read 2026-12-23). That page calls itself the older reference and points to the MCP Apps specification, which was not read |
| Claude, through the connector | no file field was found for a tool call | a file attached in the conversation does not reach the connector |
| an agent on a person's machine | it reads the file, computes its SHA-256, and can send an HTTP request | one request through the tunnel to the factory carries at most 100 MiB: 104,857,600 bytes pass and 105,000,000 are refused with 413 (measured 2026-12-23) |

### Why it is not a small change

A person's decision can come hours after the request, and the temporary URL may have ended by then. The rule that nothing is stored before the decision excludes keeping a copy meanwhile. The bytes therefore arrive after the decision, in a second act, and that act needs a door that exists nowhere today. The episode's record needs a writer in Miadi as well.

## Structural Tension

A person approves an exact piece, and the bytes come later from a client that may have lost its access to them. Approving a digest, and accepting only bytes that hash to it, lets the decision and the arrival happen at different times without weakening either.

## Entities

| entity | holds |
|---|---|
| `media_delivery_request` (connector record) | `episode`, `target`, `title`, `mime_type`, `bytes`, `sha256`, `seconds?`, `nature: rendering`, `made_with?`, `approval_state` |
| `target` | `{ kind: "piece", name? }` for an entry under `media:`, or `{ kind: "film_version", film, version }` for a version its `film.json` already lists |
| delivery outcome | `address` (`miadi-media:<sha256>`), `open`, the commit, and who approved |

States of a request: `awaiting_approval`, `declined`, `revision_requested`, then once approved the receipt's outcome: `awaiting_bytes`, `delivered` or `failed`. `awaiting_bytes` ends after 7 days without bytes, and the piece can then be asked for again.

## Behaviour

### Asking: `request_media_delivery`

1. The client names the episode, the title and the target, and either gives a file field or states `sha256`, `bytes` and `mime_type`.
2. The episode is read through Miadi as the person. A person who may not read it is refused, as in `list_episode_media`.
3. When a file field is given, the connector reads the URL once to count the bytes and compute the SHA-256, and keeps none of them. It accepts an `https:` URL only, on a host named in its configuration (`MIADI_DELIVERY_FILE_HOSTS`, by default the hosts under `oaiusercontent.com`), checks each redirect the same way, and stops at the largest size (`MIADI_DELIVERY_MAX_BYTES`, 100 MiB).
4. `nature` has one value, `rendering`. The tool's description says a recording of a person, a take, a capture or a file of a ceremony is not delivered here, and a file name or a path that says so is refused. Miadi then compares the bytes with the private recordings ("What is private", below), at the request, at the approval, and again before the bytes are read.
5. For a film version, `film.json` must list the version, the version must carry no `media` yet, and when `made[]` holds the render's SHA-256 the piece must match it.
6. The record is written with `approval_state: awaiting_approval`. The temporary URL is never written in the record, in a log or in an answer. The process may keep it in memory for the time the request waits. The record keeps the URL's host and when it answered.

### Deciding

The card and the approval page use the connector's existing decisions. The consequence sentence reads: "Stores <title>, from the file <file name> (<size>, <type>), for Episode <n>, writes its address in <record> and pushes the commit. Any person signed in to Miadi who has the address can open it." When the episode is readable without signing in, the page says the episode's page will name the piece to visitors, and that the piece itself still asks for a sign-in.

### Bringing the bytes

1. On approval, when the URL is still in memory and still answers, the bytes are read at once and the request goes to step 3.
2. Otherwise the request becomes `awaiting_bytes`, and `get_run_result` says what brings them: call `deliver_media` with the request and the file again (ChatGPT), or send the file with `PUT` to `https://mcp.sanctuaireagentique.com/deliveries/<request id>` with the client's own Miadi token (an agent on a machine). Only the person or the agent who asked can bring them.
3. The connector passes the bytes to Miadi's episode door as they come and keeps none. Miadi writes them to a temporary file while their SHA-256 is computed. A size or a digest that differs ends the act, the temporary file is removed, and the request stays `awaiting_bytes` with the reason.
4. Miadi stores the piece and writes the record. The connector holds no storage credential.

The approval happened earlier, so the approver's token is gone when the bytes arrive. At the decision the connector calls Miadi's door with the approver's own token. Miadi checks that this person has the write tier, and answers a **signed delivery**: this episode, this place in it, this SHA-256, this size, this approver, for 7 days. The bytes come with that signed delivery and no token. It lets in nothing but the approved bytes, at the approved place, and Miadi reads the approver's right again when they arrive.

The signature is made with a secret of its own. The app makes it at the first approval, in a folder and a file that only its account reads (`MIADI_MEDIA_DELIVERY_DIR`, else `miadi-media-delivery` in that account's state folder). The daily backup of the factory's data does not copy it. A copy of that account's whole home does, so it is kept as closed as the home. It comes from no token, because agents carry tokens. Beside it, Miadi keeps the list of what people approved, and takes bytes only for a delivery that is signed and in the list. A secret that another account could read is replaced, which ends the approvals that still wait.

What this prevents: an agent or a person who holds the shared writer token, or who runs in another account of the host, cannot make a delivery in anybody's name. What it does not prevent: an agent of the app's own account can read the secret and write in the list, so it can still sign as somebody, and it can write in the Chronicle by hand as well. Whoever holds the writer token can still store a piece through the media door, in the factory's name and in no person's, and that piece enters no episode.
The first version of this specification gave the connector a service token that writes in every episode. It holds none.

### Miadi's door: `/api/chronicle/episodes/<ref>/media`

- `POST` with the description and `dry_run: true` answers what would be written, or why it is refused, to a signed-in person who reads the episode.
- `POST` with the description, by a person with the write tier, answers the signed delivery. The shared tokens and a call from the host itself approve nothing.
- `PUT` with the bytes and the header `X-Miadi-Delivery` delivers them. Every reason the episode's record has to refuse is found before a byte is read.
- It stores through the media door (`PUT /o` of `@miadi/media-door`, on the host), so placement and providers stay in one place, then writes one of the two records: an entry under `media:` in `episode.yaml`, or `versions[].media` in `film.json`. Never both: `film.json` is the one place a film's address is written.
- It writes only its own field and leaves the rest of the file as it was. When the same digest is already recorded there, it answers what exists and commits nothing.
- It commits that one file, with the approver as the one who decided. A record with changes nobody committed is refused rather than committed for its author, and other files of the episode stay out of the commit.
- When the piece was stored and the record could not be written, it answers so with the address. Asking again finishes the record, because storing the same bytes twice keeps one object.

## What is private

One function decides it for Miadi's episode door, the media door's `PUT /o` and the `miadi-media` command: `refusePrivateMedia` in `@miadi/inquiry-weave` (`src/private-media.ts`).

- The nature is `rendering`, and no name or title says a take, `captures/`, `ceremonies/` or `companion/`. Case does not matter.
- The bytes are not those of a private recording: no file of the same size and the same SHA-256 is under a `captures/`, `ceremonies/` or `companion/` folder of the whole Chronicle, or under a folder the host names in `MIADI_PRIVATE_MEDIA_DIRS` (paths separated by a colon). A folder whose name holds the word captures counts as one (`04-captures/`, `captures-261012/`), and a file named as a take is compared wherever it lies in the Chronicle. Links are followed.
- The question's shape and the asker's right are read first, so nothing that is refused for another reason reads those folders. Questions that come together share one reading, and one that comes during a reading waits for the next.
- When one of those folders cannot be read, nothing was compared. The piece is refused (`not_compared`, 503) and the answer says why. The host's own log names the folder, and the answer does not.
- A recording that was cut or converted has other bytes and passes. That is why the card says the file's name, and why a person decides.

## Creative Advancement Scenario: a song made in ChatGPT reaches its episode

**User Intent**: Guillaume wants a finished song to be in the episode that asked for it.
**Current Reality**: the file is in a ChatGPT conversation, and the episode does not name it.
**Natural Progression Steps**:
1. He says which episode. ChatGPT calls `request_media_delivery` with the file.
2. The card shows the title, 4.1 MB, `audio/mpeg`, the episode, and that signed-in people can open it. He approves two hours later.
3. ChatGPT calls `deliver_media` with the same file. The digest matches.
4. The answer gives `https://media.sanctuaireagentique.com/<n>/<name>`, and `list_episode_media` lists the song.
**Achieved Outcome**: the episode holds the song at one address, and its record says who asked, who approved and which commit wrote it.

## Creative Advancement Scenario: a film's earlier version

**User Intent**: a client agent on the machine that rendered v3 of a film makes it available beside v4.
**Current Reality**: `film.json` lists v3 with its SHA-256 and no `media`.
**Natural Progression Steps**: the agent asks with `{ kind: "film_version", film, version: "v3" }` and the digest it computed. A person approves. The agent sends the file with `PUT`, and the digest matches both the approval and `made[]`.
**Achieved Outcome**: `/<n>/<film>/v3` opens, and the version in force is still v4.

## What proves it

Each line has its test: `packages/inquiry-weave/test/media-holding.test.mjs`, `tests/episode-media-delivery.test.mjs`, `packages/connector/test/delivery.test.mjs`, and `tests/media-delivery-end-to-end.test.mjs`, which joins the connector to Miadi's door.

- A request, listed before any decision, leaves the storage's records and the episode's folder unchanged.
- Bytes that differ by one from the approved piece are refused, and no temporary file remains.
- A person who may not read the episode is refused, and so is a request whose file is named as a take or a capture.
- A recording of `captures/` sent under its own name or another is refused at the request, and no person is asked.
- A delivery signed with a key made from the writer token is refused, and so is one signed with the app's own secret that nobody approved.
- A second approval, or bytes brought twice, writes one entry and one commit.
- No URL given by a client appears in the ledger or the logs.
- Neither tool creates a share. A link for a person without an account stays that person's own act.

## Order of the work

1. Measure, in ChatGPT with a tool that stores nothing: the host of `download_url`, how long it answers, the largest file, and whether calling the tool again gives a new URL for the same file. If it does not, ChatGPT needs the approval while the URL lives, and the card says until when.
2. Measure the largest body the tunnel accepts. Done: 100 MiB.
3. Miadi's episode door, with its `dry_run`. Done.
4. `request_media_delivery`, its card, its page and its run, then `deliver_media` and `PUT /deliveries/<id>`. Done.
5. The kit's client plugin names the act.

## Relationship to other specifications

- [`media-provider.spec.md`](./media-provider.spec.md) holds the storage, the placement and the door. This one adds a way in, under its rule "Never public without sign-in".
- jgwill/Miadi#1267 asks that each act on the factory has its tool. Delivering a piece is one of them.
- jgwill/miadi-orchestration-kit#255 holds the film's workspace, the writer of `film.json`.

## Held

1. Whether a stored piece should ask for the audience of the episode that holds it. Today a sign-in is enough at the door. This belongs to jgwill/Miadi#1218, and the card says what is true when it is shown.
