# Several universes in the factory

A person makes a universe of their own in the factory, names its first series, opens its episode 1, and goes from one universe to another. The people they invite read it and make in it, and keep what they make. Nobody else sees it.

The factory is where the universes meet. It owns none of them, and being in it opens nobody's universe ([Where they meet](#where-they-meet)).

> RISE specification. **Proposed.** A first branch tries steps A1 to A3 with an invented second universe (jgwill/Miadi#1450, a draft). Nothing is released. Asked by Guillaume on 2026-12-24 (Episode 587, miadi-chronicle://587). Issue: jgwill/Miadi#1264.
> Second version, the same evening. The first was written before the research, and sixteen changes came from it (CH1 to CH16). The last one answers how universes relate to one another.
> Research: the foundation [`several-universes`](../../foundations/several-universes/README.md). The codes SF, SW, SI, PR, KW, RA and RU after a rule name the findings it rests on. A rule marked *choice* rests on none.
> Words: [`universe-series-season-episode.md`](../../foundations/universe-and-perspective-vocabulary/universe-series-season-episode.md).
> The other half, how an agent's session knows its universe: `rise://jgwill/miadi-orchestration-kit/rispecs/several-universes/SPEC.md`.
> Drawings: [`several-universes.sysdf.json`](./several-universes.sysdf.json) lists the six of them. The diagrams below are rendered from those files.
> Relatives: [`several-universes.kin.md`](./several-universes.kin.md). State: [`STATUS.md`](./STATUS.md).

If you read one part, read [What a person does](#what-a-person-does), [How one universe relates to another](#how-one-universe-relates-to-another) and [Questions](#questions).

## The words

| word | here |
|---|---|
| **universe** | what a creator makes: a world with an owner, that holds series |
| **series** | a titled run of episodes in one universe, numbered from 1 |
| **season** | an optional group of episodes of one series |
| **episode**, **chapter** | as today: one work with its own goal, and a part of that goal (`../episode-addressing/`) |
| **owner** | a person the universe belongs to. One of the owners answers for it |
| **maker** | a person or an agent who makes work in it. The work belongs to those who made it |
| **place** | what a person or an agent has in a universe: owner, maker or reader, under terms they accepted |

"Multiverse" is the working name of the whole offer. Pages, commands and code say "universes" (UR5 of the vocabulary page). These levels come from film, television and publishing in English. They are not presented as everyone's.

## Current reality

Measured on 2026-12-24.

- The factory holds one series, the Miadi Chronicle. 247 episode files say `series: miadi-chronicle`, and none says anything else.
- The word is written into the code that makes an episode (`packages/passages/js/lib/mkepisode.js`, `packages/inquiry-weave/src/episode.ts`, `packages/musical-composition-to-episode/src/weave.ts`) and into the wheel's parent node (`packages/episodic-memory-schema/src/chronicle-manifest.ts`).
- One variable, `MIADI_CHRONICLE_ROOT`, says where episodes are. 81 files of `app/`, `lib/` and `packages/` read it or the function that wraps it. Several fall back on the path of one host when it is missing.
- One variable, `MIADI_CHRONICLE_MW_URL`, says where the memory is.
- An episode marked `community` is read by every person signed in to the factory (`lib/chronicle-audience.ts`).
- Nothing outside an agent would stop its session from opening the files of a second universe placed beside the first (RA3).
- The series is a folder one level below the root of its git repository. The repository holds other work of the same maker beside it.

That last line is the start of the design. The two levels exist on disk: the repository is the universe, and the series is a folder in it. They have no names yet.

## What will exist

1. Jerry, for example, has a universe with its own title, its own episode 1, its own files and its own memory.
2. Guillaume's universe is the first one. It holds the Miadi Chronicle. Every address, folder and memory it has today keeps working, and no episode moves.
3. A person sees the universes they have a place in, and goes from one to another. Each page says which one it is.
4. An act is always done in one universe, and one series, that were named. Neither is ever guessed.
5. Whoever makes something in another person's universe knows beforehand what they keep, and keeps it when they leave.
6. The owner can take their universe to another machine, with the names and the places of the people who made it.
7. An episode can say that another universe shaped it, or receive a character from one, and each side keeps what belongs to it.

## What a universe is made of

```mermaid
erDiagram
    Person ||--o{ Universe : "answers for"
    Person ||--o{ Credit : "made"
    Episode ||--o{ Credit : "was made by"
    Universe ||--o{ Series : "is the world of"
    Person ||--o{ Place : "has"
    Universe ||--o{ Place : "gives"
    Installation ||--o{ Universe : "is home to"
    Universe ||--o{ Series : "holds"
    Series ||--o{ Episode : "numbers"
    Episode ||--o{ Chapter : "is told in"
    Universe ||--|| Repository : "keeps its files in"
    Universe ||--|| MemoryStore : "keeps its memory in"
    Episode }o--o{ Episode : "cites by address, across universes too"
    Person {
        string id PK
        string name
    }
    Installation {
        string id PK
    }
    Universe {
        string id PK "A UUID, made by the machine. Never changes. Every record uses it."
        string name "The readable word addresses use: lower case letters, digits and hyphens. Can change."
        string former_names "Kept, and never given to another universe."
        string title "The owner's words. Can change."
        string answered_by FK "The owner who answers for it."
        string successor FK "Who follows them, once both have accepted."
        boolean name_known "Whether someone with no place may be shown its name."
        string home FK "The one installation that writes in it. Any other holds a copy to read."
        string readers "members | signed-in. Who an episode marked community is for."
        string state "stateOf UniverseLifecycle"
        datetime opened_at
    }
    Place {
        string person_id PK, FK
        string universe_id PK, FK
        string capacity "owner | maker | reader"
        string words "The relation, in the words of the one who gave it."
        string given_by FK
        string terms "What the person read when they accepted."
        datetime accepted_at
        datetime ended_at
    }
    Credit {
        string episode PK, FK
        string person_id PK, FK
        string name_shown "The name the maker chose, or none."
        string answered_by FK "For an agent: the person who answers for what it made."
    }
    Series {
        string id PK
        string universe_id FK
        string title
        integer position "1 for the first series."
        string state "running | resting | ended"
        string continues FK
        string set_in FK "Another universe whose world it is set in."
    }
    Episode {
        string folder PK "YYYY-MM-DD-episode-NNN-slug, as today."
        string series_id FK
        integer number "Begins at 1 in each series."
        string title
        string goal
        string audience "community | public, as today."
        integer season "Optional."
    }
    Chapter {
        string stem PK
        string episode FK
    }
    Repository {
        string universe_id PK, FK
    }
    MemoryStore {
        string universe_id PK, FK
    }
```

A universe is described by one file, `universe.yaml`, at the root of its repository:

```yaml
id: 5f0c1b9e-6d3a-4c58-9a41-0e7b2f6d8c13   # made by the machine, never changes. Records use it
name: their-name                # the word addresses use. It can change
former_names: []                # kept, and never given to another universe
title: "The title its owner gives it"
owners: [<person id>]
answered_by: <person id>        # the owner who answers for it
successor: <person id>          # who follows them, once both have accepted
home: <the installation that writes in it>
readers: members                # members | signed-in
name_known: false               # may someone with no place be shown its name?
series:
  - id: first-series            # also the folder that holds its episodes
    title: "The title of the first series"
    state: running              # running | resting | ended
```

No path, host address or token is in it. Where the folder, the remote and the memory are on a given host is that host's configuration.

## What a person does

**Create a universe.** On `/universes`, a signed-in person who may create one writes a title, a name for its address, the title of a first series, and who may read. They name the person who would follow them, or leave it for later.

```mermaid
sequenceDiagram
  actor p1 as Owner
  participant p2 as Page
  actor p3 as Steward
  participant p4 as Universe
  participant p5 as FactoryWheel
  actor p6 as Invited
  p1->>p2: 1 writes a title, a name, a first series and who may read
  p2-->>p1: 2 shows its address, and what the host's administrators can read
  p2->>p3: 3 asks for the host part, with the command written out
  p3->>p4: 4 runs the command: folder, repository, memory store · HostPartDone
  p2->>p5: 5 records the owner's place
  p1->>p4: 6 opens it · OwnerOpened
  p1->>p2: 7 creates episode 1 of the first series
  p2->>p4: 8 writes the episode in this universe's folder and memory, nowhere else
  p2-->>p1: 9 miadi-universe://their-name/1
  opt the owner invites someone
    p1->>p2: f1.1 offers a place, as maker or reader
    p2->>p6: f1.2 the terms: what they keep, who can read, what happens when they leave
    p6-->>p2: f1.3 accepts
    p2->>p5: f1.4 records the place, its words and its date
  end
```

The host part, step 4, is one command run by a person who administers the host. The web application does not hold the rights to make folders for another account, and this design does not give it any.

**Invite.** The owner offers a person a place: *maker* or *reader*. The person reads the terms on one page: what they keep, who can read, whether they see what was made before them, who administers the machine, and what happens when they leave. They accept, or they do not answer, and the owner is not told of a refusal. An agent has a place of its own. It does not receive its person's.

**Go from one to another.** The name of the universe is at the top of every page that belongs to one, in words, and opens the list of those the person has a place in. The address decides which universe a page is in, so two tabs can be in two universes. A person with several universes picks one each time they start something new. Nothing is filled in for them.

**Leave.** A maker who leaves chooses, for each work: take it, leave it with their name, or leave it without. Their place ends that day, and their other places do not change.

**Let it rest.** The owner can close a universe, or one series, to writing. No page deletes a universe.

```mermaid
stateDiagram-v2
    [*] --> Drafted
    Drafted --> Prepared : HostPartDone
    Prepared --> Open : OwnerOpened
    Open --> Moving : MoveStarted
    Open --> Resting : OwnerRested
    Moving --> Open : MoveProven
    Moving --> Open : MoveAbandoned
    Resting --> Open : OwnerReopened
```

**Move it.** The owner takes it to another machine. Until the last step, stopping loses nothing.

```mermaid
sequenceDiagram
  actor p1 as Owner
  actor p2 as Makers
  participant p3 as OldHome
  participant p4 as NewHome
  p1->>p3: 1 asks to move
  p3-->>p1: 2 shows what goes and what stays behind
  p3->>p2: 3 tells them, with a way to take their work first
  p1->>p3: 4 types the universe's name to begin
  p3->>p4: 5 files, history, memory, places, terms, credits, former names
  p4-->>p1: 6 counts the same on both sides
  opt the counts differ, or the owner stops
    p1->>p3: f1.1 goes on where it was
  end
  p1->>p4: 7 makes it the home
  p4->>p3: 8 from now on it refuses writing, and says where the universe went
```

## The rules

Codes V1 to V17 keep the subject they had in the first version. V18 to V34 are new.

### People

- **V1. Owner, answering, making.** A universe belongs to one owner, or to several who agreed to it. One of them answers for it and is named. Each work belongs to those who made it, whoever owns the universe. (SW1, SW4, SW10, SW11)
- **V2. A place is a dated relation.** It says who gave it, in their words, what the person read, when they accepted and when it ended. It is kept on the factory's wheel, where people are. It is read at the moment of each act, never from a remembered copy. A place in one universe says nothing about another. (PR1 to PR4)
- **V18. Terms come before the place.** They are one page in plain words, and they say what the maker keeps, who may use the work and under which licence, who may make it public, and who keeps the title if people part. Without accepted terms there is no place. The factory offers a first text. The owner and the makers change it. (SW1, SW3, SW4, SW9)
- **V19. Leaving has three choices**, for each work: take it, leave it with one's name, leave it without. The address goes on answering, and says when a work was taken. A work made by several people is taken only if they agree. (SW6, SW8, SW11, PR14, PR15)
- **V20. Someone follows the owner.** The successor is named beforehand, and both accept. They act when the owner has died or has not answered within the delay the owner chose. With no successor named, the universe stays readable to those who had a place, and rests. (SW7)
- **V21. Credit.** Each episode names who made it, under the name they chose, or none. When an agent took part, it says which one, and which person answers for it. (SW10, SW16, PR16)
- **V22. Another authority than the owner.** Material can name a community or a person who holds a say over it. The stricter rule applies, and they can learn that it is held. A community's own Label is shown as it is, and the factory writes none. (PR19 to PR22)

### Who sees what

- **V3. The same words for "absent" and "not open to you".** *"Nothing here is open to you. Either this address does not exist, or you have no place in it. If someone invited you, ask them."* The same silence holds in search, counts, citations, feeds, connector answers, and when a name is taken: a name that cannot be used is refused with no reason. A person who has a place and asks for more than it allows is told the real reason. (PR6 to PR8)
- **V4. Readers.** `community` on an episode means the readers of its universe, and pages say "the readers of this universe". For the first universe that is everyone signed in, as today. A new universe begins with `members`. A `public` episode shows the name of its universe to everyone, and the page says so before it is marked. (PR9, PR19)
- **V5. The factory's `admin` role opens no universe by itself**, the rule already written for sessions in `../community/10-trust-between-accounts.spec.md` (D2). There is one emergency way in, for a person who administers the host. It is recorded, and the owner is told each time. (PR13)
- **V6. The machine.** Whoever administers the host can read the files on it, whatever the pages show. Every person who is offered a place reads this, with the administrator's name, and not the owner only. A machine of their own is the way to change it (V15). (PR11, PR12)
- **V23. Reading is closed by the system.** The rights on a universe's folder and memory are set for the accounts that have a place in it. An agent's own rules come second, because a script can pass beside them. Each person with a universe has their own account on the machine. (RA1 to RA3, KW15, PR16)

### Where they meet

- **V34. The factory is a meeting place, and not an owner.** People come into it once, and from there each universe answers for itself. It is Guillaume's idea of 2026-12-25. What the factory may hold for several universes is what they need to find one another. What a universe is made of stays in that universe. (V2, V5, V7, *choice*)

| meets in the factory | stays in each universe |
|---|---|
| people, with one identity and one sign-in | who has a place in it, given by its owner and read at each act (V2, V18) |
| the list of the universes open to the person who looks, and to nobody else (V3) | its title, its series, its episodes, and who reads them (V4) |
| addresses: the factory reads which universe an address names, and goes to its door (V9, V14) | the answer at that door |
| what passes between two owners: a request to visit, word of an influence, an agreement (V28 to V31) | each side's own record of it, and the work itself, which has one home (V8) |
| the tools, the pages, and the foundations and specifications everyone may read | what is made with them, and its credits (V21) |
| the machine and those who look after it (V6) | the files, the memory, the search and the backups, one of each (V7, V24) |

The first universe is one of those who meet there. It has the factory's oldest work, and no right over the others. Today the factory's people and that universe's memory are in the same store. Step A5 separates what can be read of each: a place in another universe gives nothing in the first one's memory, and reading that memory shows nobody's places.

### What stays separate

| | the first universe | every other universe |
|---|---|---|
| files | its repository, as today | one git repository, with its own remote |
| memory | its wheel store, as today | one wheel store |
| caches, uploads, jobs, logs | carry the universe's id | carry the universe's id |
| search | one index | one index |
| backup | restored alone | restored alone |
| numbers | go on from today's | each series begins at 1 |
| readers | everyone signed in | the people with a place |
| people and sign-in | shared: a person has one identity in the factory | shared |

- **V7. One store for each universe**, and not one store with a universe written on each record. The store is not enough: what surrounds it carries the universe's id too, and any read or write with no universe named is an error. (SI1 to SI4, KW14)
- **V24. Back up, restore, take away.** One universe is backed up and restored alone, and this is rehearsed. The owner can take a complete copy at any time, in open formats. It is also what saves them if the host is lost. (SI5, SI16)
- **V8. One home, several links.** An episode lives in one universe. Another cites it by address. A series can say that it is *set in the world of* another universe, when the owner of that one agrees. Until the owner lets the name be known (`name_known`), someone with no place sees "an episode in a universe not open to you", and the person who cites it is warned. The four links are in V28. (SF11, SF1, SF2, SW3, PR8, PR9)

### Names and addresses

- **V17. Three things and not one.** The **id** is made by the machine, cannot be chosen twice, and never changes. Every record uses it. The **name** is the readable word in addresses. It can change, and the old one goes on opening the same universe and is never given to another. The **title** is the owner's words, and can change at any time. (SI6 to SI10, RA4)
- **V9.** `miadi-universe://<name>` names a universe, and `miadi-universe://<name>/<n>` an episode of its first series. What follows is as in `../miadi-chronicle-dsl/SPEC.md` §15. The id can stand in place of the name, and always works, on any machine. A tool that stores an address stores the id beside it. (SI7, SI10)
- **V10. The series is written.** `miadi-universe://<name>/<series>/1`. The short form goes on opening the first series. From the day a universe has two, every address the factory shows or stores says the series. With several and none named, no episode is made. (SF6, SF9)
- **V11.** `miadi-chronicle://587` keeps its meaning for good: an episode of the Miadi Chronicle. It stays the address people write for it. (SI8, SF4)
- **V12.** The universe is the authority of the address, the part after `//`. The URI standard describes that part as where "governance of the name space defined by the remainder of the URI is delegated" (RFC 3986, §3.2). It is why this is a new scheme and not a longer `miadi-chronicle://`, where a first segment already means an episode one passes through.
- **V13.** On the web: `/universes`, `/universes/<name>`, `/universes/<name>/<n>`. `/chronicle/…` stays as it is. *Choice.*
- **V25. An episode's number never changes**, because its address holds it. The count does not begin again with a season, because an address holds no season. (SF5, SF6)
- **V26. A series can rest, end and resume.** A new series can say which one it continues. A series that leaves to become a universe keeps its old addresses answering. (SF4, SF13)

### One way to know which universe

- **V14.** Every page, tool and command asks one resolver. It takes the first of these that is present:
  1. the address, or the `--universe` it was given
  2. `MIADI_UNIVERSE`, set for the session by its launcher
  3. the folder one is in, when a `universe.yaml` is above it
  4. the only universe, when the host has one

  When the second and the third disagree, it refuses to write and names both. With several and none named, it refuses and lists those the person may write in. (KW9, KW10, KW12, SI2)

  `MIADI_CHRONICLE_ROOT` names no universe. While the host has one, everything of today works through line 4. Before a second one opens, each timer, script and service of today is given its universe by name, and the list of them is written and checked. (KW10, SI3)

- **V27. A few acts ask for the name.** Making an episode public, giving a place, widening the readers and moving the home ask the person to type or pick the universe's name. No other act does, because people stop reading a question asked every time. (KW4, KW5, KW19)

```mermaid
sequenceDiagram
  actor p1 as Reader
  participant p2 as Resolver
  participant p3 as FactoryWheel
  participant p4 as UniverseStore
  p1->>p2: 1 miadi-universe://their-name/1
  alt a command names no universe and the host holds several
    p2-->>p1: f2.1 refuses, and lists the universes this person may write in
  else the session and the folder name two universes, or several series exist and none is named
    p2-->>p1: f3.1 refuses to write, and names both
  else as written
    p2->>p3: 2 does this person have a place there?
    p3-->>p2: 3 the place, or none
    alt the reader has no place there
      p2-->>p1: f1.1 the same words as for an address that does not exist
    else as written
      p2->>p4: 4 opens the episode in that universe only
      p4-->>p1: 5 the episode
    end
  end
```

**When it went wrong anyway.** An episode or a take made in the wrong universe is moved to the right one by one command, which leaves nothing behind that a reader of the first could open. Each case is counted, because it is the measure of whether this section works. (KW2)

### On another machine

- **V15. What a universe is, whole:** its repository with its history, its memory store, its places with their terms, the names of the people it credits, its former names, its half of each relation with another universe, and the agreements it gave. The export holds all of them, and says what it leaves behind: the transcripts of agents' sessions stay with the accounts that ran them. (SI10, SI12, SW10, PR21)
- **V16. One home at a time.** Only the home writes and gives out numbers. A move goes in this order: the makers are told, with a way to take their work first. The copy is made. Both sides count the same. The owner makes the switch. The old home refuses writing from then on, and says where the universe went. If the new machine already has a universe of that name, the id goes on working and the owner chooses another name there. (SI11, SI14, SI15, SW8)

## How one universe relates to another

Guillaume asked on 2026-12-24 (take 261224215058) that universes can relate to one another. A character can come into a story from another one, and an episode can be shaped by an episode of someone else that its maker went to see.

| relation | what it says | who states it | whose yes it needs |
|---|---|---|---|
| **cites** | a reader is sent there | a maker of our episode | nobody's |
| **was influenced by** | it shaped what we made | a maker of our episode, in their words | nobody's. It is true or not |
| **is visited by** | a character, a place or an object of theirs appears in ours | a maker of our episode | the one who made it, and the owner of its universe |
| **is set in the world of** | our series takes place in their world | the owner of our universe | the owner of theirs |

```mermaid
erDiagram
    OurEpisode ||--o{ RelationRecord : "states"
    TheirUniverse ||--o{ RelationRecord : "is named by its id in"
    TheirUniverse ||--o{ Figure : "is home to"
    TheirUniverse ||--o{ Agreement : "keeps"
    Figure ||--o{ Agreement : "visits under"
    Agreement ||--|| RelationRecord : "allows"
    OurEpisode {
        string folder PK
        string universe_id "Ours."
    }
    RelationRecord {
        string id PK
        string kind "cites | influenced_by | visited_by | set_in"
        string our_episode FK
        string their_id "The other universe's id, with the episode or the figure. Never a title."
        string version_seen "Which version of it we saw."
        string words "What the maker says about it."
        string stated_by "A maker of our episode."
        string state "proposed | active | paused | ended, the wheel's own words"
        string agreement_id FK "Where a yes is needed."
    }
    TheirUniverse {
        string id PK
        boolean name_known
    }
    Figure {
        string id PK
        string home FK "One home, which a visit does not change."
        string made_by "It still belongs to them."
    }
    Agreement {
        string id PK
        string relation_id FK
        string given_by "The maker of the figure, and the owner."
        string may_read "What our side may read to do it: the figure's page."
        boolean shown_on_their_side
        datetime until
        datetime withdrawn_at
    }
```

"Ours" is the side that was influenced or visited. "Theirs" is the other one.

- **V28. Four relations, and not one word for all.** Two episodes can have several of them at once. Most influence is never cited, so a citation cannot stand for it. (RU1, RU2, RU12)
- **V29. An influence is stated, and waits for nobody.** The maker who was influenced says it, in their words, about their own work. It can be kept for the makers only. When our episode takes text, music or images from theirs, it is no longer only an influence, and the terms of the other side apply (V18). Its words say what changed in our work. When the other work is not open to our readers, they do not tell what it contains, and the page reminds the maker before saving. (RU2, RU3, PR8)
- **V30. A visit waits for a yes.** The episode is shown to readers once the maker of the character and the owner of its universe agree. The character still belongs to those who made it, and keeps one home. What happens to it during the visit changes nothing at home, unless its owner says so. For material that answers to a community, V22 comes first, and an agreement between two owners is not enough. (RU4, RU5, SW2, SW3)
- **V31. Each side writes in its own store.** Ours holds the relation: its kind, their id, the version we saw, our words and its state. Theirs holds the agreement: what it allows, who gave it and until when, with no title in it. Neither writes in the other. A request to visit, or word of an influence, arrives as a message, and their side records it itself. (RU6 to RU8, RU10)

  On the wheel, the relation is a node beside our episode, joined to it by an edge of our own store. The wheel refuses an edge whose other end is in another store, and an ordinary edge replaces the one before it for the same pair, so an edge cannot carry this. Our half can be written with the wheel as it is. (RU11, RU12)

- **V32. What each reader sees**, worked out when the page is shown and never copied:

  | the reader has a place | an influence | a visit |
  |---|---|---|
  | in both | both names, and the words | the character, and its home |
  | in ours only | our words. The other's name if its owner lets it be known, and otherwise "an episode in a universe not open to you" (V8) | the character in our episode. The name of its home if the agreement allows it |
  | in theirs only | nothing, until their owner accepts to show it and ours lets its name be known | the same. Whoever gave the agreement always sees it |
  | in neither | nothing (V3) | nothing (V3) |

  When our episode is `public`, everyone is shown what the second line says.

  The other side is never told automatically, because a notice reveals that our universe exists. Telling them is an act of ours, and the page says so before it is done. Asking for a visit is such an act. (RU8, PR4, PR8)

- **V33. When one side changes:**

  | what happens | the relation |
  |---|---|
  | one universe moves | it goes on, because it holds an id and not an address. Each side takes its own half. When the other's home cannot be reached, the page shows the last known state with its date |
  | one universe rests | it stands. A request for a new visit waits |
  | the other work is taken away (V19) | it says when, and shows no title |
  | the agreement is withdrawn | no new episode can use the character. An episode already made stays with the readers it had, and is not opened to more. The terms can say otherwise. *Choice* |

  A withdrawal is respected between people of good will. On a machine someone else administers, it is not a lock. (RU7, RU9)

## How the Chronicle becomes the first one

1. A `universe.yaml` is added at the root of the repository that holds it. It gives it an id, names the owner, the readers (`signed-in`) and one series, `miadi-chronicle`, at the folder where it already is.
2. The host's configuration names that universe's folder and memory with the values it has today.
3. Nothing else is written. No folder is renamed, no `episode.yaml` is edited, no node of the wheel changes its id, and `chronicle:<folder>` stays the form of the first universe's nodes. A new universe uses `universe:<id>:<folder>`.

It is proven when the list of episodes, their addresses and their readers are the same before and after, compared by a script over every episode.

### Its name: the recommendation

Guillaume asked for one on 2026-12-24, expecting that a rename would be hard. It would be. **Rename nothing.**

- The series stays the Miadi Chronicle, and `miadi-chronicle://` stays its address.
- The universe that holds it gets the name `miadi` and the title "Miadi". That adds one name and replaces none. The repository holds more than the Chronicle, the composition studio among them, and the shorter name covers all of it.
- If another name or title comes later, one line of `universe.yaml` changes, and the old name goes on working (V17). Nothing about this choice is final.

What a real rename of `miadi-chronicle` would touch, measured on 2026-12-24:

| where | files that hold the name | among them, with an address `miadi-chronicle:` |
|---|---|---|
| the episodes themselves | 2,342 | 1,093, holding 2,650 addresses of an episode by its number |
| jgwill/Miadi | 770 | 544 |
| jgwill/miadi-orchestration-kit | 279 | 183 |
| jgwill/medicine-wheel | 71 | not counted |

On the wheel, 229 of the 1,143 records it returned hold the name, and 165 have an id that begins with `chronicle:`.

Three things no script could finish: addresses already sent in letters, messages and published pages, git history, and the records an agent or a person signed at their date, which are not rewritten here. The old name would have to go on working for good, so a rename would end with two names for one series.

## In which order it could be built

Each step leaves the factory working, and the first two change nothing a person sees.

| step | what exists after it | where |
|---|---|---|
| A1 | the record with its id, its schema and the resolver, with one universe | `@miadi/episodic-memory-schema`, `@miadi/inquiry-weave` |
| A2 | the 81 files ask the resolver, the tools that make an episode write the series they are given, and each timer and script names its universe | `app/`, `lib/`, `packages/`, `scripts/` |
| A3 | the address `miadi-universe://` is read and drawn | `@miadi/inquiry-weave/references`, `@miadi/reference-ui` |
| A4 | the host command makes a folder with its rights, a repository and a memory store, reads each one back, and restores one from a backup | `packages/miadi`, and jgwill/medicine-wheel for the store |
| A5 | places with terms and dates, leaving, the successor, and what a person without a place is told | the wheel's relations, `lib/chronicle-audience.ts` |
| A6 | `/universes`, creation and going from one to another | `app/` |
| A7 | sessions, skills and companions know their universe | jgwill/miadi-orchestration-kit |
| A8 | the export and the move to another machine | with jgwill/Miadi#1098 |
| A9 | influences first, which need only our side. Then visits, with the agreement and the page of a character | `@miadi/inquiry-weave`, `app/`. An edge to a node of another store is a question for jgwill/medicine-wheel |

No second universe opens before A4 and A5 are proven. The first text of the terms is written with Jerry, not for them.

Two things the code will ask for:

- `app/chronicle/lib/getManifest.ts` keeps one catalogue in memory, for one root. Two universes read in turn would rebuild it each time, and its own comment says the walk takes over two seconds. It keeps one per universe, under its id.
- Tests need a second universe from A1 on. A test with a single one cannot show that two are kept apart.

## It is done when

- **T1.** A person with a new account creates a universe, and its episode 1 opens at its own address.
- **T2.** That episode, its title and its universe's name are absent from every list, search, count, citation, feed, address answer and connector tool of a person with no place there, an `admin` included.
- **T3.** `miadi-chronicle://587` and every other address of today open what they opened before.
- **T4.** With several universes and none named, a command writes nothing, and `MIADI_CHRONICLE_ROOT` is set during the test. The same with several series.
- **T5.** The export, restored on another machine, opens the same episodes, with the same places, credits and former names.
- **T6.** From an account with no place, a script tries to open one file of the universe, and the system refuses it.
- **T7.** One universe is restored from a backup while the others go on.
- **T8.** A maker leaves by each of the three choices, and the address answers each time.
- **T9.** A universe is given another name. Every address with the old one opens the same episode.
- **T10.** One episode cites another universe's episode and says it was influenced by it. Both relations are there afterwards, and nothing was written in the other store.
- **T11.** An influence names a work that our readers cannot open. Before it is saved, the maker is reminded. The page then shows their words, and neither the title nor the address of the other work.
- **T12.** A visit is asked, agreed and withdrawn, and one side is moved in between. At each step, four readers (a place in both, in ours, in theirs, in neither) see what V32 says.

## Questions

For Guillaume, then for Jerry and Sugi. Each has what this specification does until it is answered.

| code | question | meanwhile |
|---|---|---|
| Q1 | Is `miadi` a good name for the first universe? It can change later (V17). | name `miadi`, title "Miadi" ([why](#its-name-the-recommendation)) |
| Q2 | Does a second series begin again at episode 1? | yes (V10) |
| Q3 | Who may create a universe: every person signed in, or those who were given it? | those who were given it |
| Q4 | Does the public name stay "Multiverse"? In comics that word means versions of the same characters. | a working name |
| Q5 | Jerry: what would your universe and its first series be called, and who has a place in it from the first day? | nothing is assumed |
| Q6 | Jerry: is its home gaia at first, or your own machine from the start? | gaia first, then a move (V16), as jgwill/Miadi#1264 describes |
| Q7 | Sugi: an agent that controls no computer reaches a universe through the factory's connector only. What do you need to see there to know which universe you are in? | the kit's specification proposes one line at the start of a conversation, and the name in each answer |
| Q8 | Guillaume and Jerry: when someone makes music or a film in your universe, what do they keep, and who keeps the title if you part? | each work belongs to those who made it, and the title stays with the owner (V1, V18) |
| Q9 | Guillaume and Jerry: who would follow you, if you could no longer answer for it? | nobody is assumed. Without a name, the universe rests and stays readable (V20) |

| Q10 | Guillaume and Jerry: when an agreement for a visit is withdrawn, does the episode already made stay with the readers it had? | yes (V33) |
| Q11 | Guillaume and Jerry: may the readers of one universe see that an episode of the other was influenced by it? | only when both owners say so (V32) |

Nothing here is legal advice. In Canada, whether one co-author can license a joint work alone is not settled (SW11), so an agreement about real works calls for a lawyer or a notary.
