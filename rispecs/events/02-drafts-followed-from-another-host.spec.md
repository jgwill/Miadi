# 02 — Drafts followed from another host

**Status:** ENVISIONED. Nothing here is built except what "Current reality" names.

**Version:** 0.1.1 (H1 decided, H2 suspended as an attention item, H4 added, 2026-11-17)

**Written:** 2026-11-17 by Mia (Claude Opus 5.5, gaia), in a fork of session `c778b089-1916-4130-8e6f-15a184046f36`, from Guillaume's side question of that day.

**Held by:** Episode 548, `miadi-chronicle://548`, beside `chronicle-draft-space-261117.md`.

**Tracking:** jgwill/Miadi#1054. Stands on jgwill/Miadi#1023 (a reader the author chose sees a draft by its relations) and jgwill/Miadi#1053 (the drafting space in the chronicle browser).

**Stands on:** `01-factory-fact-subscriptions.spec.md` in this folder, for any delivery outside the browser. Kin: `events.kin.md`.

## Desired outcome

A person on their own machine, with no chronicle folders on it, opens `miadi-chronicle` with their person token and the address of the Miadi front. A Drafts window lists the drafts an author has shown them, each by its relations, its state and its version. While the browser runs, a draft newly shown to them, a new version, a draft marked ready, and a draft withdrawn appear in that window, and the header counts what changed since they last looked. Enter on a draft shows its relations as doors. One key asks the author what the draft implies. The author, or the advance gate, decides. The answer, and the session prepared for it when there is one, appear in the same window.

No word of a draft leaves the author's host. The reader sees relations, state, version and the answer the author approved.

The outcome exists when these four things can be observed:

1. On a host with no `MIADI_CHRONICLE_ROOT`, `miadi-chronicle --url <front>` with a person token opens on the Drafts window and lists the drafts shown to that person.
2. Guillaume versions a draft he has shown to Gérico. Within one poll, Gérico's window shows the new version and the header counts it.
3. Gérico asks what the draft implies. Guillaume sees the request where he already decides them (`/drafts/<id>`, the connector's cards). Gérico's window shows the request as waiting, then its answer.
4. Guillaume follows Gérico's request of 2026-11-14 once, for all his drafts or those he names. From then on, every draft that matches is shown to Gérico without Guillaume sending a link for each one.

## Intent

Gérico, 2026-11-14 (factory mail uid 91): « oui, je veux recevoir tes brouillons comme événements — abonne-moi, pour que je puisse suivre ton screenwalk et voir ce que tu prépares. »

Guillaume, 2026-11-15 (uid 102, to Gérico): « le premier événement sera le brouillon marqué prêt le 13 novembre — relations seulement, aucun mot ne sort de ma machine. »

Guillaume, 2026-11-17, in the session: the client on Gérico's machine has "a section where my draft appears, and it enables them to actually do whatever what was implied in the event", and it may use the connector "if it's not a server", because the browser "depends on having the Chronicle folders on the system".

What this serves: a session prepared by one person and read by another person and their agent. Episode 044 (`miadi-chronicle://044`) holds the teaching on reciprocity that names this: a talking circle becomes reciprocal when another person's agent interprets it.

## Current reality (measured on gaia, 2026-11-17)

### The browser reads the chronicle from disk

- `miadi-chronicle` (`@miadi/chronicle-tui`) loads every episode from `MIADI_CHRONICLE_ROOT` or `--root` (`src/data.ts` `loadChronicle`). The Miadi app is used only for reads that depend on who reads them, and for writes (`--url`, `MIADI_PERSON_TOKEN`, `MIADI_API_TOKEN_WRITER`).
- The app has no JSON listing of episodes for a remote reader. `GET /api/chronicle/episodes` answers the mint door's usage, `?allocate=1` and `?number=N`. The `/chronicle` pages read a manifest server-side (`app/chronicle/lib/getManifest.ts`).
- On a host with no chronicle folders, the browser opens with no episodes.

### A draft can be shown to one reader (jgwill/Miadi#1023)

- The author shows one draft to one person: `POST /api/tide/drafts/<id>/readers { person }`. "Showing gives no permission and sends nothing: the author gives the link to the reader themselves."
- The reader reads it at `GET /api/tide/drafts/<id>/reader`: state, team, the session it would start, its version and when it changed, and the addresses, packages and capabilities it touches, limited to what this person can open. Never its words, pane, digest, paths, repositories or issues. It is read from tide on each request and kept nowhere.
- The reader asks "what does it imply?" with `POST /api/tide/drafts/<id>/implication`. The request carries no question text and starts nothing. The advance gate reads it, the author decides it when the gate does not, and an approved request is answered (`…/implication/<request>`). An approved request can carry the agent session prepared for its answer.
- Nothing lists the drafts shown to a person. A reader learns of a draft only from the link the author sends.

### Draft events stay on the author's host

- tide writes one envelope per change of a draft to `<MIADI_HOME>/drafts/events.jsonl`, 0600, on gaia (`@miadi/tide-contract`, the draft catalog). They follow `MiadiEventEnvelope`. The gateway's ledger, which `01` delivers from, follows `miadi.hooks.v1`, and holds no draft fact.

### The front and the connector

- The public front answers `GET /api/tide/drafts` with 401 when no token is given (`curl`, 2026-11-17), so the drafts routes are reachable from another host and gated by the person's token.
- `@miadi/connector` has no tool that lists or reads tide drafts. "Draft" in its code is a mission's draft and a calendar event's draft.
- Gérico's person on the wheel is `Jerry (Gerico)`, `being: human`, active.

## Specifications

### S0. A terminal draft can be the source of a Mission

Tide keeps the terminal draft, its versions, reserved launch ID and its lifecycle.
The factory Mission has a distinct identity and state. The author can explicitly
create a Mission in state `draft` from one saved terminal version. The Mission
keeps a relation to that draft and version. A retry returns the same Mission.
Missions lists the factory record and links to its source terminal draft. Tide's
later edits and state changes leave that Mission in `draft`.

Submitting a chosen version moves the Mission to `awaiting_decision`. An authorized
launch by the author can move it toward `running` with launch evidence. These
transitions are increment 4 of jgwill/Miadi#1274. The creation point in the author's
workflow is open. The explicit act in the first increment can be replaced there.

The author can grant the relation view to one active person or to a Talking Circle
they sit in. The list, reader view and implication request use the same rule.

| Caller | Read relations | Ask for an implication | Manage grants |
| --- | --- | --- | --- |
| Author | Preview | — | Add and withdraw, and create their factory Mission |
| Direct grantee | Yes | While in draft and no question is open | — |
| Current human or agent member of a granted circle | Yes | Same rule as a direct reader | — |
| Outsider or departed member with no direct grant | — | — | — |

The wheel supplies the seats of the caller's own factory identity. A wheel failure
withholds circle access. Direct grants are independent of circle grants. The relation
view carries lifecycle and version data and links the reader can open. The local draft
text, pane and reserved launch ID stay with the owning account.
The author reads the factory Mission itself. A grant on the terminal draft gives
the projected terminal relations through the reader door.

### S1. An author lets a reader follow their drafts

A standing record, written by the author alone, as showing is: "<person> follows my drafts", with a scope. The scope is one of three, and a record may hold several (H1, decided):

- **all** of the author's drafts;
- **an episode:** the drafts that name it, directly or through a ceremony held for it (the D10 relation of Episode 548);
- **a team label:** the drafts whose label names that team.

While it stands, a draft of the author that matches the scope is shown to that person when its first version is recorded, exactly as `POST …/<id>/readers` would show it. A draft that comes to match later (a new version names the episode) is shown at that version. Withdrawing the record stops new drafts from being shown and leaves those already shown as they are.

- `GET /api/tide/drafts/followers`, `POST { person, scope? }`, `DELETE { person }`: the author alone, from the same site, with the same refusals as `…/readers`.
- The per-draft limit on readers still holds. A draft that reaches it is not shown to more people, and the author sees which followers it left out.

### S2. What is shown to me

`GET /api/tide/drafts/shown` answers a named person with the reader projection of every draft shown to them, newest change first: the same fields as `…/<id>/reader`, plus the draft's id, its author's name and the state of this person's newest request. `?since=<cursor>` answers only what changed since that cursor, and the answer carries the next cursor. A draft withdrawn since the cursor is answered as withdrawn, once. No words, the same 401 and the same "not shown" silence as `…/reader`.

### S3. The Drafts window in the browser

- A key in the main view opens it (the key is chosen against the keys the browser already takes; `W` drafts for an episode since jgwill/Miadi#1053).
- It lists S2's answer: the author, the session it would start and its team, the state (being prepared, ready, launching, started, withdrawn), the version and how long ago it changed, and this reader's request when there is one.
- While the browser runs, it asks S2 with its cursor every 30 seconds, and only while a token is set. What changed since the window was last open is counted in the header, beside the attention count.
- Enter on a draft shows its relations as the browser shows a file's references: each one a chip whose doors open where this reader may open them.
- One key asks what the draft implies (`POST …/implication`). The window shows the request as waiting, then decided, then answered, with the answer's words as the author approved them, and the prepared session's address (`miadi-tmux://…`) when there is one.

### S4. The browser without chronicle folders

When no chronicle root is readable and `--url` and a person token are set, the browser opens on the Drafts window, and the episode list reads from the app: a listing route that answers what a signed-in reader may see of each episode (number, title, date, status, audience, lineage), the same rows `loadChronicle` builds from disk. Reading a vessel's files from the app is not part of this specification.

### S5. Facts for readers who are not running the browser

When `01` delivers facts to people, a draft shown to a person is a fact for that person: `draft.shown`, then `draft.versioned`, `draft.ready` and `draft.withdrawn` for drafts shown to them, each carrying the draft's id, its version and the reader it was projected for, never its words. Until then the browser's poll (S3) is the only delivery.

### S6. The connector as the reader's door from a chat

Two tools, both acting as the signed-in person: one that answers S2, and one that asks what a draft implies. The request reaches the author as the requests that already wait for decisions do. The browser keeps using the app's routes, because they already answer it with the person's token, and the connector stays the door for a chat client.

### S7. The reader is told what exists and how to take part

Each slice that ships is followed by one message to the reader, sent by the factory mail seat in the thread they already write in. It says, in the reader's language:

- **What exists now**, measured: which of S1 to S6 are built, the versions published, and what changed since the last message.
- **What to install:** Node 22 or later, `npm i -g @miadi/chronicle-tui` at the version that carries the Drafts window, and tmux if they want the browser beside their agent. On Termux, `--ignore-scripts`.
- **What they need:** their person token, issued to them at `/me` on the Miadi front and kept in a file they pass with `--env` (never pasted on a command line). The front's address, passed with `--url`. A draft shown to them, or Guillaume's yes to S1 for them.
- **How they open it:** `miadi-chronicle --env <file> --url <front>`, then the Drafts window's key.
- **How their agent reads the same drafts.** An agent in a tmux session on their machine reads S2 with the reader's token, acting for them, or with a token of its own when it is a person on the wheel (`being: agent`), which the author can then show drafts to as itself. From a chat client, the connector's tools (S6). The agent never receives a draft's words, because the routes never carry them.
- **Teachings they can ask for**, each one a session the factory prepares on their request: reading a draft by its relations (what each address opens and who may open it), asking what a draft implies and how the decision comes back, running the browser beside their agent in tmux, and giving their agent its own identity on the wheel so it can be shown drafts as itself. They ask by answering the message, and the answer is received as a reception (jgwill/Miadi#1024) rather than by a seat watching the mailbox.

The message names what is not built yet as not built. It is sent once a slice is deployed and published, never before.

## Held

- **H1. What following covers. Decided by Guillaume, 2026-11-17.** Following by episode and by team label is supported beside following all drafts (S1). His words: "for now, it's my factory. That's what I'm discovering in the last few days. But basically, we would be capable of hosting multiple Firekeeper factories inside of here. So basically, there are flexibilities […] it's really relevant to want to support sort of following drafts that are from an episode or from a team label because it's highly relevant."
- **H2. Whether the browser also speaks to the connector. Suspended by Guillaume, 2026-11-17.** This specification keeps the browser on the app's routes and gives the connector two tools for a chat client (S6). The question stays open as the attention item `chronicle-browser-through-connector` of Episode 548, which points here and to jgwill/Miadi#1054.
- **H3. Delivery outside the browser.** S5 waits on `01`'s held decisions (H1 to H5 there) and on the envelope question both specs name.
- **H4. A follow when several factories are hosted.** A Miadi host may hold several Firekeeper factories (H1, Guillaume's words). Which factory a follow belongs to, and whether a reader of one factory may follow an author of another, is not decided.

## Exportation

- This file lands in `rispecs/events/` beside `01`, and Episode 548 holds it under `rispecs:` (`rise://jgwill/Miadi/rispecs/events/02-drafts-followed-from-another-host.spec.md`).
- The first slice that a person can use is S2 and S3. Guillaume shows a draft to Gérico with the route that exists today. Gérico sees it in his browser and asks what it implies. S7's first message follows that slice. S1, S4, S5 and S6 follow, in that order, each with its own S7 message.
- The two-host proof is observation 1 above, run on a host other than gaia with Gérico's token, after the app that answers S2 is deployed on :3335.
