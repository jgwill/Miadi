# Who sees which part of an episode

> Proposed on 2026-12-23, from Guillaume's take of that morning. Every number marked *measured* was counted that day on the 249 episode folders, on the chronicle's medicine wheel, or on the public site read without an account. Everything else is a proposal until Guillaume rules on it.

## 1. What will exist

An author opens an episode to the public, and a visitor sees the parts the author chose. A person with an account opens a closed episode they do not sit in, reads what it is about and its script, and asks to read more or to take part. A person seated in one of its circles reads the working parts too. One rule gives all three answers, and every page and route reads that rule.

## 2. What is true today

**One switch per episode.** `audience: public` or `audience: community` in `episode.yaml` (jgwill/Miadi#712). `lib/chronicle-audience.ts` reads it. 55 files of the app import it, 38 of them under `app/api` *(measured)*.

| who reads | a closed episode (`community`) | a public episode |
|---|---|---|
| a visitor | nothing: the page asks them to sign in | everything the room shows, except three folders |
| a person with an account | everything the room shows, except three folders, with or without a seat | the same |
| a person who may write in the factory | the three folders too | the same |

**Three folders are held back by name:** `captures/`, `ceremonies/` and `desk/` (`OUTSIDE_THE_ROOM` in `@medicine-wheel/episode-vessel`). Two things kept inside `captures/` are shown in the room on purpose: the files of a notebook, and the reading of a screenwalk.

**The exchange is held back from a visitor, since jgwill/Miadi#1367.** `lib/private-exchange.ts` holds that one rule: what a companion and a person say to each other, by text, by voice or on a drawing, is for people signed in. A visitor hears a voice of the ledger only when a teaching of the episode names it. This was asked for on 2026-12-23, after this specification was first written, and it settles the `exchange` row for the visitor only.

**A seat opens no file.** It opens what was said in that circle's ceremonies (`lib/ceremony-access.ts`). An account alone opens the files.

*Measured:*

- 246 episodes are closed and 3 are public. One of the three has no `audience` line, and an absent line reads as public.
- The folders hold 177 different top-level folder names and 907 different top-level file names. A list of names cannot carry this rule.
- The schema names 13 kinds of things an episode holds (`EPISODE_HOLDING_KINDS`). `mail/`, `routing-*/`, `lanes/`, `briefs/`, `handoffs/`, `film/`, `teachings/` and most other folders are names that someone gave, and the schema does not know them.
- 203 episodes have no Root Circle. 180 have no circle at all, so nobody can be a seated reader there yet.
- Five people on the wheel hold a role, and four of them are administrators. Fourteen agents hold a role, and nine of those are not administrators. So the middle reader is an agent today, almost always.

## 3. The tension

The folder of an episode holds what was made to be read and what was said while making it. The switch treats them as one thing. An author who wants a stranger to read a script must show the working notes too, or show nothing. This specification separates the two without splitting the folder.

## 4. The three readers

| reader | who it is |
|---|---|
| **visitor** | no account, or a session the factory does not recognise |
| **account** | a person or an agent with an account, who sits in none of the episode's circles |
| **seat** | a person seated in the episode's Root Circle or in another of its circles. Guillaume named both in his take, so both open the same parts |

- An administrator reads as a seat in every episode. Ceremonies keep their own rule (section 6, L6).
- An agent reads with its own account. When it speaks for a person it serves, `lib/ceremony-access.ts` already resolves that person, and the same resolution is used here (jgwill/Miadi#1238).
- When the wheel cannot be read, nobody can be shown to hold a seat. The reader is then **account**, never **seat**.

## 5. The parts, and who sees them

How to read the table:

- **yes**: seen without anyone choosing it.
- **shown**: hidden until the author shows it.
- **no**: never seen by this reader, and the author cannot change that.
- **own**: the part keeps a rule it already has.

A visitor sees any of this only when the episode is public. In a closed episode a visitor sees nothing, as today.

### 5.1 What the episode is

| part | what carries it | named by the schema | episodes *(measured)* | visitor | account | seat |
|---|---|---|---|---|---|---|
| `identity`: number, title, goal, date, series, cover | keys of `episode.yaml` | yes | 249 (goal: 199) | yes | yes | yes |
| `chapters`: titles, and what each answers | `chapters:` | yes | 2 | yes | yes | yes |
| `lineage`: the episodes it continues or relates to | `lineage:` | yes | 143 | those they can open | yes | yes |

### 5.2 What was made to be read, heard or watched

| part | what carries it | named by the schema | episodes | visitor | account | seat |
|---|---|---|---|---|---|---|
| `script`: script, narration, synopsis, chapter and interlude texts | file names at the top of the folder | no | 94 | shown | yes | yes |
| `voice`: a reading of one of those texts, or of a teaching | file names, `audio:`, a ledger entry that names what it reads | in part | 51 | shown | yes | yes |
| `foundation`: names and texts | `foundations:`, `foundations/` | yes | 23 lists, 14 folders | shown | yes | yes |
| `teaching` | `teachings/` | no | 7 | shown | yes | yes |
| `film`, `book`: the finished work, not its workshop | a record that names the file | in part | 10 and 7 folders | shown | shown | yes |
| `image`, `diagram` | `images/`, `diagrams/`, `media:` | in part | 16 and 20 | shown | shown | yes |
| `notebook`: its finished report, film or picture | `notebooks:` | yes | 15 | shown | shown | yes |
| `review`, `screenwalk` | `reviews:`, a screenwalk's reading | yes | 27 and 10 | own: those already public | own: those already public | yes |

### 5.3 What the work stands on

| part | what carries it | named by the schema | episodes | visitor | account | seat |
|---|---|---|---|---|---|---|
| `specification`, `capability`, `prototype` | `rispecs:`, `capabilities:`, `prototypes:` | yes | 33, 13, 12 | shown | shown | yes |
| `inquiry` | `inquiry/` | yes | 59 | shown | shown | yes |
| `source`: source ledger, source issues, plot threads | `source-ledger.md`, `references:`, `threads.yaml` | in part | 70, 198, 17 | shown | shown | yes |
| `attention`: the open questions | `attention.json` | yes | 19 | shown | shown | yes |
| `public-post`: a post that went out, and its picture | `page-posts/` | no | 2 | shown | shown | yes |

### 5.4 How the work was done

| part | what carries it | named by the schema | episodes | visitor | account | seat |
|---|---|---|---|---|---|---|
| `decomposition` | `pdes:`, `pre-productions/` | yes | 7 lists, 34 with files | no | no | yes |
| `trace`: prompts and traces | `tracing:` | yes | 29 | no | no | yes |
| `brief`: routing, lanes, handoffs, plans | folder names | no | 27 | no | no | yes |
| `mail` | `mail/` | no | 3 | no | no | yes |
| `progress`: status, revision notes, held list, `AGENTS.md`, `README.md` | file names | no | 149 | no | no | yes |
| `workshop`: what a film, a notebook or a voice was made from | inside `film/`, `captures/notebook-*` | no | 15 with a notebook, 10 with a film | no | no | yes |
| `manifest`: `episode.yaml` as a file | the file itself | yes | 249 | no | no | yes |

### 5.5 Who was there, and what was said

| part | what carries it | episodes | visitor | account | seat |
|---|---|---|---|---|---|
| `members`: who sits in its circles | the wheel | 69 | no | that a circle exists and can be asked. No name | yes |
| `comment` | the connector's ledger | not counted | no | the ones they wrote | yes |
| `ceremony` | the wheel, `ceremonies/` | 77 folders | no | no | own: the circle that holds it |
| `exchange`: what a companion and a person said to each other, written or spoken | `ceremonies/*/companion/`, marks, the other entries of the voice ledger | 6 folders | no | no | own: the ceremony it was said in |
| `take`: what a person recorded | `captures/` | 32 | no | no | own: the ceremony it was said in. With no ceremony, who may write, as today |
| `desk` | `desk/` | 4 | no | no | own: who may write, as today |
| `session`, `mission` | the factory's own records | not counted | no | no | own: who may write, as today |

### 5.6 Everything else

| part | episodes *(measured)* | visitor | account | seat |
|---|---|---|---|---|
| `unnamed`: a file or a list key the table does not know | 176 episodes, 3,032 files, 119 folder names | shown | shown | yes |

A reader who is refused a part is told nothing about it: no name, no count and no locked row. The one exception is the sentence that says an account can ask (`asking.spec.md`).

## 6. The rules

### L1. The episode's own switch comes first

A closed episode shows a visitor nothing, whatever its author has shown. Closing an episode is always enough to close it.

### L2. A part nobody named is hidden

It is hidden from **visitor** and **account**. This is what makes the rule safe for a folder name that nobody has invented yet.

### L3. An answer is built from what may be seen

A route never takes the whole record and removes what is private. It starts empty and adds the parts this reader may see. A key added to the record later appears nowhere until the table names it. The method is the one of `rispecs/screenwalk-entry-door/13-portal-audience-projections.spec.md`.

### L4. The rule holds on the part, not on the door

A script is reached by its card, its file, the viewer, the voice that reads it and the terminal client. All of them answer the same. The manifest is projected like any other record: **visitor** and **account** receive the keys of the parts they may see, never the file.

### L5. A folder does not decide for what is inside it

A film's folder holds the finished film and the workshop that made it. Only the file that a record names as finished is the part `film`. The trial on real episodes showed why: a first version of the counting script let a chapter's folder speak for its files, and it opened the text of a letter kept beside the chapter. The voice ledger is the same case: beside readings of a script it holds spoken replies, which belong to the exchange. A voice belongs to what it reads, and one that names no text is `exchange`.

### L6. Ceremonies keep the rule they have

A seat in one circle of an episode does not open the ceremonies of its other circles. `lib/ceremony-access.ts` stays the only answer for a ceremony, a take said in it, and a companion's exchange.

### L7. Naming a person hides nothing

Guillaume ruled in jgwill/Miadi#962 that naming a person is not a release. No row of the table is hidden because a text names someone.

## 7. Where the rule lives

**In `@medicine-wheel/episode-vessel`, beside the switch and the three folders.** That package already holds the law of the room, and the web app, the file routes, the viewer and the terminal client read it. `packages/episode-vessel` in this repository re-exports it and says in its own text: change the law there, not here.

| what | where | what it does |
|---|---|---|
| `EPISODE_PARTS` | the wheel's `episode-vessel` | the table of section 5, as data: key, label, what carries it, and the answer for each reader |
| `partOf(path or key)` | the same | which part something belongs to. Answers `unnamed` when nothing matches |
| `mayRead(part, reader, shown)` | the same | yes or no. Every other function asks this one |
| `projectEpisode(manifest, reader)` | the same | the record a reader may have |
| `readerOf(request, episode)` | `lib/` of this repository | visitor, account or seat. It needs identities and circles, which belong to the app |

- The wheel's packages never import `@miadi/*`, so the schema cannot be imported there. A test in this repository compares the two: it fails when `EPISODE_HOLDING_KINDS` holds a kind the table does not name.
- `OUTSIDE_THE_ROOM` becomes three rows of the table. It stays exported until every caller has moved.
- The 55 files that ask the switch today ask `readerOf` and `mayRead` instead. A test lists them, and fails when a route reads an episode without asking.

## 8. How an author shows a part

One list in `episode.yaml`, named `shown:` in this proposal:

```yaml
shown:
  - part: script            # a part of the table
    to: visitor             # visitor, or account. visitor includes account
    by: <the person's name>
    at: 2026-12-23T12:00:00Z
  - path: images/three-readers.png   # or one file, whatever part it is in
    to: visitor
    by: <the person's name>
    at: 2026-12-23T12:00:00Z
```

- **Where it is done.** On the episode's page, each part carries who sees it, and a person who may write changes it there. The connector and the command line write the same line through a narrow writer like the one that sets `audience:` today (`POST /api/chronicle/episodes/{ref}/audience`).
- **What it refuses.** A part whose answer is **no** cannot be shown, and neither can a file inside one. To publish a sentence from a brief, a person writes it in a text that is meant to be read.
- **Making an episode public shows one screen first:** the parts a visitor will see, and the parts they will not. Nothing is ticked in advance except `identity` and `chapters`.
- **Taking it back** removes the line. The next request answers without the part. A copy someone already made is out of reach, and the screen says so.

### 8.1 Later: an exchange made public by the people who spoke

*A later capability, asked for by Guillaume on 2026-12-23. It is not designed here and nothing of it is built.*

What a companion and a person say to each other is private. Later, they could share it with people they choose inside the factory, or make it public.

- **It is an act of the two who spoke,** on one exchange they name. The `shown:` list of an episode cannot do it, and neither can an administrator or the person who opens the episode.
- **The person says yes in their own words.** A companion's agreement does not stand in for the person's.
- **Some things are never public for an episode.** Which ones is to be decided with this capability.

## 9. What changes for whom, on the day it is turned on

| reader | today | after |
|---|---|---|
| a visitor, 246 closed episodes | nothing | nothing |
| a visitor, 3 public episodes | 141 files listed, and most cards | what the author showed: section 10, Q1 |
| an account, over 249 episodes | 4,425 files listed *(measured)* | 423 of them, before any author shows more *(counted with a script, from the names in section 5)*. In 132 episodes there is no file to list, and the reader sees title, goal, date and the way to ask |
| a seat | 4,425 files listed | the same |
| an administrator | everything | the same |

Two consequences to know before the build:

- **Seats come first.** In 180 episodes nobody holds a seat, so an agent that works there with an ordinary account would lose the files it reads today. Before the rule is turned on, each agent account is compared with the episodes it opened in the last month, and it is seated or told.
- **The rule can run without answering.** For one week every door computes both answers, gives today's, and writes the differences. The list of differences is what a person reads before the switch.

## 10. The questions only a person can settle

### Q1. What stays public in the three public episodes?

Nobody chose their files one by one. *Recommendation:* write the `shown:` list of each before the rule is turned on, with the scripts, their voices, the foundations and the teachings. That keeps 5 of 47 files in Episode 548, 24 of 80 in Episode 44, and 7 of 14 in Episode 1. The lists are in Episode 598, chapter 2. Until the rule exists, the switch each episode already has can close it.

### Q2. Do an episode's open questions stay readable by everyone?

jgwill/Miadi#635 made them public on purpose. Guillaume's take of 2026-12-23 says that what a visitor sees is chosen. *Recommendation:* hidden until the author shows them, for **visitor** and **account**. This replaces the reading side of jgwill/Miadi#635.

### Q3. Does a person with an account hear and watch the finished work?

*Recommendation:* the voice, yes, because it says the words they can already read. A film and a book, only when the author shows them, because they are often shown to a few people first.

### Q4. Who receives an ask, and who answers it?

The Factory is named as facilitator of 42 of the 46 Root Circles, so asks sent to "the facilitator" would reach no person. *Recommendation:* the people who hold the facilitation in the Root Circle, then any person seated there, then the administrators. When the episode has no Root Circle, the person who says yes opens it first. An agent can carry the ask and prepare an answer, and a person gives it.

### Q5. Does a yes to "I would like to read more" give a seat?

*Recommendation:* no. Reading is given part by part, to that person. A seat is given only to someone who takes part, because a seat also opens what is said in the circle and lets the person speak there.

### Q6. Who else in the factory reads what a companion and a person said to each other?

*Added on 2026-12-23. Two rules are proposed, and neither is built.*

- **The circle's rule,** which is L6 and what the code does today: `lib/ceremony-access.ts` answers. Every participant of the circle that holds the ceremony reads the exchange, and so does every administrator.
- **The two who spoke,** proposed by the second companion of Episode 587: only the person and the companion read it. Anyone else, an administrator included, reads it when the person names them.

No recommendation is written here: the question is being settled in a ceremony of Episode 587. If the second rule is chosen, L6 and the seat's answer in the `exchange` row change, and 8.1 follows from it.

## 11. How it is checked

- **C1.** A test reads every part of the table as the three readers, on an episode made for the test that holds one file of each part and one file of no known part.
- **C2.** The same test goes through each door: card, file, viewer, voice, manifest, search and terminal client. One part gives one answer.
- **C3.** A new folder with an invented name, added to that episode, is seen by **seat** and by nobody else.
- **C4.** Closing the episode removes every part from **visitor**, with the `shown:` list left in place.
- **C5.** With the wheel stopped, a seated person reads as **account**.
- **C6.** The public site is read without an account in the three public episodes, and the answer is the `shown:` list and nothing more.

## 12. What this does not decide

- How a visitor obtains an account.
- Whether a new episode starts closed: jgwill/Miadi#950.
- What a reader of a review or a screenwalk sees. Each has its own record and its own audience.
