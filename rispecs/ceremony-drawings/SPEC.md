# Drawings that belong to a ceremony

> Status: see [`STATUS.md`](./STATUS.md). Version 0.1, 2026-12-23.
> Kin: [`ceremony-drawings.kin.md`](./ceremony-drawings.kin.md) · System: [`ceremony-drawings.sysdf.json`](./ceremony-drawings.sysdf.json)
> Came from: Guillaume, Episode 587 (miadi-chronicle://587), 2026-12-23. Issue: jgwill/Miadi#1197.

## Desired outcome

A ceremony holds its own drawings, beside those at the root of its episode. The companion that runs in that ceremony shows them, talks about them and develops them with the person, as an episode's companion does with the episode's. The person opens them from the ceremony's page and from the phone, and nobody outside the ceremony reads one.

## Current reality (2026-12-23)

- An episode's drawings live in `<episode>/diagrams/`. The room draws them, takes marks in a sidecar `<name>.<kind>.marks.json`, and the episode's Mia seat wakes on a mark (jgwill/smcraft Spec 83).
- A companion opened in a ceremony has its own conversation folder, `<episode>/ceremonies/<id>/companion/<yyMMddHHmm>-<companion>/`. Its listener looks for marks in that folder, where no drawing is, so no mark ever reaches it.
- The stage and the loom answer anyone on the tailnet, with no sign-in. The loom opens only `<episode>/diagrams/<file>.json`.
- A ceremony's folder is outside the room: the room's listing leaves it out and its reader refuses it to a visitor (`isOutsideTheRoom`, jgwill/Miadi#712).

## Structural tension

A companion can now sit in a ceremony with a person, and the drawings they would work on together can only live at the root of the episode, where a public episode shows them and where the episode's own seat answers their marks. Giving the ceremony a place for drawings, one address for them and one seat that answers each mark moves the work into the ceremony it belongs to.

## Decisions

### D1. The place

`<episode>/ceremonies/<ceremony id>/diagrams/`

| file | what it is |
|---|---|
| `<name>.<smdf\|erdf\|sqdf\|dmdf>.json` | a drawing. Its system, `<name>.sysdf.json`, is read beside it |
| `<name>.<kind>.marks.json` | its marks, the format of jgwill/smcraft Spec 83 |
| `<name>.<kind>.origin.json` | where a copied drawing came from (D3) |

A drawing brought in at the page is committed by name with its origin, by the factory (`landRegistration`). What a person and a companion change afterwards is committed by name with the ceremony's other textual files.

A decision model (`.dmdf.json`) is drawn here, as state machines, data and scenarios are. The episode's room keeps the three kinds it draws.

### D2. Who reads, who marks

- **Reads**: whoever reads the ceremony (`canReadCeremony`, with the agent's view), signed in. A visitor gets 401 at the routes and the sign-in at the page. A person who does not read the ceremony gets 403. The audience of the episode changes nothing.
- **Marks and brings in**: a reader of the ceremony who may write in the factory, the rule an episode's marks already have.
- **A closed ceremony** keeps its drawings to read, and takes no new mark and no new drawing (409). The root ceremony stays open as long as its episode.
- **The host's folders** are named to a reader who may write, since the companion finds a drawing they speak about by its path. Another reader gets paths from the episode's folder on.
- **The episode's doors refuse them**: `/chronicle/<episode>`, `/v`, the episode's marks route, the companion routes without a ceremony, and `/api/weaverbird/drawing`.
- **The stage and the loom are not told.** They ask nobody who they are, so a ceremony's drawing is never sent there. The person's canvas for a ceremony is the page of D5.

### D3. Bringing one in

A copy, from an episode's drawing or, for the companion on the host, from a file. The copy keeps its origin:

```json
{ "schema": "miadi.drawing-origin.v1",
  "source": "miadi-chronicle://<episode folder>/diagrams/<file>",
  "sha256": "<digest of the bytes copied>",
  "copied_at": "<ISO time>",
  "copied_by": { "id": "<person or seat>", "name": "<name>" } }
```

- **The address** of the source is `miadi-chronicle://<episode folder>/diagrams/<file>`, or `file:<absolute path>` for a file.
- **At the page**, the source is an episode's drawing only, and an episode hidden from the reader answers as one that is not there. The origin of a file of the host is shown by its name, never its folder.
- **Since then** is computed on reading and never stored: the source is read again and its digest compared. `same`, `changed`, or `unreachable` when it is no longer there or not on this host.
- **Nothing is overwritten.** A name already taken is refused and the answer proposes another; the person or the companion chooses.
- **The marks stay with the source.** A copy starts with none.
- **A drawing another ceremony holds is not a source** at the page. The companion on the host may bring one by its file, when the person asks.

### D4. Who hears a mark

One mark has one seat that answers it.

| the drawing is in | who answers |
|---|---|
| `<episode>/diagrams/` | the episode's own seat, as today |
| the root ceremony's `diagrams/` | the episode's own seat: it is the companion of the root ceremony |
| another ceremony's `diagrams/` | a conversation open in that ceremony |

With several conversations open in one ceremony, take the time of the last word a person wrote on the mark. The candidates are the open conversations that were opened before it. Among them, the oldest that names that person answers, else the oldest. When none was opened before it, the first one opened since answers. A conversation opened later never takes over a mark already said.

With no conversation open there, the mark waits. The page says so, and the next companion opened in that ceremony hears it.

`mia-listen reply --mark` refuses a mark that another seat answers, and names the seat.

### D5. The address

`<Miadi>/ceremony/<ceremony id>/drawings`

- `?diagram=<file>` opens one drawing full screen, `&mark=<id>` unfolds a mark, `&walk=<reply id>` plays the companion's walk.
- The page draws the same board as the episode's room (`EpisodeDiagrams`), given the ceremony's folder as its home. It reads marks and drawings again while it is in view, since no hub tells it.
- The routes:

| route | gives |
|---|---|
| `GET /api/ceremony/<id>/drawings` | the drawings, with marks, origin and what became of the source, the companion that answers, its walks, `closed`, `mayWrite`, `version` |
| `GET /api/ceremony/<id>/drawings?summary=1` | `{ ceremony, href, held, count, waiting, answers, drawings: [{ file, name, kind, open, waiting, answers }], companion, version }`. `waiting` counts the marks an agent has yet to answer, `answers` those where an agent spoke last, `held` is false for a ceremony outside any episode, and `version` changes when a drawing, a mark or an answer does |
| `GET /api/ceremony/<id>/drawings/sources?episode=<number or folder>` | the drawings an episode keeps at its root, to choose one |
| `POST /api/ceremony/<id>/drawings` | brings one in: `{ source, as?, expect? }`. 409 when the name is taken, with `suggested`, and when `expect`, the digest the list showed, is no longer the source's |
| `GET`, `POST /api/ceremony/<id>/drawings/marks?file=<file>` | the marks, as the episode's route gives and takes them |

- An open page asks for the summary every ten seconds while it is in view, and reads the drawings again when `version` moved.
- The voice of a reply said in the ceremony's conversation is asked for with `ceremony=<id>` (`/api/chronicle/companion/replies/<reply>/…`), and given to whoever reads that ceremony.
- The ceremony's page and the phone page's menu link to it. A ceremony with no drawing still opens the page, where a person brings the first one in.

### D6. The companion's answer

- The answer to a mark is written in the drawing's sidecar, signed with the name of the companion of that conversation, and posted in that conversation as its other replies are.
- A step, a card or `--doc` that says `diagrams/<file>` names, in a ceremony's conversation, the ceremony's drawing when it holds one by that name, else the episode's. In the episode's own seat it names the episode's. The episode's own drawings stay readable there.
- A card on a ceremony's drawing links to D5's address on the internal domain, never the public one.
- The wake names the ceremony's drawings, where each came from, whether its source changed, and the command that brings one in.

### D7. Going back up to the episode

Specified here, and not built yet. By a person's act, on the page: *Offer to the episode*. The factory copies the drawing to `<episode>/diagrams/<name>`, with an origin record whose source is `miadi-ceremony://<ceremony id>/diagrams/<file>`.

- The act is shown before it happens. It says that the episode's readers will see the drawing, and when the episode is public, that visitors will.
- The marks do not go up: they are what was said in the ceremony.
- A name the episode already holds is refused. When the ceremony's drawing came from that very file, the plan shows whether the episode's changed since, and the person chooses another name. Replacing the episode's drawing is an edit made in the episode.
- The origin beside the episode's copy names a ceremony, so the episode's file routes do not give it to a visitor.
- An agent proposes it in the conversation and never does it.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A drawing is brought into the ceremony and developed there

**User Intent**: Guillaume wants the Weaverbird drawings on the table of the circle where he talks about them.
**Current Reality**: They are at the root of another episode. A companion is open in the ceremony.
**Natural Progression Steps**:
  1. He opens the ceremony's drawings from the ceremony's page or the phone, and names the drawing to bring in.
  2. The factory copies it into the ceremony with its origin.
  3. He marks a state and writes a question.
  4. The companion of that ceremony wakes, changes the drawing when the question asks for it, and answers on the mark.
  5. The page shows the changed drawing and the answer, and the answer is in the conversation.
**Achieved Outcome**: The ceremony holds a drawing that grew in it. The original is unchanged, and the page says whether it moved since.
**Supporting Features**: D1 to D6. Drawn in [`a-mark-in-the-ceremony.sqdf.json`](./a-mark-in-the-ceremony.sqdf.json).

**Creative Advancement Scenario**: Two companions of one episode

**User Intent**: Two people work in the same episode, each with a companion.
**Current Reality**: The episode has its own seat, and a second ceremony has a conversation.
**Natural Progression Steps**:
  1. A mark is made on a drawing of the second ceremony.
  2. Both listeners read the drawings they answer for. Only the conversation's finds the mark.
  3. It answers, in its conversation.
**Achieved Outcome**: One answer, in the place where the question was asked.
**Supporting Features**: D4.

**Creative Advancement Scenario**: A drawing goes back to the episode

**User Intent**: The circle agrees that the drawing it developed belongs to the episode.
**Current Reality**: It is in the ceremony, private.
**Natural Progression Steps**:
  1. The person chooses *Offer to the episode* and reads what will happen and who will see it.
  2. They confirm. The factory copies it under a name the episode does not hold.
**Achieved Outcome**: The episode shows the drawing, and its origin names the ceremony.
**Supporting Features**: D7.

## Where each part lives

| part | repository |
|---|---|
| the page, the routes, the reading of the folder, bringing in | jgwill/Miadi (`lib/ceremony-drawings.ts`, `lib/drawing-marks.ts`, `app/ceremony/[id]/drawings/`, `app/api/ceremony/[id]/drawings/`, `components/ceremony/ceremony-drawings.tsx`) |
| who hears a mark, the answer, the steps and cards, the wake, the companion's command | jgwill/miadi-orchestration-kit (`claude/mia-episode-companion/scripts/companion-drawings.mjs`, `mia-listen.mjs`) |
| the marks in the conversation's thread | jgwill/miadi-orchestration-kit (`phone-capture/`) |
| the board, the canvases, the marks' format | jgwill/smcraft, unchanged |

🌸: A person can work on a drawing in the circle where the question was asked, and choose later whether the whole episode sees it.
