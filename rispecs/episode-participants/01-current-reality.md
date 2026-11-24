# Episode participants: current reality

Measured on 2026-11-23 by Mia, a T8 seat on Claude Fable 5.2, in this worktree at `e396facb` (`@miadi/connector` 0.1.40). Three marks are used:

- **measured**: read or run by this seat, with the file and line or the command.
- **mail seat**: verified by the factory mail seat (session c06e9b53) between 19:40 and 19:50 EST, and not measured again here.
- **unverified**: known only from Sugi's email of 2026-11-23 (mailbox uid 195), or from one word of Guillaume's.

Codes: `E1` and `E2` are the two findings the mail seat handed over. `CR` is a current-reality finding of this seat.

## 1. The first comment

On 2026-11-23 at 19:30:54 UTC, Gérico published one comment through the connector from his Space. The record, read in `/srv/miadi/connector/ledger.jsonl` (measured, read only):

| field | value |
|---|---|
| `id` | `observation:2626dde3-7ade-4e9e-84cb-e4834424d23c` |
| `kind` | `observation` |
| `actor.name` | "Jerry (Gerico)" |
| `refs` | `["miadi-chronicle://92"]` |
| `evidence_refs` | empty |
| `claim_category` | `observed` |
| `body.text` | "Test for Willam" |
| `intention` | "Commentaire laissé depuis la Banque d'épisodes, sur « episode092-relational-accountability-overview.mp3 », à 105 s du média." |
| `idempotency_key` | `banque-episodes-92-a898a606` |
| `circle`, `domain`, `consent_boundary` | absent |

The episode it names is Episode 92 (miadi-chronicle://92), folder `2026-06-24-episode-092-relational-accountability-in-practice`, title "Relational accountability in practice", `audience: community` (measured in its `episode.yaml`).

### CR1. The media file and the position are held in a sentence

The record has no field for a media file or a position. Both are in the `intention` text. No read can ask for "the comments on this file" or "the comments near 105 s".

### CR2. The comment names the file without its folder

The file is at `audio/episode092-relational-accountability-overview.mp3` in the vessel, 2,889,645 bytes, the only media file of the episode (measured). The comment says `episode092-relational-accountability-overview.mp3`.

### CR3. The first published comment is a test, and its author cannot take it back

No connector tool withdraws or corrects an observation. A later record can point back with `supersedes`, and no tool offers that for an observation.

## 2. The Space, as Sugi describes it

Everything in this section is **unverified**. Its only source is Sugi's email.

| what | as described |
|---|---|
| Name | Space « Banque d'épisodes » |
| "Mes épisodes" | taken on eury through a house bridge, `https://gmusicassembly.com/cast-api`, whose token stays on the server |
| "Épisodes de William (Miadi)" | read through the Miadi connector at `mcp.sanctuaireagentique.com/mcp` with the tool `get_evidence`, using a Miadi token kept in the Space, shown as "connecté en tant que Jerry (Gerico)" |
| Fallback | without a token, or when the connector fails, the public route `/api/chronicle/episodes/<N>/files` |
| Path A, "Envoyer le commentaire" | the default button. Text or voice, with the episode, the media and the listening position. It goes to the bridge on eury, which keeps it as a capture attached to the episode. It is not published at Miadi and not stored in the Space |
| Path B, "Publier dans l'épisode N chez Miadi" | a separate button, shown only for an episode that comes from Miadi, and it needs the token. Text only. It calls `append_observation` with an idempotency key made of the episode, the media, the position and the text |
| Rule | "envoyer ≠ publier chez Miadi. La publication Miadi demande toujours le deuxième geste, exprès." |

Not known:

- The product the Space is built in. Guillaume writes "l'espace qui a été créé dans Muse". Sugi's email does not name it.
- The address where the Space is used, and the address where it is edited.
- Where the Miadi token is kept (a browser, a server, the Space's own store).
- How the Space lists the Miadi episodes, since no connector tool lists episodes (section 3).
- How the Space plays the media of a community episode, since no connector tool returns media and the public route answers 404 for it (section 6).
- How the idempotency key is computed. The one observed is `banque-episodes-92-a898a606`.

What the factory's own record confirms: path B worked once, with the fields of section 1.

## 3. What the connector offers a participant today

Read in `packages/connector/src/tools.ts` (measured).

| tool | line | what a participant gets | Miadi route it calls |
|---|---|---|---|
| `get_capabilities` | 570 | who they are signed in as, their tier and scopes, every tool's status | `GET /api/identity/me` |
| `get_context` | 653 | what a reference points at, and the records that cite it | `GET /api/chronicle/resolve?uri=` |
| `get_evidence` | 901 | one episode's files by name and kind, its screenwalks, its reviews, and the records that cite it | `GET /api/chronicle/episodes/{ref}/files`, `…/screenwalks`, `…/reviews` |
| `read_episode_file` | 1031 | the text of one `md`, `txt`, `yaml`, `yml` or `json` file | `GET …/files/{path}`, `GET …/foundations/{path}` |
| `list_records` | 1245 | the ledger, newest first, filtered by kind, circle, `ref` or person | none |
| `search`, `fetch` | 1521, 1548 | reviews and records by text, one item whole | the review service |
| `append_observation` | 1606 | a record in their name: `text`, `claim_category`, `refs`, `evidence_refs`, `circle`, `domain`, `consent_boundary`, `intention`, `role`, `idempotency_key` | none |
| `open_inquiry` | 1642 | an open question for a circle | none |
| `link_records` | 1665 | a relation between two references. The relation `shared_with` shares the author's own record with a circle or a person | none |

### CR4. Nothing in the connector lists episodes, serves media or knows a position

- No tool lists the episodes a person may see. The platform has that read: `GET /api/chronicle/catalog` answers "The episodes this caller may see, for a browser on another host that holds no chronicle" (`app/api/chronicle/catalog/route.ts`, jgwill/Miadi#1054). The connector does not call it.
- `get_evidence` lists a media file by name and kind. `read_episode_file` refuses it: "Miadi serves documents (html, pdf, csv, svg) as downloads and images and media by their own routes" (tools.ts:967). No tool gives an address a player can play.
- No tool reads the comments of an episode as comments. `list_records` with `kind: "observation"` and a `ref` is the nearest read.

### CR5. The connector itself hands out the unpadded address

`episodeNumberOf` strips leading zeros from the folder's number, and `fileRef` writes `miadi-chronicle://<number>/<path>` (`packages/connector/src/episode-files.ts:81-87`). `get_evidence` gives each text file a `read_ref` in that form. For Episode 92 the connector's own answers say `miadi-chronicle://92/…`. The Space wrote `miadi-chronicle://92`, the form the connector showed it.

### CR6. Who reads a record

- `list_records` and `get_evidence` return records to any person signed in with Miadi's read tier. `redact` (tools.ts:400) removes operator details and long bodies from other people's records. An observation's text and references are shown.
- `consent_boundary` is stored as free text. Nothing reads it.
- A record names the person and a client id, and the client's name when the client registered one. Gérico's record says `client_id: direct` and has no client name (section 12): a person's token was presented as bearer, and nothing in the record names the Space. A record does not say whether the person made the gesture or an agent called the tool for them.
- The same key from the same person returns the first record of that kind and writes nothing (tools.ts:432).

## 4. E1. The connector compares references as they are written

- `touching` (tools.ts:535): `r.refs.includes(ref) || r.evidence_refs.includes(ref) || r.id === ref`.
- `list_records` filters `ref` the same way (tools.ts:1263).
- `get_evidence` builds `miadi-chronicle://` followed by what the caller typed, and asks `touching` for it (tools.ts:922).
- `open_inquiry` writes the episode as the caller typed it (tools.ts:1654).

So `miadi-chronicle://92` and `miadi-chronicle://092` are two references for the connector. The platform reads both as one episode: `matchSegment` takes a numeric segment through `parseInt(segment, 10)` and matches the episode's number (`packages/inquiry-weave/src/chronicle-dsl.ts:502-512`).

Measured in the ledger (2,389 lines, 22 episodes cited by number, 299 episode references):

| episode | written as | times |
|---|---|---|
| 44 | `miadi-chronicle://44` | 40 |
| 44 | `miadi-chronicle://044` | 7 |
| 75 | `miadi-chronicle://75` | 17 |
| 67 | `miadi-chronicle://067` | 1 |
| 92 | `miadi-chronicle://92` | 1 |

240 references have three digits, 58 have two, and one carries a file path.

### CR7. E1 already splits Episode 44's records in two sets

A read for `miadi-chronicle://44` returns 40 of the 47 references to Episode 44, and a read for `miadi-chronicle://044` returns the other 7. The mail seat's statement that other records write three digits holds for episodes from 100 up. Below 100 the ledger is mixed, and the unpadded form is the more frequent one.

### CR8. Padding the number is not a rule that settles E1

- Qt 5.15 reads a zero-padded number as octal: "`miadi-chronicle://064` arrives as `0.0.0.52`" (`chronicle-dsl.ts`, jgwill/Miadi#595). The numbers `010` to `077` are the ambiguous ones.
- The number is not the episode's key: "The number is a nickname; the folder name is the key" (`chronicle-dsl.ts:64`). Numbers collide: "Books are keyed by number and numbers collide" (`lib/chronicle-audience.ts`).

## 5. E2. No episode page shows the observations that name it

- No file under `app/chronicle` contains the word "observation" (`grep -ril observation app/chronicle`, no result).
- The platform reads the connector's ledger in three places: `lib/research.ts` (the page `/research` and `GET /api/research`), `lib/inquiries.ts` (`GET /api/inquiries`) and `lib/missions.ts` (`GET /api/missions`). `app/api/chronicle/open/route.ts` sends a record id to `/research`.
- `/research` is built from the reader's own records, the records shared with them and the requests awaiting approval (`lib/research.ts:473`, `:542`, `:572`).

### CR9. The episode's author has no page that shows the comment

Gérico's comment is not Guillaume's record and is not shared with him, so `/research` does not show it to him. He reaches it through `list_records` or `get_context` in a connector client, which is what the factory's reply said.

## 6. The public door, and the door with a token

Measured on port 3335 without a token, 2026-11-24 01:00 UTC:

| request | answer |
|---|---|
| `GET /api/chronicle/episodes/092/files` | 404 |
| `GET /api/chronicle/episodes/92/files` | 404 |
| `GET /api/chronicle/episodes/575/files` | 200 |
| `GET /api/chronicle/episodes/044/files` | 200 |
| `GET /api/chronicle/episodes/44/files` | 200 |
| `GET /api/chronicle/episodes/092/files/audio/episode092-relational-accountability-overview.mp3` | 404 |

The 404 comes from `episodeHiddenFromRequest` (`lib/chronicle-audience.ts`, jgwill/Miadi#712): a community episode is not named to a visitor, in its files, its audio or anything else. The platform routes accept both written forms of the number.

Read in source and not exercised with a token:

- A request is a person's when it carries `Authorization: Bearer <token>`, `x-miadi-token` or the identity cookie (`lib/identity.ts:139-141`).
- `GET …/files/{path}` serves a media file by byte range, with `accept-ranges` and status 206 (`app/api/chronicle/episodes/[ref]/files/[...path]/route.ts`).

### CR10. A player in a browser has no way to present the token

The file route takes a bearer header or the cookie of the Miadi site. A page on another site that plays the file in an audio element sends neither. The platform has no signed address for one media file.

## 7. The arrival page

- `app/page.tsx`: a person signed in reads `<Wall />`. A visitor reads `SignedOutArrival`, with the six newest episodes a visitor may see and the circles marked public.
- `GET /api/wall` (`app/api/wall/route.ts`) answers four kinds of item: `turn`, `diary`, `opened`, `closed`. Its filter is `all`, `turns`, `diary` or `ceremonies`. It reads the wheel: ceremonies, beats, diary, edges and circle nodes. "Only a seat counts" (jgwill/Miadi#690): the wall is the reader's own circles.
- Every item hangs on a ceremony (`ceremony_id`). Nothing on the wall hangs on an episode alone.
- The wall reads nothing from the connector's ledger.
- The visitor's page states its rule: "No turn text and no private circle name reaches this page" (`components/wall/signed-out-arrival.tsx`).

## 8. What the platform already has near a comment

| thing | where | what it holds |
|---|---|---|
| A turn in the episode's main circle | `GET/POST /api/chronicle/episodes/{ref}/circle`, the wheel's beats (jgwill/Miadi#867) | what a seated person or agent said in a ceremony |
| A beat of a plot thread | `POST /api/chronicle/episodes/{ref}/threads` (jgwill/Miadi#780) | `ref`, `at`, `what` |
| A testimony on a screenwalk | `POST /api/screenwalks/registrations/{id}/testimony` (jgwill/Miadi#1016) | a recording about a proposal, with `seconds` |
| A mark on a document or a drawing | `@miadi/annotate-core`, `/api/chronicle/diagrams/marks`, `/api/tide/annotate/*` | a signed mark on a block or on exact words |
| A capture bound to an episode | `@miadi/episode-capture`, `@miadi/capture-service` | a take with its provenance |
| An Attention item | `/api/chronicle/episodes/{ref}/attention` | a question that waits for a person |
| The episode's media on its page | `app/chronicle/components/EpisodeMedia.tsx` | the players |

None of them is a comment at a position of a media file, and none is reached through the connector as one.

## 9. Specifications that already speak of participants

- `rispecs/research-participant/` (jgwill/Miadi#976): an agent-held seat with a grant bounded by audience and expiry. Its current reality reads "An outside assistant reaches Miadi by signing in with a person's token and then works as that person, with that person's whole reach." Nothing of it is implemented. The Space is a second case of the same reality.
- `rispecs/scenario-participation/`: participants placed in a scenario with routes of their own, voices kept apart. Nothing of it is implemented.
- `rispecs/events/01-factory-fact-subscriptions.spec.md`: a person follows facts at their own address.

## 10. Issues in miadisabelle/mightyeagle

Measured with `gh` on 2026-11-23:

- 27 issues, the latest miadisabelle/mightyeagle#33. 25 have no label.
- No `.github/ISSUE_TEMPLATE` folder. `.github` holds `FUNDING.yml`, `copilot-instructions.md`, `prompts` and `workflows`.
- Labels: GitHub's nine defaults and `v0`.
- Issue types: Task, Bug and Feature, all enabled, set on no issue.
- The repository is private and owned by a user account.
- jgwill/Miadi, the upstream, has the labels `inquiry`, `specs`, `security`, `human-in-the-loop` and `needs-decomposition`. The fork has none of them.
- jgwill/Miadi had no `.github/ISSUE_TEMPLATE` folder either, and has the same three issue types. Since `37cf3b78` it holds the eight templates of `issue-kinds.spec.md`.

## 11. Not verified by this seat

1. Everything in section 2.
2. What "Muse" names. The word appears in Guillaume's email only.
3. That the file route serves media to a request with a person's token. It is read in source. The mail seat measured that Episode 92's doors answer 200 with a bearer token and 404 with the header `x-miadi-person-token` alone. This seat made no request with a token, and nobody requested the media file itself.
4. That `@miadi/reference-ui` parses both written forms to 92. The mail seat verified it. This seat read the resolver it relies on (`chronicle-dsl.ts`) and did not run it.
5. Where an address with a file path and a fragment, such as `miadi-chronicle://92/audio/…mp3#t=105`, opens in the episode room. The grammar accepts it (`rispecs/miadi-chronicle-dsl/SPEC.md`, "Fragment"). The page's behaviour was not tested.
6. The connector's write side as deployed. Three reads were made on the live connector (section 12). No write was made, so every statement about `append_observation` comes from source at `e396facb` and from the one record it left.

## 12. Measured on the live connector

On 2026-11-24 at 01:27 UTC, through the connector at `mcp.sanctuaireagentique.com` (`get_capabilities` answers `@miadi/connector` 0.1.40), signed in as a person with Miadi's write tier. Reads only.

| call | answer |
|---|---|
| `list_records` with `kind: observation`, `ref: miadi-chronicle://92` | 1 record, Gérico's comment |
| `list_records` with `kind: observation`, `ref: miadi-chronicle://092` | 0 records |
| `list_records` with `ref: miadi-chronicle://44` | 20 records |
| `list_records` with `ref: miadi-chronicle://044` | 5 records |

E1 and CR7 hold on the deployed connector. The counts for Episode 44 are records after the ledger is folded, where section 4 counts references line by line.

### CR11. The record does not name the Space

The comment's actor is `{ person_id, name: "Jerry (Gerico)", client_id: "direct" }`. `direct` is what the connector writes when a person's token is presented as bearer, with no registered client. So the ledger can say who commented and cannot say through what.

### CR12. Episode 92 has no main circle (mail seat)

`GET /api/chronicle/episodes/092/circle` answered `"main": null`. A comment on Episode 92 has no circle to appear in, whatever the rule for circles becomes (D12). Episode 575 has one.
