# @miadi/companion-ui

<!-- {% raw %} -->

An episode's companion seat, as React: the conversation a person held with the seat, and
the opener that plans and opens the seat for an episode.

In the Miadi stack, a companion seat is an agent session bound to one Chronicle episode.
The person speaks a take on the phone page, the seat answers, and the answer is voiced.
This package shows that conversation in order (the person's takes, the seat's replies, each
with its playback) and lets a page open the seat without going to the cockpit.

```bash
npm i @miadi/companion-ui
```

## The conversation

```tsx
import { buildCompanionThread, CompanionDialogue, CompanionCard } from "@miadi/companion-ui"

const thread = buildCompanionThread({ takes, replies, voices })

<CompanionDialogue thread={thread} takeSpeaker="William" takeAudioUrl={(take) => urlOf(take.audioPath)} />
<CompanionCard thread={thread} conversationHref="/chronicle/ep/companion" links={[...]} />
```

- **takes**: `{ id, at, text, audioPath?, purpose?, written? }`, one per recorded take. A take with
  `purpose: "labelling"` belongs to something else and is left out. `written: true` (0.6.0) is a
  message the person typed without recording: `text` holds their words and there is no audio.
- **replies**: `{ id, take, text, seat, session?, at, related?, feedback?, steps? }`, one per reply.
  `steps` (0.3.0) is a reply that walks the episode's diagrams (jgwill/smcraft Spec 84):
  `{ say, title?, doc?, focus?, spotlight?, region? }` each, element names as the loom writes
  them. With `onWalk`, a turn that has steps offers "Walk it on the diagram" and hands the turn
  to the host, which plays it on its board (Miadi's episode room does).
- **voices**: voice-ledger records reduced to `{ id, at, text, persona, source, src, session? }`.
- **marks** (0.4.0): what a person pointed at on the episode's drawings and wrote there, with
  the thread an agent answered in, as each drawing's sidecar keeps it (jgwill/smcraft Spec 83):
  `{ id, doc, drawing, title?, elements, area?, text, author: { name, role }, at, lastAt, status, replies }`.
  A mark turn takes its place by when it was made. A reply with `mark: { id, doc }` answers a
  mark by voice: it says "answers your mark on …", and the mark lists it in `voiced`.

A reply is voiced in parts of at most 900 characters, each its own ledger record.
`buildCompanionThread` finds each part in the text of the reply it was cut from and plays
them in text order. A voice whose `source` is `phone-capture` is a companion reply
(`isCompanionVoice`); a host lists every other voice as the episode's recordings. A
companion voice that no reply record holds becomes a reply of its own, so a host without
the reply records still shows what the seat said.

A mark turn reads "You marked Recorded, Upload and Published on Screenwalk" (with
`readerMarks`, for the person who marks; otherwise under its author's name), then its words,
the thread under it, and "answered", "waits for Mia" or "resolved". With `onOpenMark` it offers
"See it on the drawing" and hands the turn to the host, which opens the drawing on that mark's
thread; `canOpenMark` withholds the button for a drawing the host's board does not draw. A mark
has no playback and no thumbs. `sayMarks(thread)` says the marks in one line per drawing
("7 marks on Screenwalk: 6 answered by Mia, 1 resolved"); `CompanionCard` shows it, so a card
that shows only the latest turns still says what the drawings hold.

`CompanionDialogue` shows the latest turns (`initialTurns`, default 12) and offers the
earlier ones. Each turn plays from one audio element per surface; a reply plays its parts
one after another. `CompanionCard` is the short form: the latest exchange, a link to the
whole conversation, the host's links, and a slot for the opener.

## The opener

```tsx
import { CompanionOpener, httpCompanionTransport } from "@miadi/companion-ui"

<CompanionOpener transport={httpCompanionTransport("/api/tide/companion")} episode="120" seats={["mia"]} />
```

It asks for the plan first (`tide companion open --format json`), says it in words, and
carries out that plan only when the gold button is pressed. Without `episode` it shows a
number field. With more than one seat it offers a choice. The transport receives
`{ episode?, ceremony?, seat?, archive?, model?, codeMode?, run? }` and answers tide's plan, or a
refusal with `status` and `error`.

A companion is opened in a ceremony (0.5.0), never on an episode alone. With no `ceremony` the
seat takes its place in the episode's root ceremony, and an episode that has none is refused:
the opener shows tide's reason and, with `places.roomHref`, a link to the room where the root
ceremony is opened. The plan says the place before anything runs (`sayPlace`): the ceremony, a
new conversation or one that goes on, and, for a seat that holds no participation in its own
name, the reason tide gives.

```tsx
<CompanionOpener
  transport={transport}
  ceremony={ceremonyId}                       // the ceremony the page stands in, chosen first
  places={{
    ceremonies: [{ id, name: "Talking circle, 3 Dec", root: true, episode: "2026-12-03-episode-587-…" }],
    newCircleHref: "/circles/new?episode=…",  // the host's own pages: the opener creates nothing
    newCeremonyHref: "/ceremony/new?episode=…",
    roomHref: "/chronicle/…",
  }}
/>
```

`scope` says what the page is when it is neither that ceremony nor the episode: a circle's page passes
`scope="in this circle"`, and the ceremony it passes is only the one chosen first.

`places` may be a function of the episode typed, asked with the plan: `(episode) => Promise<CompanionPlaces | null>`.

`COMPANION_SEATS` is what `tide companion open --seat` accepts: `mia`, the episode's own seat,
and `orpheus`, who answers in a conversation of a ceremony. It needs ironsilk 0.9.140 or later.

`CompanionGlyphBar` draws one glyph per agent that holds a seat (🧠 for Mia), and the host
shows the opener of the one pressed, so the opener takes no room until it is wanted:

```tsx
<CompanionGlyphBar agents={agents} open={seat} onToggle={(key) => setSeat((s) => (s === key ? null : key))} />
{seat && <CompanionOpener transport={transport} seats={[seat]} />}
```

`agents` is `{ key, name, glyph, role?, seat }[]`; Miadi serves it at `/api/factory/agents`.
Ref: jgwill/Miadi#817.

## Reading the files: `@miadi/companion-ui/node`

```ts
import { readCompanionTakes, readCompanionReplies, readCompanionForks, companionRepliesDir } from "@miadi/companion-ui/node"

readCompanionTakes(episodeDir)                       // captures/<12-digit take>/capture.json + its English transcript,
                                                     // or message.json alone for a written message
readCompanionReplies(companionRepliesDir(), episode) // <state>/replies/<episode>.jsonl + feedback/<episode>.jsonl
readCompanionForks(episodeDir)                       // branches/<name>/ folders that hold a brief
readCompanionMarks(episodeDir)                       // diagrams/**/<name>.<kind>.marks.json, three folders deep at most
readCeremonyExchange(episodeDir, ceremonyId)         // ceremonies/<id>/companion/: p<n>.jsonl and each conversation's folder
readRootCeremony(episodeDir)                         // the ceremony the episode's circle door opened, from its notes.md
```

`readCeremonyExchange` (0.5.0) reads `miadi.companion-exchange.v1`, the lines a companion's seat
keeps in the ceremony it takes part in: `{ ceremony, seats, takes, replies, marks }`, each with its
`participation`, or null when nothing was said there. A line kept twice counts once, and a line a
`retract` names is left out. `exchangeForReaders` removes a person's takes and their words, for a
reader who does not write; `latestExchange(exchange, n)` keeps the last n things said.
`buildCompanionThread({ ...exchange, voices, recordedOnly: true })` is that ceremony's conversation:
with `recordedOnly` a voice of no reply in it is left out, not shown as a reply of its own.

Only the descriptor and transcript of a take are read, never its audio. A reply's origin
(user, host, pane, working directory) and its loop record stay on the host.
`readCompanionMarks` gives the latest 40 marks, each text cut at 4000 characters, a mark's
author and repliers by name and role only; a sidecar that does not parse, a symbolic link and
a hidden folder are left alone. A reply's `mark` is kept only when its id is the loom's
(`m-…`) and its drawing an absolute `.json` path.
`companionRepliesDir` follows the phone page's own order: `MIADI_PHONE_CAPTURE_STATE_DIR`,
`$XDG_STATE_HOME/miadi-phone-capture`, `~/.local/state/miadi-phone-capture`.

## Entry points

| import | holds | React |
|---|---|---|
| `@miadi/companion-ui` | everything below, and the components | yes (client modules) |
| `@miadi/companion-ui/thread` | `buildCompanionThread`, `isCompanionVoice`, the types | no |
| `@miadi/companion-ui/seat` | the plan types, `sayPlan`, `httpCompanionTransport`, `COMPANION_SEATS` | no |
| `@miadi/companion-ui/node` | the file readers | no (Node) |

A server component imports from `./thread` and `./seat`.

## The contract

No component fetches, holds a URL or a token, or knows a chronicle root. The host decides
who hears a take (`takeAudioUrl` answers null) and who may open a seat (it renders the
opener or not), and passes the transport.

## Test

```bash
npm test
```

<!-- {% endraw %} -->
