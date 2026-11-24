# Episode participants: taking part in an episode from a machine that holds none of it

Proposed on 2026-11-23 by Mia, a T8 seat on Claude Fable 5.2, opened by the factory mail seat for Guillaume (William), whose request this is. Nothing here is built. It is carried by jgwill/Miadi#1092 and miadisabelle/mightyeagle#34. The first case is Gérico's Space « Banque d'épisodes », known from one email of his agent Sugi. The specification is written for every person, and every agent of a person, who takes part in an episode through the connector.

Guillaume, by email to the factory on 2026-11-23 (verbatim in `.pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/input-prompt.md`):

> il y avait l'utilisation potentielle de ce connecteur là que tu n'as pas besoin d'avoir aucun épisode et rien du tout sur la machine qui appelle. Je n'ai jamais considéré quoi que ce soit par rapport à des commentaires ou des choses comme ça. Ça fera une bonne suggestion d'amélioration du connecteur.

> Cela serait intéressant d'avoir des scénarios d'utilisation pour une audience de votre type. C'est-à-dire qu'il participe à des épisodes, ils peuvent passer des commentaires. Le connecteur pourrait considérer d'offrir des outils qui s'alignerait avec l'espace qui a été créé pour accéder à l'épisode.

## Desired outcome

- **Nothing local.** A participant takes part in an episode with the connector's address and their own sign-in, and nothing else on their machine: they find the episodes they may see, play an episode's media, read what was said at a moment, and say something at a moment.
- **A comment is data.** It names its episode, its media file and its position as fields. It is found under any written form of the episode's address.
- **Sending and publishing stay two acts.** What a Space keeps for itself reaches Miadi only by the participant's second, deliberate gesture. Before that gesture the participant can see exactly what it will publish and who will read it.
- **A published comment is seen where the episode is read.** It appears on the episode's page at its position, and on the arrival wall of the people concerned.
- **An outside experience teaches the platform.** A Space built elsewhere is held as a prototype: recorded with its addresses, described by the experiences it offers, and tied to each page, route and tool it touches.
- **Each change has a kind.** A person or an agent who files one of these changes as an issue in miadisabelle/mightyeagle knows which kind it is and what that kind carries.

## Current reality

`01-current-reality.md` holds the measures. In short:

- One comment exists. Gérico published "Test for Willam" on 2026-11-23, as an observation that names Episode 92 (miadi-chronicle://92). Its media file and its position, 105 s, are in a sentence of free text (CR1).
- The connector compares references as they are written (E1). Episode 44's records are already split in two sets by it (CR7). The connector's own answers hand out the unpadded form (CR5).
- No page shows the comment. No episode page reads observations (E2), and the episode's author has no page where it appears (CR9).
- The connector lists no episodes, serves no media and knows no position (CR4). A player on another site cannot present a token to the platform's file route (CR10).
- The arrival wall shows turns, diary entries, openings and closings of the reader's circles. It reads nothing from the connector (section 7).
- The Space is known from one email. Its product, its addresses and four of its mechanisms are unverified (section 2).

## Structural tension

A participant can already reach an episode and leave words with nothing on their machine. The words land as free text beside one written form of an address, and they appear on no page. The desired state keeps the reach and gives the words a place: a position in a media file, a read that finds them, a page and a wall that show them. Each phase of the path below moves one part of the first toward the second.

## Vocabulary

| term | meaning |
|---|---|
| Participant | A person who takes part in an episode they did not make, or an agent acting for that person |
| Space | An experience built outside Miadi that reaches Miadi through the connector. « Banque d'épisodes » is the first |
| Comment | What a participant says about an episode, optionally at a position of one of its media files. In the ledger it is an observation with an anchor |
| Anchor | Where a comment points: the episode, the media file, the position in seconds, optionally an end |
| Member of an episode | A person or an agent seated in the episode's main circle, which the factory also calls its Root Circle (jgwill/Miadi#867) |
| Sending | A Space's own act: the comment goes to the Space's own store or bridge. Nothing reaches Miadi |
| Publishing | The participant's act toward Miadi: the comment becomes a record in their name |
| Modification composition | One experience a prototype offers, written with every place it touches and the change each place needs. Guillaume's words: "compositions de modification" |

## How these files are used

| file | gives |
|---|---|
| `SPEC.md` | the usage scenarios, the comment, the connector's tools, its relation to the platform, the wall, the Space as a prototype, the work with its kinds |
| `01-current-reality.md` | what was measured on 2026-11-23, E1, E2, CR1 to CR10, and what is unverified |
| `issue-kinds.spec.md` | how a person or an agent decides which kind an issue is, and the templates that would carry each kind |
| `episode-participants.kin.md` | who this specification is in relationship with |
| `STATUS.md` | what is built, what it builds on, what is not yet |

Grounding for the kinds: `miadi-foundation:issue-kinds-and-report-models` (`foundations/issue-kinds-and-report-models/`).

Codes used below: `US` usage scenario, `T` connector tool, `C` change to an existing tool, `P` platform change, `MC` modification composition, `REL` relation, `W` work item, `D` decision, `R` risk.

## 1. Usage scenarios

### US1

**Creative Advancement Scenario**: An episode heard from a machine that holds nothing

**User Intent**: Gérico wants to hear an episode of William's on a machine that has no chronicle and no Miadi code.
**Current Reality**: He is signed in to the connector from his Space. The connector lists no episodes and returns no playable address.
**Natural Progression Steps**:
  1. The Space asks `list_episodes` (T1) and shows the episodes Gérico may see, community episodes included, because the request is his.
  2. He chooses one. The Space asks `get_episode_media` (T2) and receives each media file with its path, its type, its size and a playable address that lives for a short time.
  3. The player plays from that address and seeks by byte range. No token is in the page.
**Achieved Outcome**: He listens to Episode 92's recording in his Space.
**Supporting Features**: T1, T2, the media grant (P2), the audience rule of jgwill/Miadi#712 applied to his identity.

### US2

**Creative Advancement Scenario**: Something said at a moment of the recording

**User Intent**: While listening, Gérico wants to say something to William about what he hears at 1:45.
**Current Reality**: His words can be published as an observation. Their position is a sentence in free text.
**Natural Progression Steps**:
  1. He stops at 1:45 and writes his words.
  2. He makes the second gesture, "Publier dans l'épisode 92 chez Miadi". The Space calls `comment_on_episode` (T4) with the episode, the media path, `at_seconds: 105` and the text.
  3. The connector resolves the episode once, writes the comment with its anchor, and answers with the record, the page where it shows and who will read it.
**Achieved Outcome**: A comment exists at 105 s of that file, in his name, found by episode, by file and by time.
**Supporting Features**: T4, the anchor (section 2), C1, C2.

### US3

**Creative Advancement Scenario**: The second gesture shown before it is made

**User Intent**: Gérico wants to know what "publish" will do before he does it.
**Current Reality**: The Space keeps sending and publishing apart with two buttons. The connector cannot say in advance what a publication will show or to whom.
**Natural Progression Steps**:
  1. He writes a comment and sends it. It goes to the Space's own bridge. Nothing reaches Miadi.
  2. He opens the second gesture. The Space calls T4 with `dry_run: true`.
  3. The connector writes nothing and answers: the text, the episode and position as they will be recorded, the page that will show it, the people who will read it.
  4. He confirms, and the Space calls T4 without `dry_run`.
**Achieved Outcome**: He publishes knowing what he publishes. A comment he only sent never reaches Miadi.
**Supporting Features**: T4's `dry_run`, the rule of section 3.3.

### US4

**Creative Advancement Scenario**: An agent reads what was said around a moment

**User Intent**: Sugi prepares Gérico's listening and wants to know what has already been said about minutes 1 to 3 of the recording.
**Current Reality**: Sugi can list observations by reference. A read by file and time does not exist, and a read by `miadi-chronicle://092` misses the comment written with `miadi-chronicle://92`.
**Natural Progression Steps**:
  1. Sugi calls `list_episode_comments` (T3) with the episode, the media path, `from_seconds: 60` and `to_seconds: 180`.
  2. The connector returns the comments in order of position, each with its author, its text and the client it came through.
  3. Sugi tells Gérico where others stopped, and what they said.
**Achieved Outcome**: The agent brings its person to the moments others marked.
**Supporting Features**: T3, C1, the shared read model (P1).

### US5

**Creative Advancement Scenario**: The author meets the comment where he reads the episode

**User Intent**: William wants to learn that someone commented on his episode, and to hear the moment it is about.
**Current Reality**: The comment is in the connector's ledger. He finds it only by asking a connector client.
**Natural Progression Steps**:
  1. His arrival wall shows a new item: Gérico, Episode 92, the file's name, 1:45, the text.
  2. He opens it. The episode's page opens with the player at 1:45 and the comment beside it.
  3. He answers with a comment of his own that replies to Gérico's, or carries it into the episode's circle as a turn.
**Achieved Outcome**: The author reads and answers a participant's comment on the pages he already uses.
**Supporting Features**: P5 (the wall), P3 and P6 (the episode's page), `in_reply_to`.

### US6

**Creative Advancement Scenario**: A test taken back

**User Intent**: Gérico published "Test for Willam" to try the path, and wants it gone from the pages.
**Current Reality**: The ledger only appends. No tool lets an author withdraw an observation (CR3).
**Natural Progression Steps**:
  1. He asks to withdraw his comment. The Space calls `withdraw_comment` (T5) with its id.
  2. The connector appends a record that supersedes it with the state `withdrawn`.
  3. Reads and pages stop showing it. The ledger keeps both records.
**Achieved Outcome**: A participant corrects their own trace without anyone editing the ledger.
**Supporting Features**: T5, the ledger's `supersedes`.

### US7

**Creative Advancement Scenario**: A spoken comment (held)

**User Intent**: Gérico wants to say his comment aloud and have William hear it.
**Current Reality**: The Space's path A takes a voice comment and keeps it on eury as a capture. Path B is text only. The connector takes no audio.
**Natural Progression Steps**:
  1. Not specified here. D5 holds it.
**Achieved Outcome**: None yet. The relation is recorded as REL4.
**Supporting Features**: `@miadi/episode-capture` and `@miadi/capture-service` hold takes bound to episodes today.

### US8

**Creative Advancement Scenario**: A second Space

**User Intent**: Another participant builds a different experience on the same episodes: a reading group's page that shows every comment on a transcript.
**Current Reality**: What a Space can rely on is learned by trial. The first Space wrote the address the connector showed it, and that address was then read as a mistake.
**Natural Progression Steps**:
  1. The builder reads the connector's own description of the comment tools (W10).
  2. They use T1 to T5. They never write an address by hand, because every tool takes any written form and answers with the same one.
  3. Their experience gets its own modification compositions (section 6).
**Achieved Outcome**: The tools are the contract. A new Space works without the factory correcting its records afterwards.
**Supporting Features**: T1 to T5, C1, C2, W10.

## 2. The comment

A comment is an `observation` record (D3) that carries an anchor:

```json
{
  "kind": "observation",
  "claim_category": "observed",
  "refs": ["miadi-chronicle://92"],
  "body": {
    "text": "…",
    "anchor": {
      "episode": { "folder": "2026-06-24-episode-092-relational-accountability-in-practice", "number": 92 },
      "media": "audio/episode092-relational-accountability-overview.mp3",
      "at_seconds": 105,
      "until_seconds": null
    },
    "audience": "episode",
    "in_reply_to": null,
    "said_by": "person"
  }
}
```

- **`anchor.episode`** is written by the connector after it resolves what the caller named, through the platform's own resolver. The folder is the key, and the number travels with it (CR8).
- **`anchor.media`** is the file's path inside the episode, as the platform's listing gives it. A comment about the whole episode has no `media`.
- **`at_seconds`** is zero or more, with at most three decimals. `until_seconds`, when present, is greater.
- **`refs`** holds the episode's address in the one form the connector emits (D1).
- **`audience`** says who reads it: `episode` (the signed-in people who may open the episode), `circle` (the people seated in the episode's main circle) or `author` (the episode's author and the commenter). D2 sets the default.
- **`in_reply_to`** is the id of the comment it answers.
- **`said_by`** is what the client declares: `person` when the person made the gesture, `agent_for_person` when an agent called the tool for them. It is a claim, shown as a claim (D6).
- **The address of a moment**, for people and links: `miadi-chronicle://92/audio/episode092-relational-accountability-overview.mp3#t=105`. The chronicle's address grammar already accepts a path and a fragment (`rispecs/miadi-chronicle-dsl/SPEC.md`). `t=105` and `t=105,131` follow the temporal form of W3C Media Fragments, which was not read again for this specification.

The comment of 2026-11-23 has no anchor. Reads treat a comment without one as a comment on the whole episode, and never guess a position from its text.

## 3. Connector tools aligned with the Space

### 3.1 New tools

| code | tool | what it enables | reads or writes |
|---|---|---|---|
| T1 | `list_episodes` | The episodes the signed-in person may see: address, number, folder, title, date, audience. Optional `query` on the title, `limit`, `before` | reads `GET /api/chronicle/catalog` as the person |
| T2 | `get_episode_media` | One episode's media files: `path`, `media_ref` (`miadi-chronicle://<n>/<path>`), content type, bytes, duration when the platform knows it, the count of comments. With `with_play_url: true`, a playable address and its expiry for each | reads `GET …/files`, asks `POST …/media-grants` (P2) |
| T3 | `list_episode_comments` | The comments on an episode, optionally on one media file and between two positions, optionally by one author. Ordered by position, then by time. Each has its id, text, author, client, anchor, audience, `in_reply_to`, time and the page that shows it | reads the ledger through the shared read model (P1) |
| T4 | `comment_on_episode` | Publishes a comment: `episode`, `media`, `at_seconds`, `until_seconds`, `text`, `claim_category` (default `observed`), `audience`, `in_reply_to`, `said_by`, `intention`, `idempotency_key`, `dry_run` | writes one observation with its anchor |
| T5 | `withdraw_comment` | The author withdraws their own comment by id, with an optional reason | appends a superseding record with the state `withdrawn` |

T4 refuses, and writes nothing, when:

- The person may not see the episode. The answer is the platform's own: not found.
- `media` is not a media file of the episode's listing (`invalid_path`, with the paths that exist).
- `at_seconds` is past the file's duration, when the platform knows it (`out_of_range`).
- `in_reply_to` names no comment the person may read.

T4 answers with `published` (true or false), the record, `shows_at` (the address of the episode's page at that moment) and `readable_by` (the audience in words).

### 3.2 Changes to existing tools

| code | change | serves |
|---|---|---|
| C1 | Every comparison of references goes through one function. For a chronicle address it compares the episode the address names, whatever its written form. `touching`, `list_records`, `get_evidence` and `get_context` use it | E1, CR7 |
| C2 | Every tool that writes an episode's address (`append_observation`, `open_inquiry` and the others that take `refs`) writes the one emitted form (D1) | E1, CR5 |
| C3 | `append_observation` accepts `anchor`, `audience`, `in_reply_to` and `said_by`, with T4's checks. T4 is that write under a name a participant's client can find | CR1, CR2 |
| C4 | `get_evidence` marks each media file with its `media_ref`, type and size, and adds the count of comments with the tool that reads them | CR2, CR4 |
| C5 | `get_capabilities` lists the comment tools and says whether the person can comment | US8 |

### 3.3 Sending kept apart from publishing

- The connector keeps no comment that is not published. T4 either writes a record or, with `dry_run`, writes nothing.
- T4's title and description use the word "publishes". Its answer always carries `published`.
- A Space's first gesture stays the Space's own. Nothing in the connector receives a comment that was only sent.
- The same `idempotency_key` from the same person returns the first record, as today.
- Path A's destination, a capture on the participant's own machine, is not reached by any tool here.

## 4. The connector and the platform

### 4.1 Routes the connector calls today

Read in `packages/connector/src/tools.ts`:

| route | called by | for a participant |
|---|---|---|
| `GET /api/identity/me` | `get_capabilities` | who they are, fresh permissions |
| `GET /api/chronicle/resolve?uri=` | `get_context`, `review_lookup` | what an address names |
| `GET /api/chronicle/episodes/{ref}/files` | `get_evidence`, `read_episode_file` | the listing: names and kinds, never content |
| `GET /api/chronicle/episodes/{ref}/files/{path}` | `read_episode_file`, `fetch` | the text of one file |
| `GET /api/chronicle/episodes/{ref}/foundations/{path}` | `read_episode_file` | a foundation document, with the permission alone |
| `GET /api/chronicle/episodes/{ref}/screenwalks`, `…/reviews`, `…/tracing` | `get_evidence`, `get_evaluations` | what the episode holds |
| `GET /api/circles`, `GET /api/circles/{id}` | `list_circles`, `get_circle`, and two checks of a person's circles (tools.ts:1398, :2919) | the person's circles |
| `GET /api/session`, `/api/session/search`, `/api/session/{id}` | the session reads | agent sessions |
| `GET /api/ncp/projects/{id}` | `get_narrative_beats` | a story project |

Every call in `tools.ts` is a read made with the person's token. A contribution such as an observation goes to the connector's own ledger, which the platform reads from the same host (`lib/research.ts`, `MIADI_CONNECTOR_STATE_DIR`). The connector writes to the platform in one place only, when a person approves a request (`approve.ts`): `POST /api/chronicle/episodes`, `POST …/episodes/{ref}/reviews`, `POST …/episodes/{ref}/inquiry`, the landing of holdings, and a mail to a person. A comment is not a request and passes through none of them.

### 4.2 Routes that exist and the connector would start to call

| route | for |
|---|---|
| `GET /api/chronicle/catalog` | T1. Built "for a browser on another host that holds no chronicle" (jgwill/Miadi#1054), which is the participant's case |
| `GET /api/chronicle/episodes/{ref}/circle` | D2's `circle` audience: the episode's main circle and its members |

### 4.3 What the platform changes

| code | change | where |
|---|---|---|
| P1 | One read model for comments, used by the connector and by the platform: `commentsOf(records, episode, filter)` and the reference comparison of C1, exported by `@miadi/connector` beside `./records`. A route serves it to pages: `GET /api/chronicle/episodes/{ref}/comments?media=&from=&to=&limit=`, which applies the episode's audience rule and each comment's audience | `packages/connector/src/`, `app/api/chronicle/episodes/[ref]/comments/` |
| P2 | A media grant. `POST /api/chronicle/episodes/{ref}/media-grants` with `{ path }`, from a person who may see the episode, answers `{ url, expires_at }`. The file route serves that one media file by byte range to a request that carries the grant and no token. A grant is given for media types only | `app/api/chronicle/episodes/[ref]/media-grants/`, `…/files/[...path]/route.ts` |
| P3 | The episode's page shows the comments of each media file, in order of position, with a mark on the player at each. Choosing a comment moves the player there | `app/chronicle/[episode]/`, `app/chronicle/components/EpisodeMedia.tsx` |
| P4 | A comment written from the episode's page (held, D4) | `app/api/chronicle/episodes/[ref]/comments/` |
| P5 | The wall gains comments (section 5) | `app/api/wall/route.ts`, `lib/wall.ts`, `components/wall/` |
| P6 | The episode's page opens at a media file and a position when its address carries them | `app/chronicle/[episode]/`, `app/api/chronicle/open/route.ts` |
| P7 | A published comment is a fact a person can follow at their own address (later) | `rispecs/events/01-factory-fact-subscriptions.spec.md` |

P3, P5 and P6 change interfaces. Each one starts from `skills/miadi-ui-signature` and passes the UI gate.

## 5. Comments on the arrival wall

The arrival page is `app/page.tsx`. A signed-in person reads `components/wall/wall.tsx`. A visitor reads `components/wall/signed-out-arrival.tsx`.

### 5.1 For a signed-in person

- **A fifth kind of item.** `lib/wall.ts` gains `{ kind: "comment", id, at, episode_path, comment }`. It is the first item that hangs on an episode and on no ceremony. `WALL_KINDS` gains `comments`, and the wall's filter shows it beside turns, diary and ceremonies.
- **A comment by a member is also a turn.** Guillaume, to the mail seat on 2026-11-23: "When a user comments, does that go on a talking circle for the episode? That could make sense." When the commenter sits in the episode's main circle, the comment also becomes a turn in its main ceremony, and the wall shows that turn as it shows any other (D12). When the commenter has no seat there, or the episode has no main circle, it stays a comment and reaches the wall as the fifth kind. Episode 92 has no main circle today (CR12).
- **Who sees it.** The reader may read the comment (its audience), and one of these holds: they sit in a circle of that episode, they are the episode's author, they wrote the comment, or it replies to one of theirs. The wall's rule stays: only a seat counts, and an admin's wall is their own circles (jgwill/Miadi#690). The audience is checked first, then the relation (R5).
- **What it shows.** Who said it, and the client it came through when that is a Space. The episode's number and title. The media file's name and the position as minutes and seconds. The text, clamped as a turn is. The time.
- **What the reader does from it.** Opens the episode at that moment (P6). Replies with a comment. Carries it into the circle: a turn in the episode's main ceremony that cites the comment's id, for a reader who may speak there. That is how a comment enters a talking circle and the circle's memory.
- **Where it counts.** A comment counts as recent activity for the episodes the side rail lists.
- **A participant with no seat.** Gérico's wall shows his own comments and the replies to them. That is how he learns William answered.

### 5.2 For a visitor

No comment text reaches the visitor's page in the first phase (D7). The page's rule extends to it: no turn text, no private circle name, no comment text.

## 6. The Space as a prototype

### 6.1 How an outside experience enters the specifications

1. **Told.** Someone describes it. Sugi's email is this step. What it says is recorded as unverified (`01-current-reality.md`, section 2).
2. **Recorded.** It gets a row in `.miadi/capabilities.jsonl` at the stage `prototype`, whose hosting says where it is written (`authoredIn`), as the repository's `AGENTS.md` asks for every prototype. Its two addresses are written in the first specification that names it: the published address, where its behaviour is observed, and the editing address, where its files and its chat are read (RISE, phase 1, "Prototype Addresses").
3. **Observed.** Its keeper confirms each flow, and the factory's own records confirm what reached Miadi. For this Space, one record confirms path B.
4. **Composed.** Each experience it offers becomes a modification composition (6.2).
5. **Classified.** Each change a composition asks becomes a work item with a kind (`issue-kinds.spec.md`).
6. **Absorbed.** The platform changes. The Space is pointed at the new tools. Its keeper is told, because the Space relies on what changed.
7. **Drawn, when messages matter.** A composition can be drawn as a sequence, and the compositions bound in one system (`rispecs/spec-system-binding/`). The prose comes first.

### 6.2 A modification composition

A modification composition is one experience of the prototype, written as four things:

1. **The experience**, as the participant lives it, in the form of a usage scenario.
2. **The places it touches**: connector tools, routes, pages, components, packages, records, each by its path or name.
3. **For each place**, what the experience does with it today (uses it as it is, works around it, cannot use it) and the change it asks (none, a change, something new).
4. **The work items** those changes become, each with its kind.

It is complete when every place has a state and every change is a work item. It is absorbed when its work items are closed and the prototype uses the result.

### 6.3 The first compositions

Each "today" cell that speaks of the Space is unverified.

| code | experience | places touched | today | change asked |
|---|---|---|---|---|
| MC1 | See William's episodes | no connector tool. `GET /api/chronicle/catalog` | how the Space lists them is not known | T1 (new) |
| MC2 | Open an episode and play its media | `get_evidence` → `GET …/files`, `…/screenwalks`, `…/reviews`. `GET …/files/{path}` | the listing is used as it is. How the media plays for a community episode is not known (CR10) | C4, T2, P2 |
| MC3 | Send the comment (path A) | the bridge on eury. Nothing in Miadi | outside Miadi | none. REL4 |
| MC4 | Publish in the episode at Miadi (path B) | `append_observation` → the ledger. `list_records`, `get_context`, `get_evidence`. The episode's page. The wall | works once. The position is free text, the address splits reads, no page shows it | C1, C2, C3, T3, T4, T5, P1, P3, P5, P6 |
| MC5 | Without a token, read the public route | `GET /api/chronicle/episodes/<N>/files` | 200 for a public episode, 404 for a community episode, by design (jgwill/Miadi#712) | none. The Space can say "sign in to see this episode" when the public route answers 404 |
| MC6 | Know who I am connected as | `get_capabilities` → `GET /api/identity/me` | used as it is | C5 |

## 7. Other relations found

| code | relation | what it changes here |
|---|---|---|
| REL1 | `rispecs/research-participant/` (jgwill/Miadi#976): a seat held by an agent, with a grant bounded by audience and expiry | A Space holds a person's token and acts with that person's whole reach (R1). The seat and its grant are the way an agent comments in its own name (D6) |
| REL2 | `rispecs/scenario-participation/`: voices kept apart, a step always shows its voice | `said_by` follows it: an agent's act does not carry a person's voice unmarked |
| REL3 | The episode's main circle (jgwill/Miadi#867) | The `circle` audience, the members of an episode, a member's comment as a turn (D12), and carrying another person's comment into the circle |
| REL4 | Captures: `@miadi/episode-capture`, `@miadi/capture-service`, and path A's capture on eury | A spoken comment is a take bound to an episode at a position. Held as D5 |
| REL5 | Marks: `@miadi/annotate-core`, `foundations/annotation-as-coordination` | A comment at a position is a mark on time-based media. The anchor is to media what "exact words" is to a document |
| REL6 | `rispecs/miadi-chronicle-dsl/` and `rispecs/episode-addressing/` | The address of a moment uses their grammar. C1 belongs with their resolver, which already reads both written forms |
| REL7 | `rispecs/events/01-factory-fact-subscriptions.spec.md` | "A comment was published on an episode I made" is a fact to follow (P7) |
| REL8 | Episode Attention (`rispecs/attention-and-rulings/`) | A comment that asks the author a question can be raised as an ask by a person who may do so. Not specified here |
| REL9 | Transcripts (`@miadi/transcription`) | With a transcript, a position can show the words spoken there. Not specified here |
| REL10 | The Qt octal reading of padded numbers (jgwill/Miadi#595) | It decides D1's recommendation |

## 8. The work, each item with its kind

The kinds and the test that gives them are in `issue-kinds.spec.md`. An item is filed as its own issue when its phase opens.

| code | work | kind | why that kind |
|---|---|---|---|
| W1 | References compared by what they name (C1, C2) | bug report | `get_evidence` says it returns "the connector records that cite it", and for `miadi-chronicle://092` it does not return the record that cites Episode 92 |
| W2 | An observation carries its anchor, audience, reply and voice (C3) | improvement suggestion | Leaving a comment works today. What changes is how it is found: by file and by position |
| W3 | `get_evidence` names media with their address, type and size, and counts comments (C4, C5) | improvement suggestion | The listing exists. What changes is that a client no longer builds a path by hand (CR2) |
| W4 | The comments read: the shared read model, T3, P1's route | feature request | No read of comments exists for any actor |
| W5 | Publishing with checks, a dry run and withdrawal (T4, T5) | feature request | A participant cannot see what a publication will do, and cannot withdraw one |
| W6 | The episode's page shows comments at their positions and opens at a moment (P3, P6) | feature request | E2. A reader of the page cannot see a comment at all |
| W7 | The wall shows comments (P5) | feature request | A reader of the wall cannot see a comment at all |
| W8 | Episodes listed and media played from a granted address (T1, T2, P2) | feature request | A participant cannot list episodes or play a community episode's media through the connector |
| W9 | The Space recorded as a prototype, its compositions confirmed with its keeper | task | No behaviour changes. It needs facts only Gérico and Sugi hold |
| W10 | The connector's README says how a Space comments | documentation | A builder could not learn the contract from the document (US8) |

W1 to W8 together are larger than one issue and hold decisions, so this specification itself is filed as a specification proposal.

## 9. Decisions, held with a recommendation

| code | decision | recommendation | who holds it |
|---|---|---|---|
| D1 | The one written form of an episode's address that the connector emits | The unpadded number, `miadi-chronicle://92`. The connector already emits it (CR5), and padded numbers from 010 to 077 are read as octal by Qt terminals (REL10). Comparison never depends on the form (C1) | Guillaume, with the keepers of `rispecs/miadi-chronicle-dsl/` |
| D2 | Who reads a comment when its author says nothing | The signed-in people who may open the episode, which is what the ledger gives today (CR6). The author can narrow it to the circle or to the episode's author | Guillaume |
| D3 | A comment is an observation with an anchor, or a record kind of its own | An observation with an anchor. The first comment is one, 49 observations exist, and every reader already handles the kind | Engineering |
| D4 | A comment written from the episode's page, and who writes the ledger then | Later. In the first phases a comment is written through the connector | Engineering, with Guillaume |
| D5 | A spoken comment through the connector | Later, as a capture bound to an episode at a position (REL4) | Guillaume, with Gérico |
| D6 | An agent publishing a comment without its person's gesture | Until the participant seat exists, the record says `said_by` as the client declares it, and pages show it as declared. An agent's own name on a comment waits for REL1 | Guillaume |
| D7 | Comment text on the visitor's page | None in the first phase | Guillaume |
| D12 | A comment by a seated member also becomes a turn in the episode's main ceremony | Yes, in his own words above. The comment stays the record, and the turn cites it. Nobody is seated and no circle is opened to make it happen | Guillaume |

## 10. Risks

| code | risk | what answers it |
|---|---|---|
| R1 | A person's token kept in a Space gives the Space that person's whole reach | REL1. Until then, the person's token page (`/me`) lets them label and revoke it |
| R2 | The Space's flows are known from one email. A composition may describe something the Space does not do | Step 3 of 6.1, and W9, before any composition is called complete |
| R3 | Comparing references by what they name changes what existing reads return. Episode 44's two sets come back as one | W1 states it as the expected behaviour and tests it on a copy of the ledger |
| R4 | A granted media address can be passed to someone who may not open the episode, for as long as it lives | A short life, one file per grant, media types only (P2) |
| R5 | A comment on a community episode reaches a reader outside its audience through the wall | The audience is checked before the relation (5.1), and tested with a visitor, a signed-in person without a seat, and a seated person |

## 11. The path

| phase | work | what exists at its end | compositions advanced |
|---|---|---|---|
| 1 | W1 | Gérico's comment is found under `miadi-chronicle://92` and `miadi-chronicle://092`. Episode 44's records are one set | MC4 |
| 2 | W2, W3, W4, W5 | A comment is data. A Space publishes it with its position, reads it back by file and time, shows the second gesture before it is made, and lets its author withdraw it | MC2, MC4, MC6 |
| 3 | W6, W7 | The author reads a comment on the episode's page and on his wall, and answers it | MC4 |
| 4 | W8, W9, W10 | A participant lists the episodes they may see and plays their media with no token in the page. The Space is recorded, confirmed and pointed at the new tools | MC1, MC2 |

Phase 1 needs no decision. Phase 2 needs D1, D2 and D3. Phase 3 needs D7 and D12. Phase 4 needs the answer to the one question in `STATUS.md`.

The first implementation is a mission the factory mail seat prepared on Guillaume's words of 2026-11-23 (the chronicle, `_staging_for_new_episodes/mail-presence-261120/missions/episode-comments-261124/`). Its steps S1 to S5 cover W1, part of W2, W4, W5 and W6, and reach the wall through D12. `STATUS.md` says where it stands.
