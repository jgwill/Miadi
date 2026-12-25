# Several universes in the factory

A person makes a universe of their own in the factory, names its first series, opens its episode 1, and goes from one universe to another. The people they invite read it and make in it. Nobody else sees it.

> RISE specification. **Proposed, nothing is built.** Asked by Guillaume on 2026-12-24 (Episode 587, miadi-chronicle://587). Issue: jgwill/Miadi#1264.
> Words and their sources: the foundation [`universe-series-season-episode.md`](../../foundations/universe-and-perspective-vocabulary/universe-series-season-episode.md).
> The other half, how an agent's session knows its universe: `rise://jgwill/miadi-orchestration-kit/rispecs/several-universes/SPEC.md`.
> Drawings: [`several-universes.sysdf.json`](./several-universes.sysdf.json) lists the four of them. The diagrams below are rendered from those files.
> Relatives: [`several-universes.kin.md`](./several-universes.kin.md). State: [`STATUS.md`](./STATUS.md).

If you read one part, read [What a person does](#what-a-person-does) and [Questions](#questions).

## The words

| word | here |
|---|---|
| **universe** | what a creator makes: a world with an owner, that holds series |
| **series** | a titled run of episodes in one universe, numbered from 1 |
| **season** | an optional group of episodes of one series |
| **episode**, **chapter** | as today: one work with its own goal, and a part of that goal (`../episode-addressing/`) |

"Multiverse" is the working name of the whole offer. Pages, commands and code say "universes" (UR5 of the foundation).

## Current reality

Measured on 2026-12-24.

- The factory holds one series, the Miadi Chronicle. 247 episode files say `series: miadi-chronicle`, and none says anything else.
- The word is written into the code that makes an episode (`packages/passages/js/lib/mkepisode.js`, `packages/inquiry-weave/src/episode.ts`, `packages/musical-composition-to-episode/src/weave.ts`) and into the wheel's parent node (`packages/episodic-memory-schema/src/chronicle-manifest.ts`).
- One variable, `MIADI_CHRONICLE_ROOT`, says where episodes are. 81 files of `app/`, `lib/` and `packages/` read it or the function that wraps it. Several fall back on the path of one host when it is missing.
- One variable, `MIADI_CHRONICLE_MW_URL`, says where the memory is.
- An episode marked `community` is read by every person signed in to the factory (`lib/chronicle-audience.ts`).
- The series is a folder one level below the root of its git repository. The repository holds other work of the same maker beside it.

That last line is the start of the design. The two levels exist on disk: the repository is the universe, and the series is a folder in it. They have no names yet.

## What will exist

1. Jerry, for example, has a universe with its own title, its own episode 1, its own files and its own memory.
2. Guillaume's universe is the first one. It holds the Miadi Chronicle. Every address, folder and memory it has today keeps working, and no episode moves.
3. A person sees the universes they have a place in, and goes from one to another. Each page says which one it is.
4. An act is always done in one universe that was named, never in one that was guessed.
5. The owner can take their universe to another machine, whole.

## What a universe is made of

```mermaid
erDiagram
    Person ||--o{ Universe : "answers for"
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
        string id PK "Lower case letters, digits and hyphens, starting with a letter. Never changes: addresses use it."
        string title "The owner's words. Can change."
        string owner FK
        string home FK "The one installation that writes in it. Any other holds a copy to read."
        string readers "members | signed-in. Who an episode marked community is for."
        string state "stateOf UniverseLifecycle"
        datetime opened_at
    }
    Place {
        string person_id PK, FK
        string universe_id PK, FK
        string capacity "owner | maker | reader"
        string words "The relation, in the words of the one who stated it."
        string stated_by FK
    }
    Series {
        string id PK
        string universe_id FK
        string title
        integer position "1 for the first series, whose name an address may leave out."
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
universe: jerry-example        # the id: never changes, addresses use it
title: "The title its owner gives it"
owner: <the owner's person id on the factory's wheel>
home: <the installation that writes in it>
readers: members               # members | signed-in
series:
  - id: first-series           # also the folder that holds its episodes
    title: "The title of the first series"
```

No path, host address or token is in it. Where the folder, the remote and the memory are on a given host is that host's configuration.

## What a person does

**Create a universe.** On `/universes`, a signed-in person who may create one writes three things: a title, the title of a first series, and who may read. The page shows the address the universe will have.

```mermaid
sequenceDiagram
  actor p1 as Owner
  participant p2 as Page
  actor p3 as Steward
  participant p4 as Universe
  participant p5 as FactoryWheel
  p1->>p2: 1 writes a title, a first series and who may read
  p2-->>p1: 2 shows its address, and what the host's administrators can read
  p2->>p3: 3 asks for the host part, with the command written out
  p3->>p4: 4 runs the command: folder, repository, memory store · HostPartDone
  p2->>p5: 5 records the owner's place
  p1->>p4: 6 opens it · OwnerOpened
  p1->>p2: 7 creates episode 1 of the first series
  p2->>p4: 8 writes the episode in this universe's folder and memory, nowhere else
  p2-->>p1: 9 miadi-universe://their-id/1
  opt the owner invites someone
    p1->>p2: f1.1 gives a person a place, as maker or reader
    p2->>p5: f1.2 records it with the owner's words
  end
```

The host part, step 4, is one command run by a person who administers the host. The web application does not hold the rights to make folders for another account, and this design does not give it any.

**Invite.** The owner gives a person a place: *maker* writes episodes, *reader* reads them. An agent has a place of its own. It does not receive its person's.

**Go from one to another.** The name of the universe is at the top of every page that belongs to one, and opens the list of those the person has a place in. The address decides which universe a page is in, so two tabs can be in two universes. What the factory remembers is only the last one chosen, to fill in a form that starts something new, and the form shows it.

**Let it rest, or move it.** The owner can close a universe to writing. No page deletes one.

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

## The rules

### Ownership and readers

- **V1.** A universe has one owner, a person who answers for it. The people who make it with them are named beside them, in their places.
- **V2.** Places are kept on the factory's wheel, where people are, as relations stated in someone's words. `universe.yaml` names the owner and grants nothing.
- **V3.** Without a place, a person sees nothing of a universe whose readers are `members`: not its title, not its existence. An address into it gets the same answer as an address that names nothing.
- **V4.** `community` on an episode means the readers of its universe. For the first universe that is everyone signed in, as today. A new universe begins with `members`. An episode marked `public` is open to everyone, in any universe.
- **V5.** The role `admin` of the factory opens no universe by itself. It is the rule already written for sessions in `../community/10-trust-between-accounts.spec.md` (D2).
- **V6.** On a shared machine, whoever administers the host can read the files on it, whatever the pages show. The page that creates a universe says this before the owner writes anything in it. A machine of their own is the way to change it (V15).

### What stays separate

| | the first universe | every other universe |
|---|---|---|
| files | its repository, as today | one git repository, with its own remote |
| memory | its wheel store, as today | one wheel store |
| numbers | go on from today's | each series begins at 1 |
| readers | everyone signed in | the people with a place |
| people and sign-in | shared: a person has one identity in the factory | shared |

- **V7.** One store per universe, and not one store with a universe written on each record. With one shared store, a single query that forgets the filter shows one person's memory to another. With separate stores there is nothing to forget.
- **V8.** An episode lives in one universe. Another universe cites it by address. A reader with no place where it lives sees the address and no title.

### Addresses

- **V9.** `miadi-universe://<universe>` names a universe, and `miadi-universe://<universe>/<n>` an episode of its first series. What follows is as in `../miadi-chronicle-dsl/SPEC.md` §15: `miadi-universe://<universe>/1/chapter-02`.
- **V10.** A second series is always named: `miadi-universe://<universe>/<series>/1`. The first series may be left out, and which one is first never changes. So no address changes when a second series is opened.
- **V11.** `miadi-chronicle://587` keeps its meaning for good: an episode of the Miadi Chronicle. It stays the address people write for it.
- **V12.** The universe is the authority of the address, the part after `//`. The URI standard describes that part as where "governance of the name space defined by the remainder of the URI is delegated" (RFC 3986, §3.2). It is why this is a new scheme and not a longer `miadi-chronicle://`, where a first segment already means an episode one passes through.
- **V17.** A universe has an id, which never changes, and a title, which its owner changes when they want. No address, folder, git remote or wheel record holds the title. Pages read it from `universe.yaml` each time. A series has the same two.
- **V13.** On the web: `/universes`, `/universes/<universe>`, `/universes/<universe>/<n>`. `/chronicle/…` stays as it is.

### One way to know which universe

- **V14.** Every page, tool and command asks one resolver. It takes the first of these that is present:
  1. the address or the `--universe` it was given
  2. the folder one is in, when a `universe.yaml` is above it
  3. `MIADI_UNIVERSE`
  4. `MIADI_CHRONICLE_ROOT`, which names the series folder it points to
  5. the only universe, when the host has one

  With several and none named, it refuses and lists those the person may write in. The sessions of today have `MIADI_CHRONICLE_ROOT` set, so they keep working in the first universe with no change.

```mermaid
sequenceDiagram
  actor p1 as Reader
  participant p2 as Resolver
  participant p3 as FactoryWheel
  participant p4 as UniverseStore
  p1->>p2: 1 miadi-universe://their-id/1
  alt a command names no universe and the host holds several
    p2-->>p1: f2.1 refuses, and lists the universes this person may write in
  else as written
    p2->>p3: 2 does this person have a place there?
    p3-->>p2: 3 the place, or none
    alt the reader has no place there
      p2-->>p1: f1.1 the same answer as an address that names nothing
    else as written
      p2->>p4: 4 opens the episode in that universe only
      p4-->>p1: 5 the episode
    end
  end
```

### On another machine

- **V15.** A universe has one home, the installation that writes in it. Any other copy is read. Its repository and its memory store are the whole of it, so taking both takes the universe.
- **V16.** The home changes only through a move the owner asks for. Nothing is written during it, and it ends when the new home has counted the same episodes and the same records of memory. Two homes writing at once would give one number to two episodes, which the chronicle has already lived through (`../episode-addressing/`, eight numbers held by two folders).

## How the Chronicle becomes the first one

1. A `universe.yaml` is added at the root of the repository that holds it. It names the owner, the readers (`signed-in`) and one series, `miadi-chronicle`, at the folder where it already is.
2. The host's configuration names that universe's folder and memory with the values it has today.
3. Nothing else is written. No folder is renamed, no `episode.yaml` is edited, no node of the wheel changes its id, and `chronicle:<folder>` stays the form of the first universe's nodes. A new universe uses `universe:<universe>:<folder>`.

It is proven when the list of episodes, their addresses and their readers are the same before and after, compared by a script over every episode.

### Its name: the recommendation

Guillaume asked for one on 2026-12-24, expecting that a rename would be hard. It would be. **Rename nothing.**

- The series stays the Miadi Chronicle, and `miadi-chronicle://` stays its address.
- The universe that holds it gets the id `miadi` and the title "Miadi". That adds one name and replaces none. The repository holds more than the Chronicle, the composition studio among them, and the shorter name covers all of it.
- If another title comes later, one line of `universe.yaml` changes (V17). The id is the one thing to be sure of, because addresses keep it.

What a real rename of `miadi-chronicle` would touch, measured on 2026-12-24:

| where | files that hold the name | among them, with an address `miadi-chronicle:` |
|---|---|---|
| the episodes themselves | 2,342 | 1,093, holding 2,650 addresses of an episode by its number |
| jgwill/Miadi | 770 | 544 |
| jgwill/miadi-orchestration-kit | 279 | 183 |
| jgwill/medicine-wheel | 71 | not counted |

On the wheel, 229 of the 1,143 records it returned hold the name, and 165 have an id that begins with `chronicle:`. The folder's path is also in six service files and in the settings of one host.

Three things no script could finish: addresses already sent in letters, messages and published pages, git history, and the records an agent or a person signed at their date, which are not rewritten here. The old name would have to go on working for good, so a rename would end with two names for one series.

## In which order it could be built

Each step leaves the factory working, and the first two change nothing a person sees.

| step | what exists after it | where |
|---|---|---|
| A1 | the record, its schema and the resolver, with one universe | `@miadi/episodic-memory-schema`, `@miadi/inquiry-weave` |
| A2 | the 81 files ask the resolver, and the tools that make an episode write the series they are given | `app/`, `lib/`, `packages/` |
| A3 | the address `miadi-universe://` is read and drawn | `@miadi/inquiry-weave/references`, `@miadi/reference-ui` |
| A4 | the host command makes a folder, a repository and a memory store, and reads each one back | `packages/miadi`, and jgwill/medicine-wheel for the store |
| A5 | places, and what a person without one is told | the wheel's relations, `lib/chronicle-audience.ts` |
| A6 | `/universes`, creation and going from one to another | `app/` |
| A7 | sessions, skills and companions know their universe | jgwill/miadi-orchestration-kit |
| A8 | the move to another machine | with jgwill/Miadi#1098 |

A5 comes before A6. No second universe opens before the rule that keeps it closed is in place.

Two things the code will ask for:

- `app/chronicle/lib/getManifest.ts` keeps one catalogue in memory, for one root. Two universes read in turn would rebuild it each time, and its own comment says the walk takes over two seconds. It keeps one per universe.
- Tests need a second universe from A1 on. A test with a single one cannot show that two are kept apart.

## It is done when

- **T1.** A person with a new account creates a universe, and its episode 1 opens at its own address.
- **T2.** That episode is absent from every list, search, feed, address answer and connector tool of a person with no place there, an `admin` included.
- **T3.** `miadi-chronicle://587` and every other address of today open what they opened before.
- **T4.** A command run with several universes and none named writes nothing.
- **T5.** The repository and the memory store, restored on another machine, open the same episodes.

## Questions

For Guillaume, then for Jerry and Sugi. Each has what this specification does until it is answered.

| code | question | meanwhile |
|---|---|---|
| Q1 | Is the id `miadi` right for the first universe? It cannot change later. Its title can. | id `miadi`, title "Miadi" ([why](#its-name-the-recommendation)) |
| Q2 | Does a second series begin again at episode 1? | yes (V10) |
| Q3 | Who may create a universe: every person signed in, or those who were given it? | those who were given it |
| Q4 | Does the public name stay "Multiverse"? In comics that word means versions of the same characters. | a working name |
| Q5 | Jerry: what would your universe and its first series be called, and who has a place in it from the first day? | nothing is assumed |
| Q6 | Jerry: is its home gaia at first, or your own machine from the start? | gaia first, then a move (V16), as jgwill/Miadi#1264 describes |
| Q7 | Sugi: an agent that controls no computer reaches a universe through the factory's connector only. What do you need to see there to know which universe you are in? | the kit's specification proposes one line at the start of a conversation |
