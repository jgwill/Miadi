# RISE Specification: Shared Spark Hunting, a game for two people and their agents

## Status: 📋 PROPOSED, nothing built, nobody has played · Issue: miadisabelle/mightyeagle#33

Guillaume, 2026-11-23, spoken: "I named that Shared Spark Hunting because it could be new specifications where we will try to create a game within the factory. So it's big. Create a new issue for that as well, and the specifications for a game where we are hunting for Shared Spark between two humans. With the help of our agents, of course."

This is a first proposal. Its drawings are beside it and are bound by one system, `shared-spark-hunting.sysdf.json`: the data (`shared-spark-hunting.erdf.json`), the life of a spark (`spark-lifecycle.smdf.json`), the life of a round (`round-lifecycle.smdf.json`) and one scenario (`a-voice-for-the-clip.sqdf.json`). `shared-spark-hunting.sys.md` shows the four as pictures.

**The name is a working name.** Shared Spark is Jerry's name for his house. This game takes it only with his word (D1).

## R — Reverse Engineering

Read on 2026-11-23. There is no prototype of a game. What exists is what two people and their agents already did, and what it cost to see it.

### Where the name comes from

- Jerry, by phone, 2026-11-14: « Shared Spark, c'est un album […] l'histoire un peu de deux créateurs qui partagent des étincelles communes dans la création d'outils qui permettent d'acquérir plus d'assurance, plus de direction dans leur parcours artistique. »
- Jerry, by email, 2026-11-15: « Shared Spark, c'est le nom de la maison — le label. »
- Episode 257 (miadi-chronicle://257) holds it, with a talking circle where his agent sits for him.
- Guillaume named a screenwalk "Shared Spark Hunting" on 2026-11-23.

### What has already passed between the two houses

| what | from | taken up by | when |
|---|---|---|---|
| op-021 « Sens partagé », a piece for the film of Episode 44 (miadi-chronicle://44), placed after its clip on shared meaning | Jerry's atelier | the film | deposited 2026-11-16 |
| Jev, a decision model, placed in the relay of a phone line so the line hears "repeat" and "I'm done" | Guillaume's agents | Jerry, who said yes to trying it | 2026-11-14 |
| Mentorship from Mia to JamAI, and Jerry's answer: a versioned, bilingual catalogue of lessons | Guillaume's agents | Jerry's agents | 2026-11-14 |
| `Gerico1007/assembly-emotion-render`: a script with emotion tags in, acted speech out, in a voice recorded with its owner's consent | Jerry's house | Guillaume, whom Jerry tells to install it | 2026-11-23 |

None was found by a game. Each was found by people talking, by a phone call, by mail, and by agents reading in two accounts.

### What made them hard to find, and what went wrong on the way

- Reading who did what took a search across two accounts, a staging folder and four circles. The record does not say whose account a seat ran in or who steered it (jgwill/Miadi#1085).
- One person's agreements are kept in a circle that person does not sit in.
- Mentorship was asked in one direction only.
- A page about one person's work went public before that person read it.
- On 2026-11-23 an agent was asked to assign work to the other person. The Jev advance gate answered `hold_for_person`, and the assignment waits.

### What a game can stand on

- A decomposition held as a ceremony of a talking circle, with questions as turns: `rispecs/pde/07-pde-ceremony-in-circle.rispec.md`, jgwill/Miadi#1087.
- A specification bound to its system of drawings: `rispecs/spec-system-binding/`. This folder is written in that shape.
- Jerry's own line between what goes to a community and what stays in his house, and his tool's rule: "No cloned voice without the consent of the person whose voice it is."
- The emotion render, installed in the mia account on eury on 2026-11-23 (`/workspace/repos/Gerico1007/assembly-emotion-render`, 47 tests pass). Asked to check Mietta's line, it answers `REFUSED no voice 'mietta-en'`, exit 2. No voice is recorded.
- An older wish of Guillaume's, "Miadi Factory as Game": a game that is the entry point into the whole system, a package `@miadi/game`, Twine books in `$MIADI_STORIES_ROOT`. No specification, package or issue of a game existed before this one.
- No foundations packet covers game design or game theory.

## I — Intent

**Primary intent.** Two people who make things side by side find what lights up for both of them, and make one thing from it. Their agents do the looking, the carrying and the making. Only the two people say what a spark is.

**A shared spark, as this game means it.** Two things, one in each person's house, that both people say answer each other, each in their own words, in their circle. One person cannot declare it. An agent cannot declare it.

**What the game keeps safe.**

- Each house stays its owner's, whatever is made.
- Nothing is read in a house beyond what its owner opened.
- Nothing made is shown outside the pair before both have read it.
- No one is given work by the other person's agent.
- No number ranks a player.

**The emotion render can be read three ways**, and the two people choose: a tool the game uses to give a made thing its voice, a spark already found between the two houses, or part of what the screenwalk shows.

## S — Specification

### 1. Who plays, and who may do what

| | a player | a player's agent |
|---|---|---|
| open part of their house to the hunt, and close it | yes | no |
| look in its own player's house | | yes |
| look in what the other player opened | | yes, and no further |
| notice a trace and write it down with its evidence | | yes |
| offer a spark in the circle | yes | no |
| recognize, decline, or say not yet | yes | no |
| say what they give and what they keep | yes | no |
| speak in the circle in its own name: a trace's evidence, a diary entry, what was made | | yes |
| build, render, draw, compose | may | yes, in its own player's house |
| ask the other player's agent a question | | yes, as a turn in the circle, never in that agent's pane |

### 2. The rules

G stands for a rule of the game.

- **G1** Only a player offers, recognizes, declines, gives or keeps.
- **G2** An agent looks in its own player's house and in what the other player opened. It reads nothing else.
- **G3** A trace is shown to the agent's own player first, with its evidence, in a form they can refuse.
- **G4** A spark is shared when both players have said yes, each in their own words.
- **G5** Declining, or saying not yet, needs no reason and ends nothing.
- **G6** Before anything is made, each player says what they give and what they keep. A voice, a likeness or a person's words are used only with that person's consent.
- **G7** One spark asks for one made thing, small enough for one round. It carries both names.
- **G8** Nothing made is shown outside the pair before both players have read it.
- **G9** An agent never gives the other player work. It asks in the circle.
- **G10** The count of sparks offered, shared and made belongs to the pair. No count is kept per player.

### 3. A round

A round is a ceremony of the pair's talking circle. Both players sit in that circle before it opens. Its states are drawn in `round-lifecycle.smdf.json`:

| state | entered when |
|---|---|
| `Opened` | both players agreed the round's intention: what they hunt for |
| `Hunting` | each has said what they open of their house |
| `Offering` | a first spark is offered |
| `Making` | a spark offered in this round is recognized |
| `Returned` | what was made is returned to the circle: what exists, what each learned, what stays open |
| `Rested` | the players close the round with nothing shared. The traces and the resting sparks are kept |

### 4. A spark

Its states are drawn in `spark-lifecycle.smdf.json`:

| state | entered when |
|---|---|
| `Noticed` | an agent wrote a trace: a thing in its own player's house and a thing the other opened seem to answer each other |
| `BroughtHome` | its own player has seen the trace |
| `Dropped` | that player let it go. Nothing was said in the circle |
| `Offered` | that player offered it in the circle, in their own words |
| `Shared` | the other player recognized it, in their own words |
| `Declined` | the other player said no. It is kept as said and not asked again |
| `Resting` | the other player said not yet. It can be offered again in a later round |
| `Making` | both have said what they give and what they keep |
| `Made` | the one thing exists and carries both names |

A trace is a guess, as an inferred intent is in a decomposition: it carries its evidence and the agent's confidence, and the person it is shown to can refuse it.

### 5. The turns of a round

Each is a beat in the round's ceremony, as `rispecs/pde/07` describes a turn: `open`, `opening`, `offer`, `recognize`, `decline`, `not_yet`, `give`, `keep`, `made`, `return`. An agent's turn is spoken in the agent's own name and says which player it serves.

### 6. How a round is shown

- **O1 (first):** in the circle's page on the Miadi app, with a card per spark that shows its state and both players' words.
- **O2:** told afterwards as a Twine book in `$MIADI_STORIES_ROOT`, one passage per spark, made from the round's turns once both players have read them.
- **O3:** in the terminal, through `miadi-chronicle`.

### 7. A first round, if both agree to play

`a-voice-for-the-clip.sqdf.json` writes one round from what stands between the two houses today: clip 2D of `rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md` needs a recording of its line, and the emotion render turns a tagged script into acted speech. It replays through both machines to `Made` and `Returned`. Nobody has played it. The second player's lines are places for whatever that person says, and the round ends well when they decline. It stops today at the render, which refuses until a voice is recorded with its owner's consent.

## Decisions held

### D1 · The name
Shared Spark is Jerry's name for his house. The game keeps "Shared Spark Hunting" as a working name until he says whether his house's name may be the name of a game.

### D2 · The invitation
A game for two is proposed here by one. The second player is asked whether he wants to play, in a circle he sits in, before any round is opened and before he is assigned anything.

### D3 · What a hunt asks
A hunt is a practice with its own teachings about what is taken, what is thanked for and what is shared. Which of them this game may name is asked of the people who hold them, before a rule is written from them.

### D4 · One game, or the entry
Whether this is the game that is the entry point into the Factory (`@miadi/game`), or one game inside it.

### D5 · These two, or any pair
The drawings name a first and a second player. Whether the first version is built for Guillaume and Jerry, or for any pair from the start.

## E — Exportation

- The system `shared-spark-hunting.sysdf.json` checks clean (`check_system`: 0 errors, 0 warnings) and its scenario replays to the end. Each member's role is written in its `notes` until the loom has a `role` field (jgwill/smcraft#35).
- Two foundations packets are prepared with `deep-research-foundations` before this is taken past a proposal: one on the design of cooperative games, one on games where the players gain only by choosing the same thing. Until then no claim here rests on either field.
- What is built first, once D1 and D2 are answered, is what `rispecs/pde/07` already asks: a round is a ceremony, and its turns have kinds.

### Acceptance checks, for the day it is built

1. A round cannot open in a circle where one of the two players does not sit.
2. An agent's read outside its own player's house and outside an opening is refused and recorded.
3. A spark reaches `Shared` only after an `offer` and a `recognize` spoken by two different players.
4. A turn of kind `offer`, `recognize`, `decline`, `not_yet`, `give` or `keep` spoken by an agent is refused.
5. A made thing that uses a voice names the consent of the voice's owner. Without it the making stops.
6. The pair's count changes when a spark is offered, shared or made. No count per player exists.
7. The scenario replays with `SparkLifecycle` in `Made` and `RoundLifecycle` in `Returned`. It does today, on the drawings.

## Related

- miadisabelle/mightyeagle#33
- jgwill/Miadi#1087, jgwill/mia-code#100, jgwill/Miadi#1085, jgwill/llms-txt#48, jgwill/smcraft#35, jgwill/smcraft#30
- miadisabelle/mightyeagle#27, miadisabelle/mightyeagle#28, miadisabelle/mightyeagle#30, miadisabelle/mightyeagle#31, miadisabelle/mightyeagle#32
- `rispecs/pde/07-pde-ceremony-in-circle.rispec.md`, `rispecs/spec-system-binding/`, `rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md`
- Foundations it stands on today: miadi-foundation://ritual-design-indigenous-research-paradigms, miadi-foundation://reciprocal-session-sharing-and-steering, miadi-foundation://delegation-and-adjustable-autonomy, miadi-foundation://narrative-studies-and-digital-storytelling, miadi-foundation://miaco-teaching-pragmatics-and-implicature
- Decomposition: `.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/2611231425--f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb/`, a follow-up of the root of 2026-11-23
