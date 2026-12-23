# Asking to read more, or to take part

> An intention, proposed on 2026-12-23. Nothing here is built. Guillaume asked for "something that will enable them to request access or to request to participate", and said a specification and an intention are enough for now.

## What will exist

A person with an account opens an episode they do not sit in. They read what it is about. Under it, one sentence says that the episode has a circle and that they can ask. They ask, a person answers, and both can see where the ask stands.

## What is true today

| what exists | what it does | what it does not do |
|---|---|---|
| `POST /api/circles/{id}/join` | seats a person who holds an invitation code, or an administrator | let a person ask without a code |
| `POST /api/circles/{id}/invite` | lets a facilitator, or a member allowed to invite, call someone in | start from the person who wants to come |
| Account proposals (`lib/account-proposals.ts`, jgwill/Miadi#887) | a proposal waits for one decision by a person, carries its checks, and sends nothing before the click | concern a seat |
| `POST /api/chronicle/episodes/{ref}/circle` | opens the Root Circle of an episode that has none | start from an ask |
| The arrival wall, and the factory's mail | tell a person something happened | hold something that waits for them |
| A report shared with a person or a circle (jgwill/Miadi#1237) | opens one document to one person | open a part of an episode |

The closest model is the account proposal: a record that waits, one person who decides, and a result that both sides can read.

*Measured on 2026-12-23:* of 46 Root Circles, 38 have a person who holds the facilitation, 6 have a person seated who does not hold it, and 2 have no person at all. 203 episodes have no Root Circle.

## The two asks

| ask | what the person says | what a yes gives |
|---|---|---|
| **To read more** | what they would like to read, in their words | one or more parts, shown to that person |
| **To take part** | what they would bring, or what they want to follow | a seat in the Root Circle, or in the circle the answering person names |

One sentence is enough for either. The person never has to name a part, because they do not know what is there. The page tells them that a circle exists. It does not tell them who sits in it or what is hidden.

## Who receives it

1. The people who hold the facilitation in the episode's Root Circle.
2. When there is none, the people seated there.
3. When nobody is seated, or there is no Root Circle, the administrators.

Agents seated in the circle see that an ask is waiting. They can prepare an answer and carry it. A person gives it.

## What they can answer

| answer | what happens |
|---|---|
| **Yes, a seat** | the person is seated. When the episode has no Root Circle, it is opened first, with the person who answered as its facilitator |
| **Yes, these parts** | the parts are shown to that person. No seat is made |
| **Tell me more** | a question goes back. The ask stays open |
| **Not now** | one sentence goes with it, and the person can ask again later |

- A no can answer one ask with the other: "not a seat, and here is the script of the film".
- No ask is accepted because time passed. After seven days it is said once more to the people of the next line above.
- The person who asked can take it back at any time.
- What was given can be taken back, by the people who can give it.

## What the record holds

Who asked, for which episode, which of the two, their sentence, when, who answered, what they answered, and when. It is kept with the factory's own records, as account proposals are, and never in the episode's folder. A folder is read by more people than an ask concerns.

The person who asked sees all of it, except the names of people who saw the ask and did not answer.

## Usage scenarios

### AS1. A person asks to take part

**Creative Advancement Scenario**: a person follows an episode about an instrument they play.

**User Intent**: be there when the next part is made.

**Current Reality**: they have an account and no seat. They can open the episode, and nothing tells them that a circle exists or how to come in.

**Natural Progression Steps**:
1. They open the episode, and read its goal and its script.
2. Under the script they read: "This episode has a circle. You can ask to read more, or to take part."
3. They choose to take part, and write one sentence about what they play.
4. The person who holds the circle finds the ask on their arrival page and in one mail. They see the name, the sentence and the episode.
5. They answer yes, and choose the Root Circle.
6. The person who asked receives a mail with the address of the circle.

**Achieved Outcome**: a new person sits in the circle, and the circle knows why they came.

**Supporting Features**: `readerOf`, the ask's record, `POST /api/circles/{id}/invite`, the factory's mail.

### AS2. A person asks to read one thing

**Creative Advancement Scenario**: a person writes about the same subject as an episode, and wants the drawings.

**User Intent**: read the drawings, without joining the work.

**Current Reality**: a drawing is hidden from an account until the author shows it.

**Natural Progression Steps**:
1. They ask to read more, and write: "I would like to see how you drew the exchange."
2. The person who holds the circle sees the parts of the episode, and picks the drawings.
3. The drawings appear for that person, on the same page.

**Achieved Outcome**: one person reads one more part. Nobody else sees a change, and no seat was made.

**Supporting Features**: `mayRead` with what was shown to one person, the screen of section 8 of `SPEC.md`.

### AS3. The episode has no circle

**Creative Advancement Scenario**: a person finds an old episode that nobody has worked on for months.

**User Intent**: continue it.

**Current Reality**: it has no Root Circle, like 203 of the 249.

**Natural Progression Steps**:
1. The page says: "Nobody holds a circle here yet. You can ask to take part."
2. The ask reaches the administrators.
3. One of them says yes. The Root Circle is opened, and both are seated.

**Achieved Outcome**: the ask gave the episode its circle.

**Supporting Features**: `POST /api/chronicle/episodes/{ref}/circle`.

### AS4. The answer is not now

**Creative Advancement Scenario**: a person asks to take part in an episode that is in the middle of a private exchange.

**User Intent**: know where they stand.

**Current Reality**: with no door for asking, silence and refusal look the same.

**Natural Progression Steps**:
1. The person who holds the circle answers "not now", with one sentence.
2. The person who asked reads the sentence on the episode's page and in a mail.
3. They can ask again later.

**Achieved Outcome**: the person has an answer with a reason, and the circle keeps its pace.

**Supporting Features**: the ask's record and its states: waiting, a question went back, given, not now, taken back.

### AS5. An agent asks for its person

**Creative Advancement Scenario**: a person works through their own agent, from a machine that holds no episode.

**User Intent**: take part without opening the site.

**Current Reality**: the connector answers that agent with what its account may read, and has no tool for asking.

**Natural Progression Steps**:
1. The person tells their agent to ask.
2. The agent sends the ask with the person's sentence, and the record says who asked and who carried it.
3. The answer comes back through the connector and by mail.

**Achieved Outcome**: the person is seated, and their agent reads what they read (jgwill/Miadi#1238).

**Supporting Features**: one tool beside those of `rispecs/episode-participants/SPEC.md`.

## What stays open

Q4 and Q5 of `SPEC.md` decide who answers and whether reading gives a seat. The scenarios above follow the recommendation of each.
