# Following a rule: one answer, asked before each act

> A part of [`SPEC.md`](./SPEC.md). Drawn in `a-sound-goes-on-a-card.sqdf.json`. The decision is `sharing-answer.dmdf.json`. Proposed on 2026-12-25. The first line of the table in section 2 is built for the act *read* since 2026-12-26.

## 1. One answer

One function in jgwill/Miadi answers for every surface: **may this thing go to this person, for this act?** It returns *share*, *ask me* or *keep*, with the rule that decided it and one sentence that says why.

It works in three steps, and stops at the first that settles the case.

1. **The place.** Does the place that holds the thing already open to this person? `ceremonyReader` and the seats, `companionAccess` for a conversation with a companion (`rispecs/companion-access/`, jgwill/Miadi#1427), and the parts of jgwill/Miadi#1369 say so. No second rule about places is written here.
2. **The facts.** Code reads them in the order of `SPEC.md`, 5.5: what was said about this very thing, then the agreement of the ceremony (who accepted comes from `GET /api/ceremony/<id>/agreement`, jgwill/Miadi#1440), then the rules of everyone who answers for the thing: who, what, act, until, from which hour. A touch of the person who answers for the thing, on this very case, settles it here. The table `by_facts` of the decision model gives the answer, or says that the words have to be read.
3. **The words.** Only then the decision engine reads. It can stop an act that the facts allow. It opens something in two cases only, and only when it is sure (0.85): the yes that the person spoke is about this very thing, or a rule on a subject covers the thing, for reading.

When a thing goes to several people, the question is asked for each of them, and each gets their own answer.

**When nothing answers.** If the engine does not answer, the answer is *ask me*. If Miadi does not answer, nothing new goes. What was already open by an invitation kept in the conversation's own files stays open, as the companion page does now.

**What the engine receives.** It is a service of another company. It gets the description of the thing, the words of the rules and what was said about the case, with each person named by role. It never gets the thing, a transcription or a name.

## 2. Each way out, and where it asks

| the way out | today | what asks | act |
|---|---|---|---|
| **a card on a reply** | *built* (jgwill/miadi-orchestration-kit#338): each guest is given the files that a yes, the agreement or a rule gives them | the companion page, when the reply is shown and again when the file is opened, for each person who reads the conversation | read |
| **the file behind a card, saved to a device** | the same address as reading *(measured)* | the same page. A browser can always save what it plays, so a sound that is *read* only is played without a save control, and the read-back of a rule on sounds says that this is no guarantee | copy |
| **an invitation to a conversation** | a command on the host writes it, with its hour | the command and the page. The invitation is a rule, and the conversation's file keeps a copy for when Miadi does not answer | read |
| **a letter** | it waits for the person's yes (`letter-leaves`) | the step that sends it. Its yes is on this letter. A person's arrival changes nothing | copy |
| **a part of an episode shown to one person** | not possible | `mayRead` of jgwill/Miadi#1369, which receives the rules that name this reader | read |
| **a shelf report, a connector's record, a link of the media door** | each has its own share | the door that makes the share. The share stays where it is, and names the rule or the yes that allowed it | read or copy |
| **a file to a guest's computer** | an agent sends it by the means it has | the agent, through the command of section 4, before it sends | copy |
| **a copy of the Chronicle on another host** | nothing asks | the step that adds a host, for everyone who reads there (section 3) | copy |
| **a part of a private conversation, taken into an episode** | not possible | the companion page in the person's own account, before it writes there ([`keeping.spec.md`](./keeping.spec.md), section 6) | copy |
| **the address of a finished piece** | it answers a person who is signed in, and does not ask about the ceremony the piece belongs to (jgwill/Miadi#1430) | the address itself, and not only the lists and pages that lead to it | read |
| **a companion of another person that continues the work** | not possible | the start of that companion, for the piece it opens | continue |
| **a public page, a post, an episode made public** | a person who may write does it | the door that publishes. Only a rule that names this thing and this act, or a yes, lets it through | publish |

A list of these ways out lives in the code. A test fails when a new one does not ask (C6).

**A held thing is not named to the person who does not get it.** The reply arrives without the card, and without a sentence about it. When they ask for that thing by name, the companion answers that it will ask Guillaume, and says nothing about what it is or why.

## 3. Copies

| the copy | who can open it there | the answer |
|---|---|---|
| a backup | only the one who answers for it | share, with no question. A backup is wanted |
| a copy that other people read | each of them | asked for each of them, and the strictest answer holds for the copy |
| a copy of the whole Chronicle, made by Git | everyone who reads that host | it cannot be answered file by file. It is asked once for the host, before the first copy, with the list of who reads there. A private conversation is not in it: it is kept in its person's home ([`keeping.spec.md`](./keeping.spec.md)) |

The question is who can open the copy, and not which machine it is on.

## 4. What each repository holds

| jgwill/Miadi | jgwill/miadi-orchestration-kit |
|---|---|
| the rules, their versions and the trace: `sharing-rules.jsonl` and `sharing-trace.jsonl`, beside `account-proposals.jsonl` in the factory's identity folder | nothing about a person's rules |
| `@miadi/sharing-rules`: the shape of a rule, the matching, section 5.5 as code, the ways out. No file is read there, so it is tested alone | the version it uses, for the shapes |
| `lib/sharing-answer.ts`: the one answer | `scripts/sharing.mjs`: asks that answer for a companion. It holds no rule and decides nothing. With no answer it says *ask me* |
| `POST /api/sharing/answer`, `/api/sharing/rules`, `/api/sharing/trace` | the companion page, the letters and the invitations, which call the command before they act |
| `/me/sharing`, and the confirmation of a rule or of a case | the skill that tells a companion how to hear a rule, read it back, and bring a case |
| the decision model and its cases | the listener's note when a case waits |

**Why the rules are not on the medicine wheel.** The wheel holds who people are and how they relate, and it is read from several hosts by many agents. A rule holds a person's words about another person. It stays with the factory's own records, as an account proposal does. When a second host needs the rules, that is decided then.

**Names shared with `rispecs/companion-access/`** (jgwill/Miadi#1427). `since` keeps its name on the companion page and is `from_time` in a rule. It also holds for a person who comes by a seat (its rule R3), so a seat opens nothing from before that hour. "Talk with" a companion and "start" one are permissions, `companion_use_<companion>` and `companion_start_<companion>`, given by an administrator. A rule is given by the person who answers for the thing. A permission never opens a thing, and a rule never starts a companion.

## 5. How a case reaches the person

A case that waits is one line where the person already looks: on the reply it belongs to, in the companion's conversation with them, and on `/me/sharing`. It offers *yes for this one*, *yes for all of these* and *keep it*. The second is read back as a rule. It is not offered for a person's voice or image: there, each thing is asked about, until its person says a rule in their own words.

- Cases about the same thing and the same person are one line.
- A case that nobody answers stays held. It is said once more the next day, and then it stays on the page.
- The companion goes on with the rest of its work. It does not stop for a held card.

## 6. Scenarios

### FS1. The person arrives while their letter waits

**Creative Advancement Scenario**: three letters wait for Guillaume's yes, and the person they are for joins the conversation.

**User Intent**: welcome them, and send each letter when it is right.

**Current Reality**: the letters are on the companion's desk. The arrival changes who reads what the companion says next.

**Natural Progression Steps**:
1. The person joins. They read the conversation from that hour on.
2. The three letters stay held: each waits for its author's yes, and an arrival is not one.
3. The companion does not mention them in the conversation. In its conversation with Guillaume alone, it says: "They are here now. Three letters for them still wait for you."
4. Guillaume says yes to one of them. That one leaves, and the trace names the yes.

**Achieved Outcome**: the person is in the conversation, and each letter arrives when Guillaume chose it.

**Supporting Features**: `waits`, N3, the line in the conversation Guillaume has alone.

### FS2. A sound that must not go is asked about in time

**Creative Advancement Scenario**: a guest asks to hear a piece that holds a sound made from Guillaume's voice.

**User Intent**: let them hear the piece, and choose for the voice.

**Current Reality**: the card reaches the guest with the reply, and Guillaume learns it after.

**Natural Progression Steps**:
1. The companion replies with the score and the sound.
2. The page asks for each card. The score goes. The sound is held.
3. The guest reads the reply and opens the score.
4. Guillaume sees the same reply, with the sound marked "they do not have this one".
5. They touch *this one*. The sound appears for the guest, on the same reply.

**Achieved Outcome**: the guest was answered at once, and the voice went out by Guillaume's yes.

**Supporting Features**: the two checks of a card, the case on the reply, the trace.
