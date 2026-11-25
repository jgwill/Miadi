# RISE Specification: a decomposition is a ceremony in a talking circle

## Status: 📋 PROPOSED, nothing built · Issues: jgwill/Miadi#1087 (the doors), jgwill/mia-code#100 (miaco's step), miadisabelle/mightyeagle#27 (the session that builds it)

Guillaume, 2026-11-23: "You'll have to propose integration of a PDE ceremony with the actual ceremony of a talking circle with new specs because there's no relation the current endpoint that we have on the miadi.sanctuaireagentique.com (so that PDE are directly a CEREMONY within a talking circle."

This spec proposes that relation. It builds nothing. Its drawing is `pde-ceremony-in-circle.erdf.json` beside it. It continues `06-pde-observing-seat.rispec.md`, whose last state, `returned`, is "the summary spoken into the circle and the episode", and it reuses that spec's entity names so the two drawings read as one model.

## R — Reverse Engineering

Read on 2026-11-23 from `miadisabelle/mightyeagle` at `d0fb4d7d` and jgwill/mia-code at `698825f`.

### What a ceremony is today

- The record is `CeremonyLog` (`@medicine-wheel/ontology-core` 0.27.16, `dist/types.d.ts:175-207`): `id`, `type`, `direction`, `participants`, `intentions`, `timestamp`, `relations_honored`, `episode_path`, `circle_id`, `subject_id`, `closes`.
- `CeremonyType` (`types.d.ts:167`) is `smudging`, `talking_circle`, `spirit_feeding`, `opening`, `closing`. The list is copied in `app/api/circles/[id]/ceremonies/route.ts:14` and `app/api/ceremony/list/route.ts:24`.
- A circle opens a ceremony with `POST /api/circles/{id}/ceremonies`, which accepts `subject_id` (`route.ts:44-47`; its comment names `pde:<root uuid>`).
- A turn is a beat on the wheel with `ceremonies:[id]`, `speaker`, `witnesses` and `origin.producer "miadi:talking-circle"` (`app/api/ceremony/[id]/turns/route.ts:44-54`). The route refuses system identities (`:24`): a turn is always spoken by a person or an agent in their own name.
- A ceremony closes with a `closing` record that names it in `closes` (`app/api/ceremony/[id]/close/route.ts:15`).

### What a decomposition is today

- A folder `.pde/<YYMMDDHHmm>--<uuid>/` written by miaco, with `meta.json`, `pde-<uuid>.json`, `pde-<uuid>.md`, and since miaco 0.21.0 a `settlements/` folder and a *Settled* section that lists the author's questions first (jgwill/mia-code#99).
- The app reads it from disk and from Redis (`GET /api/pde/{uuid}`, `lib/pde/fs-store.ts:95`) and draws it at `/pde/{uuid}` with `@miadi/pde-core` and `@miadi/pde-ui`.
- Neither `StoredDecomposition` (`packages/pde-core/src/index.ts:82`) nor the `meta.json` schema (`types/pde.ts:60-105`) has a field for a circle or a ceremony.

### Where the two already meet

1. **The milestone hook, and only it.** `.github-hooks/handlers/milestone_chain_helpers.sh:180-216` adds the PDE to the milestone's episode, creates the wheel node `pde:<uuid>` (kind `miadi_pde`) and opens an `opening` ceremony with `subject_id: pde:<uuid>` in the milestone's circle. `app/api/pde/milestone-chain/route.ts:104-122` then writes the chain's turns as beats directly on the wheel.
2. **miaco reads, and never writes.** `miaco/src/wheel-memory.ts:194-198` reads `…/api/ceremonies?subject_id=pde:…&type=opening`; its comment says "None until something records the PDE." Its memory tools are read-only (`:21-27`). No miaco step opens a ceremony.
3. **Memory already follows a subject.** `POST /api/ceremony/{id}/memory` with scope `subject` reaches every ceremony sharing the `subject_id` (`route.ts:73-75`). Rule W11 leaves the PDE's own opening ceremony out of its memory (`lib/milestone-compaction.ts:284`).
4. **A page with the word and not the thing.** `/pde/{uuid}/ceremony` shows the Engineer, Ceremony and Story views stored by `/api/pde/consume`. It is not a ceremony on the wheel.

### What this leaves a person without

- A decomposition made outside a milestone has no node, no ceremony and no circle. That is every decomposition made by hand with `miaco decompose run`, including those held in an episode through `/api/chronicle/episodes/{ref}/pdes` (Episode 044's `pde-in-the-chronicle-261013/README.md`, N3 and Q1).
- The questions a settle pass leaves for the author sit in a markdown file in a repository on one host. The people who can answer them sit in circles on the Miadi app.
- `GET /api/ceremony/list` cannot be filtered by `subject_id`, so nothing can ask "which ceremonies are about this decomposition".
- jgwill/Miadi#647 already says it: "a PDE tree is already a ceremony without a circle."

The case that prompted this spec: the root decomposition of 2026-11-23, `.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/` in this repository. Its questions concern Guillaume and Jerry. Both sit in talking circles; the decomposition sits in a folder on eury.

## I — Intent

**Primary intent.** A decomposition is opened as a ceremony of a talking circle. Its primary intent is the ceremony's intention. What the engine settled and what it asks are turns. The people of the circle answer where they sit. The decomposition reads their answers as its memory and is revised by them. When the work is done, its summary is returned to the circle and its episode.

**What this keeps.**

- The folder stays the record of how a prompt was understood, written by miaco, committed with the work.
- The wheel stays the one store of ceremonies and turns (jgwill/Miadi#647).
- A turn is spoken by someone in their own name. An agent's seat speaks with its own token; the Factory's writer token never speaks.

**What this changes for the people involved.** A question for a person is asked in a circle that person sits in, by a named speaker, where the others of the circle can witness it. A decomposition about someone's work is no longer discussed only in a place they cannot enter.

## S — Specification

### 1. The binding

One decomposition tree has at most one ceremony of its own: the root's. It is recorded in three places that name each other.

| where | what is written |
|---|---|
| the root's `meta.json` | `ceremony: { circle_id, ceremony_id, miadi_url, opened_at, opened_by }`, written once by the step that opens it |
| the wheel | the node `pde:<root uuid>` (kind `miadi_pde`, title = the primary intent), and a ceremony with `subject_id: pde:<root uuid>`, `circle_id`, `episode_path` when the circle has one, and `intentions: [<the primary intent, as the PDE states it>]` |
| the app's stored decomposition | the same `ceremony` block, read from `meta.json` |

The ceremony's `type` is decision D1 below.

### 2. Turns: what the decomposition says, and what it hears

Each turn is a beat as today, with `pde_id`, `root_pde_id` and a `kind`, and `origin.producer` naming the miaco step (`miaco:decompose`, `miaco:settle`, `miaco:steer`, `miaco:return`).

| kind | spoken by | when | what it holds |
|---|---|---|---|
| `intent` | the seat that ran the decomposition | at opening | primary intent, the secondary intents as a list, the folder's address `miadi-pde:<uuid>` |
| `settled` | the same seat | after each settle run | how many items evidence settled, each with its evidence in one line |
| `question` | the same seat | after each settle run | one turn per question left for a person, addressed to that person by name |
| `answer` | a person or an agent of the circle | when they choose | their words. `responds_to` names the question's beat |
| `child` | the seat that decomposed the child | when a child PDE is written | the child's kind, uuid and primary intent |
| `step` | the seat that did the work | when a commit completes an action | the action, the commit, the issue |
| `return` | the seat that closes | at closing | the summary: what exists now, what stays open, for whom |

`question` and `answer` are the pair the app already has as a turn and its response (`/api/ceremony/{id}/turns/{beatId}/respond`).

### 3. Memory

- `miaco memory resolve --pde <id>` already reaches the subject `pde:<root uuid>`. With a ceremony bound, an `answer` turn makes its question `answered`, cited by beat and speaker.
- Rule W11 is widened: a decomposition's memory leaves out the turns its own steps produced (`origin.producer` starting `miaco:`), and keeps every turn a person or another agent spoke. A decomposition never cites itself as memory.
- `miaco memory apply` revises the PDE from what was answered, as it does today.

### 4. Children, and circles with other people in them

- A child decomposition (issue, lane, sub-task, follow-up, refinement, sibling, point) is a `child` turn in the root's ceremony. It opens no ceremony of its own by default.
- A child whose questions concern people who do not sit in the root's circle may be bound to a circle those people sit in. It then has its own ceremony (`subject_id: pde:<child uuid>`), and the root's ceremony carries the `child` turn that names it. This is how a question for Jerry is asked in a circle Jerry sits in, and not relayed to him from a circle he cannot see.
- No circle is created by a decomposition. The circle exists first and is named by the person who runs the step.

### 5. The doors (jgwill/Miadi)

| method | path | what it does | who may |
|---|---|---|---|
| POST | `/api/pde/{uuid}/ceremony` | body `{ circle_id }`. Creates the node if absent, opens the ceremony, writes the `intent` turn, returns `{ ceremony_id, circle_id }`. A second call for the same pair returns the same ceremony with 200 | whoever may open a ceremony in that circle today: its facilitator, an admin, or a member with `facilitate_ceremony` |
| GET | `/api/pde/{uuid}/ceremony` | the ceremony, its turns by kind, its open questions | whoever may read the circle |
| GET | `/api/ceremony/list?subject_id=` | ceremonies about one subject | as the list today |
| page | `/pde/{uuid}` | names the circle and links the ceremony | as the page today |
| page | `/circles/{id}` | lists the decompositions the circle holds, each with its count of open questions | as the page today |

The turns, respond, witness and close routes are used as they are.

### 6. miaco's step (jgwill/mia-code)

```bash
miaco decompose run -P prompt.md -w <vessel> --settle --within circle:<id>   # decompose, settle, open the ceremony, speak
miaco decompose ceremony open --pde <id> --within circle:<id>                # bind a folder already on disk
miaco decompose ceremony status --pde <id>                                   # the ceremony, its open questions
miaco decompose settle --pde <id>                                            # as today, then speaks what changed
miaco decompose return --pde <id>                                            # the closing summary, then closes
```

- The app's address is `MIADI_PUBLIC_URL`, else `MIADI_API_URL`. The speaker is the seat's own token (`MIADI_PERSON_TOKEN`, else the seat token the host sets). With no token the step refuses and says which variable to set. It never falls back to a shared token.
- `--within circle:<id>` already scopes memory. Here it also names the circle to open in, so one flag carries both.
- A failed call to the app never undoes the decomposition: the folder is complete, the failure is reported, and `ceremony open` can be run again.

### 7. The lifecycle

`06` names the states of the work (`requested` … `returned`). The ceremony adds four states of its own, drawn in `pde-ceremony-in-circle.erdf.json` as the `state` of `DecompositionCeremony`:

| state | entered by |
|---|---|
| `unbound` | a decomposition exists and no circle holds it |
| `open` | `ceremony open`, or `run --within` |
| `awaiting_people` | at least one `question` turn has no `answer` |
| `returned` | `decompose return`: the `return` turn is written and the ceremony is closed |

`awaiting_people` returns to `open` when the last open question is answered. `06`'s `awaiting_author` and this spec's `awaiting_people` are the same wait, seen from the folder and from the circle.

## Decisions held for Guillaume

### D1 · The ceremony's type

- **O1 (recommended):** `talking_circle` with `subject_id: pde:<root uuid>`. No change to `@medicine-wheel/ontology-core`. A reader tells a decomposition's ceremony from another by its subject.
- **O2:** a new `decomposition` value in `CeremonyType`. It reads plainly in a list, and it needs an issue in jgwill/medicine-wheel first, a release, and the two copied lists changed here.

### D2 · What the milestone hook's `opening` ceremony becomes

Keep it as the milestone's opening and bind the decomposition's own ceremony beside it, or replace it with this one. Replacing removes the need for the first half of W11.

### D3 · The prompt's words in the circle

The `intent` turn carries the primary intent and the folder's address. Whether the prompt's own text is spoken into the circle is decided per decomposition by the person who ran it, because a prompt can carry someone's words that were not given to that circle.

### D4 · Which circle holds a root

A root that names an episode goes to that episode's main talking circle. A root that names none waits, `unbound`, until a person names the circle. This spec proposes no default circle.

## E — Exportation

- `pde-ceremony-in-circle.erdf.json`, beside this file: Decomposition, DecompositionCeremony, WheelNode, TalkingCircle, CircleMember, Person, Ceremony, Turn, AuthorQuestion, SettledItem, Episode.
- The state machine and one scenario (a question asked in the circle, answered by a person, read back by `memory resolve`) are drawn by the session that builds this, with `06`'s `PdeLifecycle`, as members of one system.
- `STATUS.md` lists this spec as PROPOSED. `pde.kin.md` names the circles and the ceremony routes as relatives.

### Acceptance checks

1. `POST /api/pde/<uuid>/ceremony` in a circle the caller facilitates answers 201 with a ceremony id. The same call again answers 200 with the same id.
2. `GET /api/ceremony/<id>` shows the subject `pde:<uuid>` resolved, with the primary intent as its title.
3. `miaco decompose run … --settle --within circle:<id>` leaves a `ceremony` block in `meta.json`, one `intent` turn, and as many `question` turns as the *Settled* section has questions for the author.
4. After a person answers one question in the circle, `miaco memory resolve --pde <id>` marks it `answered` and cites that beat and speaker. `miaco memory apply` revises the PDE.
5. No turn produced by a `miaco:` step is cited in that decomposition's own `memory-resolution.md`.
6. `/pde/<uuid>` names the circle. `/circles/<id>` lists the decomposition with its open questions.
7. A child decomposition appears as one `child` turn in the root's ceremony.
8. With no seat token set, `ceremony open` exits non-zero, names the variable, and the folder is unchanged.

## Related

- jgwill/Miadi#647, jgwill/Miadi#867, jgwill/Miadi#1081, jgwill/Miadi#286, jgwill/Miadi#778
- jgwill/mia-code#99, jgwill/mia-code#98, jgwill/mia-code#96, jgwill/mia-code#91
- jgwill/smcraft#30 (marks on a live session held as a ceremony in a talking circle: the same shape for another subject)
- `06-pde-observing-seat.rispec.md`, `rispecs/medicine-wheel/ceremony/`, `rispecs/pde-orchestration-ceremony/`
- Foundations: miadi-foundation://ritual-design-indigenous-research-paradigms, miadi-foundation://annotation-as-coordination, miadi-foundation://delegation-and-adjustable-autonomy, miadi-foundation://miaco-teaching-pragmatics-and-implicature
- Wilson (2008), p. 125 and the passage on sharing a relationship's power, as kept in `/opt/iaip/sources/wilson-2008-research-is-ceremony/GUIDANCE.md`
