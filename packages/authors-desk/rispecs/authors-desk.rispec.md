# RISE rispec: The Author's Desk, minimal package

Package `packages/authors-desk` (`@miadi/authors-desk`, a provisional name, `private` until
Guillaume settles it). Issue jgwill/Miadi#780. Held by `miadi-chronicle:120` and
`miadi-chronicle:552`. Written 2026-10-15 by the seat `miadi-proto-2610150828-writers-authors-desk`
from the brief of the coordinator seat `mino-2610150802-deepdiver-owner-261009-screenwalk-OOMRbYt5x58`.
Revised 2026-10-16 for 0.2.0, at Guillaume's word ("something that works ... carefully created and
reviewed and revised"): the `./ncp` step and the first host, the desk on :3335 at
`/ncp/desk/<episode>`, read with the Episode 57 seat (`miadi-chronicle:57`).

## Reverse Engineering (current reality)

The desk exists as three builds. Each one keeps its model inside its own app state, and none
of them is a library another host can load.

**Sources read.** Reviews `miadi-review:d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd` v5 (Architecting
The Author's Desk) and `miadi-review:61d8dab8-46ec-4d04-a267-ceb21445dbc8` v3 (From External
Reference to Author's Desk Prototype Blueprint). The desk prompt v1 to v5 in
`miadi-chronicle:552/inquiry/ep76-proposal-scoring-with-jev-261010-261010-0d54154e-d8cd-4c8e-8eb5-2368d3a1032b/`
and its v7 in the tracing provider,
`miadi-tracing:ceremony/prompt/miadiPrototype-authors-desk-storytelling-pipeline-261010@7`.
Screenwalk review `miadi-review:5009e90a-480d-461e-8342-90d4359adf0a`, 47:13 to 50:00. The
compaction inquiry miadisabelle/Etuaptmumk-RSM#272 and its worked checkpoint
`miadi-chronicle:557/compaction/checkpoint-261015-01`.

### Build 1: The Author's Desk Pto2 (AI Studio)

Published at `https://miadi-author-desk.ai.studio/`, held by Episode 120 as
`miadi-prototype:miadi-factory-author-s-desk-pto2-261012` (jgwill/Miadi#780). Source:
`avadisabelle/miadi-factory-author-s-desk-pto2-261012` at `40974dc`, specs in
`rispecs/the-authors-desk/`.

Contributed:
- The card model this package keeps: six surfaces, the states `scratch`, `draft` and `selected`,
  and an `authorText` field kept apart from a verbatim quote and an AI suggestion (`src/types/index.ts`).
- The five provenance states on a source: `verified`, `agent-reported`, `interpreted`, `proposed`,
  `unresolved`.
- A proposal that carries its observation, rationale and uncertainty, and the four decision paths:
  Accept, Edit & Accept, Decline, Leave Unresolved.
- Onstage reads only cards in state `selected`, sorted into three acts.

Got wrong:
- Accepting a proposal writes the agent's text into the new card's `authorText`
  (`src/App.tsx:125` for an attention item, `src/components/desk/AuthorsDesk.tsx:206` for an
  Episode 120 observation). The agent's words then stand as the author's, which the review's
  doctrine excludes: "I don't want the robot to write for me."
- The AI suggestion is a field inside the card (`aiSuggestion`), not a separate record.
- A save replaces `authorText` (`AuthorsDesk.tsx:124`). Earlier words are not kept.
- A source carries copied text (`excerpt`), and `sourceUri` mixes chronicle addresses, https URLs
  (one names the Langfuse project id) and an invented `miadi-thread://` scheme.
- Onstage reads the card's current text, so a later edit changes the stage without a new approval.

### Build 2: Codex v7 Sites build (2026-10-13)

`/home/mia/Documents/Codex/2026-10-13/create-a-new-site-with-sites/outputs/authors-desk/`
(`Implementation-and-Gap-Report.md`, `dist/`). A private, unpublished Sites project with no
published address. No episode holds it.

Contributed:
- Decisions on a suggestion are their own records (`state.decisions`), and accepting leaves the
  writing canvas unchanged: "Accepted as a separate prompt. Your writing canvas is unchanged."
- A scene enters the board only after an explicit "Approve scene copy", and a later card edit
  does not revise the board.
- Its report states what it did not have. It labels the Episode 120 suggestion as a paraphrase
  because the observation text was not supplied, and claims no integration as live.

Got wrong:
- A save replaces the card's `authorText` (`Object.assign(old, c)` in `dist/app.js`), as in Pto2.
- A decision stores the text left in the prompt box, not a reference to the suggestion. The agent's
  original proposal is not kept.
- Sources are https URLs with a paraphrased `text` field: copied material, not addresses.
- An approved scene is a second copy of the author's text (`text: c.authorText`), which can drift
  from the card. Every approved scene lands in Act I, an act the author did not choose.

### Build 3: Miadi Factory Interface Analysis (v0)

Published at `https://miadi-factory-interface-analysis.vercel.app/`, held by Episode 120 as
`miadi-prototype:miadi-factory-interface-analysis` (jgwill/Miadi#757). Source:
`packages/ep120-factory-interface-analysis/app`.

Contributed:
- Every evidence card says `Live` or `Demonstration` and falls back to demonstration when a key
  is absent, so the page never claims a source it did not reach (`lib/episode-data.ts`).
- The trace and the managed prompt are named by id and pinned version (prompt v2), and the prompt's
  contents stay server-side: "only safe version metadata is shown". This is the root of this
  package's rule that Ceremony material stays out of the doorway.
- It is the research a doorway leads back to: screenwalk, Plot Threads, Marks, Jev, the evidence room.

Got wrong, read as a desk:
- It has no writing surface. "Hold this thought" keeps only a `drafted` flag and discards the text.
- The trace id and prompt name are constants read through `@langfuse/client` with
  `MIADI_LANGFUSE_*` keys. The platform reads through `@miadi/tracing` with domain keys.
- Its evidence links are URLs, not addresses.

### Where the desk sits

In the screenwalk (47:13 to 50:00), Guillaume places the desk at the end of the compaction cycle,
between backstage traces and onstage fiction. The review of that screenwalk records the threshold
("between backstage development and onstage fictional storytelling") and says the desk is a
design, not shown built. The compaction cycle comes from the coordinator's brief, since the review
stores no transcript. A research cycle is compacted into three layers (human abstract, machine
handoff, terminology ledger). The author reads them at the desk and writes, and only what the
author approves goes onstage.

## Intent

An author sits down to write while the research stays around the writing and never takes its
place. The robot repeats the author. It does not write for them. Agents bring questions and
sparks with their sources, and the author decides. An audience reads fiction made of the author's
approved words, and can open a doorway back to the research the author chose to show.

The package makes this one model that any host can load, with its rules checked where a host
saves. Its first host is the NCP studio (`app/ncp`): the desk at `/ncp/desk/<episode>`, whose
staged acts the studio validates and the Wampum bridge carries onto a belt.

## Specifications (desired state)

**Desk.** `AuthorsDesk` is `{ format: "miadi-authors-desk", version: 1, author, episode?, cards,
suggestions, onstage? }`. `author` is the person whose words these are and the only one who
decides. `episode` is a `miadi-chronicle:` address.

**Surfaces.** `SURFACES` lists the six in order: My Take (`my-take`), A Question (`question`),
A Spark (`spark`), A Character (`character`), A Scene (`scene`), A Story Hook (`story-hook`).

**Cards and revisions.** A card has `surface`, `state` (`scratch`, `draft`, `selected`), `cites`,
`tags`, `promptedBy` and `revisions`. A revision is `{ n, text, title?, at }`. Saving appends
revision `n + 1` (`reviseCard`). Revisions are never edited or removed. `echo(desk, cardId, n?)`
returns the exact text of the latest or the named revision.

**Citations.** A citation is `{ address, claimStatus?, storyLevel?, note? }` and has no field for
the source's text. `address` must parse with `@miadi/inquiry-weave/references`: `miadi-chronicle:`,
`miadi-review:<uuid>` (with `?v=N` for a version), `miadi-tracing:<domain>/<resource>/<id>[@v]`
and its aliases, and the other forms that layer parses (`miadi-ceremony:`, `miadi-circle:`,
`miadi-foundation:`, `miadi-notebook:`, `miadi-prototype:`, `miadi-pde:`, `rise://`). A URL is
refused. `claimStatus` takes the five provenance states. Provenance shows origin, not truth.
`storyLevel` is `verbatim`, `retold` or `experience`. `note` is the author's own words.

**A desk card pointing at a checkpoint layer.** A compaction checkpoint is a folder that is never
overwritten (the next one gets a new id), so its address pins a version. A card cites a layer as
`miadi-chronicle:<episode>/compaction/<checkpoint>/<layer>[#anchor]`:
- `human-abstract.md` holds what was learned, for the author to read.
- `terminology-ledger.md#<term>` holds a word the author takes from the cycle, with its status.
- `machine-handoff.yaml#<claim>` holds the next cycle's state. A card may cite it, but a reader
  doorway should show the abstract instead.

The citation's `storyLevel` repeats the level the checkpoint gives the cited line. The desk never
copies a layer's text into a card. `checkpointPointer(address)` reads the episode, checkpoint,
layer and anchor. A file in a checkpoint that is not one of the three layers draws a warning.

**Suggestions.** A suggestion is its own record: `{ id, surface, text, by, at, sources, rationale?,
uncertainty?, decisions? }`. An agent proposes on `question` or `spark` only, with at least one
source, and the suggestion arrives undecided (`proposeSuggestion`). Its text, author and time are
never changed afterwards.

**Decisions.** `decideSuggestion` appends `{ kind, by: author, at, cardId?, note? }`, where `kind`
is `accepted`, `declined` or `unresolved`. No decision means pending. A later decision is
appended, and the earlier ones stay. Accepting puts the suggestion beside a card as a prompt
(`promptedBy`), on an existing card or on a new empty card on the suggestion's surface that
carries the suggestion's sources. Accepting never writes a revision. Pto2's "Edit & Accept" is
accept followed by the author's own `reviseCard`.

**Onstage.** `onstage.acts` holds exactly three acts: Setup, Development, Climax and Resolution.
A staged scene is `{ cardId, revision, approvedAt }`. It pins one revision of a `selected` card
the author approved, and the text is read from that revision, never copied (`stageCard`). The act
is always given by the author. There is no default. A card is staged at most once. A later
revision does not change the stage until the author stages again. `manuscript(desk)` returns
the staged revisions' text by act. That is what an audience reads.

**Doorway.** `onstage.doorway` is optional. Each item is `{ address, approvedAt, note? }`, an
address the author chose (`addToDoorway`). A `miadi-tracing:ceremony/…` address is refused,
because Ceremony traces and prompts are private research. Server-side authorization of what a
reader may open stays with the host and the chronicle's open door.

**Validation.** `validateDesk(input)` returns `{ valid, issues, errors, warnings }`, with each
issue's `path`, `code`, `severity` and `message`, in the shape of `@miadi/ncp-story-studio`'s
validator. `validateDeskChange(before, after)` adds what a change did: `revision_overwritten`,
`revision_removed`, `suggestion_overwritten`, `decision_overwritten`, `author_changed` (errors),
`card_removed` and `suggestion_removed` before a decision (warnings, since deleting a card is the
author's act). A host runs it before it persists. A revision saved after a suggestion, with that
suggestion's text word for word, is the error `agent_text_as_author_text`, the check for Pto2's
accept path. An agent repeating words the author wrote earlier is not flagged.

**From acts to a belt (`@miadi/authors-desk/ncp`).** `deskToNcp(desk)` writes the staged scenes as
one NCP narrative and is the only file of the package that knows NCP; nothing in it knows a belt.
Scenes keep the author's order, act by act, as storybeats with sequence 1 to n. A beat's `summary`
is the author's own title for the revision, else its first line (`authorSummary`), because the
bridge carries only the summary onto the belt; its `storytelling` is the whole text. Nothing is
summarised for the author. Each scene is an `event`-level beat with the declared extension
function `desk-scene`, since no canonical function says "a scene the author staged". Each act is a
moment. No perspective is invented, so the studio's validator still says nobody has stated whose
story it is. The card's citations travel beside the document as `provenance`.

**Small moves.** `cite(desk, cardId, citation)` keeps a citation once, in its canonical spelling,
and refuses what is not an address. `uncite` removes one; no text changes. `setStoryTitle` sets or
clears the story's title. `removeFromDoorway` takes an address back from the doorway.

**The first host, on :3335 (`app/ncp/desk/**`, `app/api/ncp/desk/**`).**
- A desk is one file in the episode that holds the work, `<episode>/desk/<author-key>.desk.json`.
  The key is the person's id made file-safe. A desk opens only in an episode that has its own
  `episode.yaml`, so 066 and 067 get none.
- Every save goes over the sha256 revision the writer was shown, and `validateDeskChange` runs
  before the atomic write: 409 when the desk moved, 422 when the save would overwrite what the desk
  keeps. The writer keeps their draft either way.
- A person writes only their own desk. The shared writer token, in an Authorization header or in
  the studio's own cookie, writes any desk, as it already writes any episode. Reading takes the
  studio's reader reach.
- Agents post suggestions to `POST …/suggestions` (the writer reach, or a person who may ask the
  studio's agents). The author decides in the page.
- Backstage lists only the desk's own episode: its threads (`…/threads.yaml#PTn`), takes
  (`…/captures/<id>`), reviews, notebooks, prototypes, foundations, compaction layers and
  crossings, each as an address with a little text to read.
- A doorway item must be an address a reader who is not signed in can open. A community episode
  (57, with the Renaud packet it holds), a take, a ceremony, a trace or a circle is refused, and
  the page says why.
- `POST …/crossing` runs `deskToNcp`, the studio's validator and the bridge's `projectNarrative`,
  and keeps the result as `<episode>/desk/<author-key>.crossing.json`. The page shows the belt, the
  report, and the acts' loss in the desk's words: "Your three acts did not cross. A belt has no acts.
  Your scenes arrive as positions, and their order is kept as a note." Each `authoring_required`
  note can be taken up as an empty A Question card citing the crossing by address. The page never
  weaves the belt or chooses its category.
- `desk/` is outside the room (`@miadi/episode-vessel` 0.4.3): a visitor never reads a desk file
  through the room, `/v` or the open door. The door opens a path inside an episode on the room's
  file (`?file=`), a checkpoint folder on its abstract, a take on its transcript, and names nothing
  outside the room to a visitor.

### Threads become scenes: from the Ceremonial domain to the Creative

Gathered on 2026-10-21 by Mia, the Episode 120 companion seat, at William's request ("make sure
that the principle we are talking about and decisions regarding this are documented and
reproduceable"). The design to comment on is the canvas "Threads to Scenes at the Desk"
(https://claude.ai/artifact/U1bByfTB7nT12KW2smUSDS). The codes below match its cards.

Decided:

- **P1.** A thread is a concern someone opens and others can follow until it ends. It names a
  wanted result, carries a state, and one source keeps it. Its beats are what happened about it,
  in order. (Asterion D12, adopted in Episode 120, `branches/plot-threads/definition.md`.)
- **P2.** A thread is a Ceremonial record. Its beats are dated facts, and the seat that keeps it
  writes them (Episode 120, `threads.yaml`, PT1 to PT8).
- **P3.** A thread enters the Creative domain only by the author's act: a card cites it by its
  address. Its words are never copied onto the card, and the card's words are the author's. This
  is the backstage rule above, applied to threads.
- **P4.** Ceremonial prompts surround the desk. Writing at the desk makes Creative prompts, each
  naming the Ceremonial records and prompts it was written with by their addresses
  (`@miadi/llmops` 0.1.1, Q4 answered 2026-10-20).
- **P5.** Witnessed fact, hypothesis, envisioned feature and fictional scene keep separate statuses
  and traceable links (jgwill/Miadi#815). A thread's beats are facts. A scene is fiction.
- **P6.** What the author writes is saved, kept revision by revision, and secured: only the author
  writes their desk, and an agent can only suggest. Where it is stored is the Factory's job, not
  the author's (William, 2026-10-21). `validateDeskChange` already refuses an overwrite. The store
  that persists every save on every host is Q3.
- **P7.** A belt is woven by a person. Agents show previews and report what did not cross, and
  weave nothing. The bridge marks notation, shape and category as `authoring_required`, and the
  Two Row Wampum is not a generic software metaphor (jgwill/Miadi#815).
- **P8.** One address per thread: `miadi-chronicle:<episode>/threads.yaml#<code>`, for example
  `miadi-chronicle:120/threads.yaml#PT6`, and a card cites the thread by it. It parses with
  `parseCitationAddress` and the open door opens it in the room. This answers Q2 (William, design page thread
  `3fdaaa48`, 2026-10-21: "Yes, one address per thread, that makes sense").
- **P9.** The store that keeps P6 on every host is the chronicle's git. The desk file stays the record
  (`<episode>/desk/<key>.desk.json`, its revision and `validateDeskChange` checks unchanged), and every save
  lands a commit of that one file on the chronicle's `main` and pushes it (`landDesk` over the episode door's
  `landPaths`, under its lock; the subject names the author and the revision). A landing that cannot be made
  leaves the save on disk, and the next save lands it. Prompts stay in Langfuse through `@miadi/llmops` (P4),
  threads are cited by address (P8), belts stay in their crossing files, and there is no database. This answers
  Q3 (proposed by the Episode 120 seat to William on the design page, thread `32f740a7`, 2026-10-21).

Open:

- **Q1 (D2).** Belt placement. Proposal: the ceremony's record crosses by thread, one row per
  thread, and the author's story crosses by act, one row per act. Both need the bridge to place
  beads by moment, because `projectNarrative` places them row-major (jgwill/Miadi#438, Episode 57
  correction `2bac3cd6`).
- **Q4.** The package's name, and whether it is published.

### What the desk takes from the Android Wampum prototype, and from the prompt side

Recorded 2026-10-21 from Episode 57's component spec
(`rispecs/wampum-narrative-engine/android-prototype-components.rispec.md`, jgwill/Miadi `92956c32`), at William's
request on the design page (thread `a1e606c6`). The full reading, with what the desk has and lacks for each, is held
by Episode 560: `miadi-chronicle:560/desk-takes-from-the-wampum-prototype-and-llmops-261021.md`. None of it is built.

Taken, as components over `@miadi/wampum-narrative-engine` types, in a belt UI package beside the engine and never
in this package, so the desk still never learns a belt:
- **W1 BeltLoom** over the crossing's belt; **W2 BeltSelector** between the crossing's belt and the author's own
  weave; **W3 AnchorReadings** from registered positions, empty where nobody with standing has written;
  **W4 CommitmentView**, renewed only by a signed-in signatory; **W5 BeadLoomEditor** for the author's own belt,
  its weave kept beside the desk (`<episode>/desk/<key>.weave.json`) and passed to `projectNarrative(…, { notation })`;
  **W6 FieldReader** in Backstage, read from `@miadi/foundations-wampum-narrative-engine` with its governance notice.
- **W7**, the settings toggles, as an invariant: no desk component calls a model on its own.

Not carried, because the desk already holds their intent: OralJournal (takes cited by address), PlaceBinding (the
episode is the place), SovereigntyAudit (the audience gate, the doorway's visitor rule, the governance notice),
DialogueLounge (suggestions the author decides on). The prototype's preset belts, preset readings, one-tap renewal
and site bindings are not carried, as the spec says.

The prompt side (L1 to L6, Q4): the Ceremonial ring is read through `@miadi/llmops` (metadata only, citable by
address). A Creative prompt made from the writing needs a write door that `@miadi/tracing` does not have yet, and a
reference prompt's text needs a body read it does not have either; both land upstream first. The doorway keeps
refusing prompt addresses, because a visitor cannot open them.

### Proposals, and an acceptance that makes a Creative prompt version (0.3.0)

Built 2026-10-21 at William's word on the design page (thread `9caa1fb2`): "if I click accept this group, I get a
version of a prompt for creating in the creative domain being created."

- **Proposals.** An agent proposes groups of an episode's beats in that episode's `proposals/<name>.yaml`, naming
  the desk's episode with `for: miadi-chronicle:<N>` (Episode 120's `beat-groupings-261021.yaml` is the first). The
  desk lists each group as proposed by the file's `proposed_by`, with each beat's text read from `threads.yaml` by
  thread and ref. The file stays the proposal; the desk never writes to it.
- **Accept.** The desk keeps the acceptance as a suggestion record made from the file (its `#group` address and each
  thread's address as sources) and the author's decision `accepted`, naming the Creative prompt it makes in
  `promptName` (`miadiDesk-ep<N>-<file>-<group>`) and, once made, its version in `prompt`
  (`miadi-tracing:creative/prompt/<name>@<v>`). An accepted decision names a card or a prompt.
- **The version.** Its text is the group's name and reason, then each beat's text with its thread address and ref.
  Its config names the file, the proposer, who accepted, the desk and the threads. It is made only through the
  tracing provider's write door, which `main` does not have yet: the door is proposed on branch
  `feature/tracing-prompt-write-780` and waits for the llmops owner's yes (jgwill/Miadi#769). Until then the
  acceptance is kept as waiting, and "Make its Creative version" makes it once the door exists.
- **Take back.** A `withdrawn` decision follows an acceptance and names what it had made. The version is labelled
  `withdrawn` at the provider and never deleted.

### Write first, file later (0.4.0)

Episode 560's design note `desk-a-place-where-guillaume-writes-261030.md`, B1. Guillaume, 2026-10-30: « j'écris et mes
agents font tout le reste ». His character card sat under My Take because a card was opened on a surface before he
wrote and could not move afterwards.

- **Unsorted.** A card may be written before its surface is chosen: `surface: "unsorted"` (`UNSORTED`). The editor
  opens that way. No card is moved back to unsorted.
- **Move.** `moveCard` puts a card on one of the six surfaces and appends `{ from, to, at }` to its `moves`. Its
  revisions, citations and state are not touched. Between two saves, moves are only appended, and a card whose
  surface changed without a new move is refused (`moved_without_record`, `move_rewritten`, `move_mismatch`).
- **A proposed move.** A suggestion may carry `move: { cardId, to }`. Its text is the question asked to the author.
  Accepting it moves the card, as the author's own move would, and makes no new card. Declining leaves the card
  where it is.

### The story's threads beside the card

Episode 560, B2. Guillaume, 2026-10-30: the desk "is not really offering me all the plot threads and all the things
that I need to actually write". Episode 560's threads were all about the factory.

- **Domain.** A thread in an episode's `threads.yaml` may carry `domain: creative | ceremony | engineering`, the
  factory's three domains. A thread written without one reads as `engineering`. The story's threads are `creative`.
- **Beside the card.** The desk lists the episode's creative threads next to the editor (the right column on a wide
  screen, under the editor on a phone), with the cards already on each. Clicking a card beat opens that card.
- **The author's acts.** "Open a thread" opens a creative thread in the author's words (what it moves toward, where
  it stands now), state `emerging`, numbered after the record's last code. "Add the open card here" adds the card as
  a beat whose ref is its address, `miadi-chronicle:<N>/desk/<key>.desk.json#<card>`. Both go through the desk's
  threads route, under the desk's own write check, to the episode's threads door, which checks that the desk holds
  the card and lands `threads.yaml`. The desk adds no card to a thread of another domain.

### The frame of the work

Episode 560, B3. Guillaume, 2026-10-30, on "this ceremonial sci-fi transformative drama genre". The agents that work
after he writes need his frame to cite, in his words, so that what they propose stays inside his work.

- **Frame.** `desk.frame.revisions`, revised with `reviseFrame` and read with `currentFrame`, kept like a card's:
  appended, never edited or removed between saves. Its address is the desk file's `#frame`
  (`miadi-chronicle:<N>/desk/<key>.desk.json#frame`), which a suggestion cites as a source.
- **The author's words.** A frame revision that is an agent's earlier proposal word for word is refused, as a card's
  is (`agent_text_as_author_text`).
- **At the desk.** The frame sits above the writing surfaces: "Write the frame", then "Revise the frame", with
  every revision listed.

### The agents' turn after the author writes

Episode 560, B4. « j'écris et mes agents font tout le reste ». Before this, a suggestion reached the desk only when a
seat decided to send one.

- **The switch.** `desk.turn: { on, at }`, set with `setTurn` by the author only. Absent is off. It is off until the
  author switches it on, because each turn calls a model.
- **When it runs.** A save that adds a revision to a card, with the switch on, the frame written, one creative thread
  in the episode, a model key, the reach to ask the story agents, and the turn's prompt labelled `creative-ready` at
  the provider. A save answers `turn: { state: "queued", prompt }` or `{ state: "waiting", reason }`;
  `GET /api/ncp/desk/<ep>/turn` answers the same without running anything.
- **What it reads and posts.** The card, the frame, the story's threads, the episode's foundations (opening text) and
  reviews (addresses and titles). At most three suggestions, each citing the card and the frame, plus the addresses
  it was given that it used: a proposed move (`move`), a beat of a thread (a question citing the thread), a question,
  or a piece of material (a spark). None writes over the author's text; each waits for the author's decision.
- **Its prompt.** A ceremony prompt, `MIADI_DESK_TURN_PROMPT`, by default
  `miadiRun-2610301930-ep560-261020-fork-02-creative-space-desk-turn` (v1 made 2026-10-30). It runs only while the
  provider labels it `creative-ready` (J4), so the Pinned panel lists it and the author can make a new version there.
  Each turn is traced at the provider as a generation linked to that prompt version, and its suggestions cite the trace.

### A page from paper

Episode 560, B5. Guillaume, 2026-10-30: "there was a part of it that happens on paper". Phone capture recorded audio
only.

- **Bring a page.** Beside "Record my words", the desk's camera button (`accept="image/*" capture="environment"`)
  sends a photo of up to 20 MB to `POST /api/ncp/desk/<ep>/pages`. An iPhone's HEIC, his phone's normal format, is
  kept as `page-original.heic` and converted on the server (ImageMagick) to an oriented `page.jpg` of at most 2400
  pixels a side, which the desk shows, cites and reads. A photo over 4.5 MB is read from a reduced copy.
- **Kept like a take.** The photo is written under the episode's `captures/<id>/page.<ext>` (`<id>` is yyMMddHHmmss,
  as a phone take's) with a `capture.json`, and left uncommitted. The committed record is the author's corrected text.
- **Transcribed for correction.** A model transcribes the page exactly, marking an unreadable word `[?]`, under the
  same reach the reviser asks for. The transcription is put in the editor, never saved by itself. Without the reach
  or a key, the photo is kept and the author writes from it.
- **The source.** Saving the words cites the photo on the card (`miadi-chronicle:<N>/captures/<id>/page.<ext>`,
  `verified`, `verbatim`). The room opens that address on the photo, and the desk shows it above the editor until saved.

### A card said in the circle

Episode 560, B6. Guillaume, 2026-10-30: « Un épisode a au moins un cercle de parole et une cérémonie dans laquelle il
est possible de prendre parole ou d'écrire différentes formes de journal » … « j'aimerais être jamais et plus jamais
dans une session ».

- **The circle.** The episode's main circle and its main ceremony (jgwill/Miadi#867), read by
  `GET /api/ncp/desk/<ep>/circle`. An episode born without them has them opened through the circle door
  (`POST /api/chronicle/episodes/<ref>/circle`); Episode 560's Root Circle was opened that way on 2026-10-30.
- **Say it in the circle.** On an open card with words and nothing unsaved, `POST /api/ncp/desk/<ep>/circle
  { cardId }` writes its current revision (title, then text) as a diary entry in the main ceremony, in the author's
  own name, as the ceremony's diary door writes one: the right to speak (`create_beats`) and a ceremony the author may
  read. The entry carries the card's address as its source.
- **On the card.** `card.said` keeps `{ ceremony: "miadi-ceremony:<id>", entry, revision, at }`, appended with
  `recordSaid`, never rewritten (`said_rewritten`). The card shows each one with the ceremony's address.

### A place for writing

Episode 560, B7. Guillaume, 2026-10-30, of the outside prototype: "I'm not using [it] because it was just like
visual". What it showed is kept; what it lacked is the rest of this desk.

- **The writing column.** The frame and the card being written sit on paper (`desk-paper`, `paper.css`): the outside
  prototype's palette (paper `#f4f1e9`, ink `#283c36`, a green for the author's own act, an ochre), the author's words
  and the frame in Georgia at 17px with open leading, the card's title in a display serif. Light and dark follow the
  reader's system; dark is a warm dark paper with cream ink.
- **The rest.** Backstage, the story's threads, the suggestions, the pinned prompts and Onstage keep the studio look,
  so the place where his words are is the one that looks like paper.

### Academic writing at the desk

Episode 560, PT4 (`miadi-chronicle:560/threads.yaml#PT4`). Guillaume, 2026-10-31: "think about how you would
actually support academic writing inside of the author's desk ... this in itself will be something that I will
want to write about, so it's going to be a plot thread."

The desk already holds most of what academic writing asks for: a claim is the author's own words on a card, a
source is cited by address and never copied, and each citation carries a claim status (`verified`, `interpreted`,
`agent-reported`, `proposed`, `unresolved`). It lacked three things, now built, and holds three questions.

Built (0.5.0):

- **AW1. A work is cited by its persistent identifier.** `doi:10.…` (or its `https://doi.org/` link) and `isbn:`
  with a valid check digit parse as `kind: "work"`. Any other URL stays refused: the three builds' review refused
  https citations, and a URL to the factory's own pages must be its `miadi-…` address. A work opens at its registry.
- **AW2. A work is checked before it is printed.** `GET /api/ncp/desk/<ep>/works?address=` asks doi.org (which
  answers with the reference in APA, `fr-CA` or `en-US`) or Open Library (the reference built from its record) and
  says when the registry does not know the work. The reader's view ends with the references of the works its
  onstage scenes cite, sorted, each marked found or not found. Nothing is kept: the citation stays an address.
- **AW3. The foundations' sources are the desk's bibliography.** Backstage → Sources reads every packet's
  `source-ledger.yaml` through `@miadi/foundations` (255 references, 125 with a DOI or an ISBN when built) with the
  ledger's own `verified` mark, to search, check and cite on the open card. The ledgers were written from memory
  (the root ledger says "not live-verified"), which is why AW2 comes first. Registries are not clean either: Open
  Library holds ISBN 9781552662816 under Wilson's *Research Is Ceremony* and under Diab's *Guantánamo North*; the
  check says so, and picks Wilson's only when the citer names the expected author.

Open, for the author to settle (none is built):

- **AW4. A register for the piece.** Fiction and an academic text stay apart, as the factory keeps fiction apart
  from what was observed. Proposed: the frame names its register, `fiction` or `academic`. In the academic
  register the same six surfaces read as thesis (My Take), research question, finding (Spark), voice in relation
  (Character), section (Scene) and opening (Story Hook), the acts read as introduction, development and conclusion,
  and the reviser keeps every claim sourced and never writes a reference. One desk, two readings, no new surface.
- **AW5. Where in the work.** APA's in-text citation names a page or a section. Proposed: a citation's `locator`
  (`p. 77`, `chap. 2`), kept beside the address, printed in the reader's view.
- **AW6. Sources that are relations.** A ceremony, a circle's memory or a take is knowledge held in relation
  (Wilson, *Research Is Ceremony*, 2008): they are already citable by address. Proposed: the reader's view lists
  them apart from the references, as records in the chronicle, so a reader sees both kinds of source.

The first piece to write in the academic register is already a thread: Episode 120's PT8, the inquiry to Nikola at
Concordia (`miadi-chronicle:120/threads.yaml#PT8`).

### The writing host

Episode 567's `rispecs/writing-subdomain` (S1 to S4, S6; `miadi-chronicle://567`, thread PT3). Guillaume, 2026-11-05: a
subdomain of its own, for writing and nothing else. Inert until `MIADI_WRITING_HOST` names a host. `lib/writing-host.mjs` holds
the rules, `tests/writing-host.test.mjs` the proof, `.mia/authors-desk-mvp-261016/walk-writing-host.mjs` the live walk.

- **The restriction is host-conditioned rewrites in `next.config.mjs`, not the middleware.** The middleware's matcher skips
  `/api`, and a request a proxy runs on has its body buffered up to 10 MB, so widening it would cut long uploads on every
  host with the variable unset. A rewrite costs a request nothing. It is read at build (`routes-manifest.json`), so the host
  takes effect with the first build that sees the variable.
- **What the host reaches:** the desk's pages and doors, `/me` and its doors, the build's assets. `/` is the landing, and
  every other path answers 404 there. The citation door answers at the factory (`MIADI_PUBLIC_URL`, or the public front),
  so a chip opened at the desk still opens what it cites.
- **The landing.** `/ncp/desk` is the desk this author opened last (`lastOpenedDesk`, from the state Latest keeps), then
  Episode 560's. Signed out, it asks for sign-in and comes back. On any other host it stays no page.
- **On that host:** no portal navigation, no "story studio" link, no Pinned panel (what suspended seats hold). Links a page
  keeps to something the host does not reach open at the factory in their own tab, with the open-elsewhere icon
  (`OutsideLink`, `OutsideMark`). The nav held the only door to sign-out, so the desk's title carries one, in its own tab
  because the desk keeps no draft. /me leads back to the desk, and it offers no Register.
- **The cookie stays host-only,** so a person signed in here may be a visitor at the factory. The door's redirect carries
  `from=writing-host`, and a visitor arriving with it is asked to sign in there and comes back, in place of "not found".
- **Unverified live:** the Notice for a person signed in without the read grant. It is judged from source: this host's
  account token holds the grant.

## Structural Tension

**Current reality.** Three builds each hold part of the desk. Two of them let a resave or an
accepted suggestion replace the author's words. All three cite research by URL or by copied
text, and none can be loaded by another host.

**Desired outcome.** One model, loaded by any host, in which the author's words are kept
revision by revision, an agent's proposal stays its own record until the author decides, research
is cited by an address the chronicle opens, and the stage shows only revisions the author approved.

The tension resolves at the save boundary. The rules are not left to each interface's care.
`validateDeskChange` compares two saves and reports what was overwritten, so a host that saves
through it cannot lose the author's text, rewrite an agent's proposal or erase a decision. The
three decision paths are pure functions that make the right move the default one.

## Exportation

The package exports types (`AuthorsDesk`, `Card`, `Revision`, `Citation`, `Suggestion`,
`Decision`, `Onstage`, the constant lists), the address layer (`parseCitationAddress`,
`checkpointPointer`), the validators, and the paths (`createDesk`, `addCard`, `reviseCard`,
`setCardState`, `echo`, `cite`, `uncite`, `proposeSuggestion`, `decideSuggestion`, `stageCard`,
`moveStagedCard`, `unstageCard`, `addToDoorway`, `removeFromDoorway`, `setStoryTitle`, `manuscript`),
and the subpath `@miadi/authors-desk/ncp` (`deskToNcp`, `authorSummary`), whose NCP types come from
`@miadi/ncp-story-studio` as an optional peer. The package has no route, no storage and no fetch.
`node --test` runs its tests after `tsc`, the NCP and belt steps against the studio's validator and
the bridge itself.

Invariants carried outward:
1. A revision, once saved, is never edited or removed.
2. An agent's text never becomes a revision.
3. A suggestion's text, author and time are kept as proposed. Decisions are appended.
4. Only the author decides, and only the author's approved revisions go onstage, into the act
   the author names.
5. Backstage material is cited by address. A citation, a staged scene and a doorway item hold no
   copied text.
6. The doorway never names a Ceremony trace or prompt.

Relations:
- Came from: the three builds above, the two reviews, the desk prompt v1 to v7.
- Relies on: `@miadi/inquiry-weave/references` for every address it accepts. A new address form
  arrives there first.
- Relied on by: the NCP studio's desk on :3335. The bridge (`@miadi/ncp-wampum-bridge`) stays the
  only package that knows both NCP and the belt (Episode 57, `authors-desk-and-wampum-2026-10-16.md`).
- Read with: the Episode 57 seat, 2026-10-16. Its answers set the summary rule, the acts' loss
  in the desk's words, "show the authoring notes, with one path out", and the doorway's holds.
- Found while building: the bridge places anchors row by row in sequence order, so a three-row
  field woven by the author puts each act on its own row only when the three acts hold the same
  number of scenes. The page does not offer that field until the bridge can place by moment; the
  finding went to the Episode 57 seat.
- Decisions held: the package name (Guillaume, before any publish); the `storyLevel` vocabulary
  (Episode 558 owns the checkpoint schema); `miadi-tracing:` canonical against its short forms
  (D-b, Guillaume).

Deferred: a history of stage moves (the stage records approvals, not each reordering), voice
readback, a published audience page for the story (the reading view is the author's preview), the
attention items that may carry a suggestion to the desk, and landing a desk file in the chronicle's
git from the page (a save writes the file; a commit is made by name, by a seat).
