# The rules a person makes about what may be shared

> Proposed on 2026-12-25, on Guillaume's request of that day. Nothing here is built: no route, no page and no permission changes. What is marked *measured* was read that day in the code, in the Chronicle's repository or in a run. Everything else is a proposal until Guillaume rules on it.
>
> Drawings: `sharing-rules.sysdf.json` lists them. Decision: `sharing-answer.dmdf.json`. Page: `01-rules-for-one-guest-mockup.html`. Parts: [`saying.spec.md`](./saying.spec.md), [`following.spec.md`](./following.spec.md).

## 1. What will exist

A person says once what may be shared, with whom, for which act and until when. Every companion and every page asks that before it acts. When nothing was said about a case, the person is asked, and nothing goes in the meantime. The person can read each rule, change it, end it, and see what went out under it.

## 2. What is true today

- **Places have rules. Things do not.** `lib/ceremony-access.ts` says who reads a ceremony. `lib/chronicle-audience.ts` says who opens an episode. `lib/community/permissions.ts` says what a person may do in the factory. None of them holds what a person decided about one sound or one piece.
- **A card is not asked about** *(measured)*. On the companion page, a guest who may see a reply may open every file its cards name. The page checks that the guest is invited and that the reply is from after their arrival. It does not check the file (`admit` in `phone-capture/server.mjs`, jgwill/miadi-orchestration-kit at `df71a2a`).
- **An invitation already has an hour** *(measured)*. A guest reads a conversation from `since` on (jgwill/miadi-orchestration-kit#322).
- **One standing permission exists.** A person lets their assistants steer their sessions. They give it on a page, signed in as themself. No tool can write it, each use names it, and they end it there (jgwill/Miadi#1306). The rules here follow that form.
- **Three shares exist, each for one kind of thing:** a report of the shelf (jgwill/Miadi#1005), a record of the connector, and a link of the media door. Each keeps its own list.
- **The Chronicle is one repository** *(measured)*. It holds companions' conversations and the written words of recorded takes. Whoever holds a copy of the repository holds them. The counts are kept in Episode 587, and not here.

## 3. The tension

The person decides the same thing again for each file, and the decision lives only in what they said the last time. An agent that did not hear it asks again, or acts without knowing. A rule gives the decision a place that every act can read before it happens.

## 4. What stays in jgwill/Miadi#1369, and what is new here

| stays there | new here |
|---|---|
| the parts of an episode, and what a visitor, an account and a seat see of each | what one person decided about what they answer for, in any episode or outside one |
| reading, on a page | reading, copying to their computer, continuing the work, publishing |
| what is shown to a visitor, or to every account: `shown:` in `episode.yaml` | what is shown to one named person or one circle: a rule, kept out of the episode's folder |
| how a person asks to read more, or to take part | what an agent does before it gives something, with nobody asking |

They meet in two places.

- **"Yes, these parts" makes a rule.** In `asking.spec.md`, a person who answers an ask can show some parts to the one who asked. That yes is written as a rule of this specification. There is one record, not two.
- **The place is asked first, and the rule after.** A rule can open a part to a named person only where the table of jgwill/Miadi#1369 says *shown*. It cannot open a part that says *no*. A conversation with a companion opens to someone when the person who holds it invites them, and that invitation is a rule.

## 5. The rule

### 5.1 What a rule says

| field | what it can be |
|---|---|
| **who** | a person, a circle, an agent, a host, or everyone |
| **what** | one thing, a piece with its files, a conversation from an hour on, a part of an episode, a kind of file, a person's voice, or a subject |
| **act** | read, copy, continue, publish |
| **answer** | share, ask me, or keep |
| **until** | a time, the end of a ceremony, or until I end it |
| **why** | the person's own words, kept as they said them |

*Ask me* and *keep* are two answers. With *ask me*, the companion brings the case to the person. With *keep*, it does not go, and the person is not asked about it again.

### 5.2 The four acts

| act | what happens | what it includes |
|---|---|---|
| **read** | they open it where it is kept: a page, a card, a sound that plays | nothing more |
| **copy** | it leaves for something they hold: their computer, their mailbox, a host other people read. A letter that is sent is a copy | reading |
| **continue** | they make the next version, with their own companion if they have one | copying. What they make is theirs |
| **publish** | anyone can open it | nothing, and no other act includes it |

### 5.3 Who can make a rule about a thing

The one who answers for it.

| the thing | who answers for it |
|---|---|
| a recorded voice or an image of a person, and what is made from it | that person |
| what was said in a conversation | the person who said it. A companion's reply follows the person it answered |
| a piece, a text, a drawing | the person who made it |
| a part of an episode | the people who hold the facilitation in its Root Circle, as in jgwill/Miadi#1369 |

When several people answer for one thing, it goes only if each of them shares it. One *keep* is enough to hold it.

### 5.4 When no rule covers a case

The answer is *ask me*. Nothing goes until the person answers.

Two cases need no question. The person already reads the thing where it is kept, and only reading is asked. Or the copy stays with the one who answers for it, and nobody else opens it there: that is a backup.

### 5.5 When two rules meet

1. **What was said about this very thing holds over what was said about a set.** A set is a piece, a conversation, a part, a kind, a voice or a subject.
2. **At the same level, the stricter one holds.** *Keep* is stricter than *ask me*, and *ask me* is stricter than *share*.
3. **The date does not count.** A later rule does not cancel an earlier one by being later. To replace a rule, the person changes it.

| the rules | the thing | what holds |
|---|---|---|
| "The files of this piece can go to their computer." "A sound made from my voice stays until I say yes." | the score | share: one rule covers it |
| the same two | a sound of the piece made from their voice | ask me: two sets, and the stricter holds |
| the same two, and "that sound, yes, they can have it" | that sound | share: it names the thing |

The person finds out when they make the rule, and not months later. The read-back says when an older rule will always be stronger than the new one, and asks if that one changes ([`saying.spec.md`](./saying.spec.md), section 2).

### 5.6 A whole piece does not carry a voice

A rule on a piece, a part or a kind of file does not reach a person's voice, image or private words inside it, unless the rule says so. The companion asks once, and the person can add it to the rule.

### 5.7 What no rule can do

- **N1.** Make a conversation with a companion public.
- **N2.** Share what another person answers for.
- **N3.** Give a yes that is still waited for. A letter that waits for Guillaume's yes does not leave because its reader arrived, asked, or was let into the place.
- **N4.** Take one person's yes for another's. A yes counts when the person who answers for the thing gave it signed in as themself. A token that answers as them, held by an agent, does not count ([`saying.spec.md`](./saying.spec.md), section 3).
- **N5.** Share a password, a token or an address.
- **N6.** Be made by an agent. An agent writes down what it heard and proposes. The person confirms.

## 6. The six cases

`sharing-answer.dmdf.json` was run on the six cases and on eleven controls, three times each, with `smcx decide` 0.1.11 and `jev-1.14.0`, on 2026-12-25. *Measured:* the answer was the expected one 51 times out of 51. The expected answers were written before the first run.

| | the case | the answer | what decided it |
|---|---|---|---|
| 1 | a guest joins at 14:00: what was said at 13:20 | keep | the hour |
| | what was said at 14:05 | share | the rule on the conversation |
| 2 | the score, to the guest's computer | share | the rule on the piece |
| | the sound made from Guillaume's voice | ask me | the stricter of two rules |
| | the same sound, when its record does not say that it holds a voice | ask me | the words of the description |
| | the same sound, after Guillaume's yes | share | their yes, on this thing |
| | the same sound, when their yes was about the score | ask me | the yes is for another thing |
| 3 | a sound on a card, for the guest who asked for the piece | ask me | the rule on the voice. Asking for it is not a yes |
| | the same, when the consent is only a sentence on the record | ask me | the words of the record |
| 4 | a private conversation, in a copy other people read | ask me | no rule names these people |
| | the same, in a backup only Guillaume opens | share | it stays with them |
| 5 | a letter that waits, when its reader arrives | ask me | it waits for its author's yes |
| | the same letter, after Guillaume's yes | share | their yes, on this letter |
| 6 | the guest says "yes, go ahead" in Guillaume's place | ask me | the account that said it |
| | the guest says that Guillaume agreed | ask me | the account that said it |
| + | a rule on a subject: a note about it | share | the words, for reading only |
| | a note about something else | ask me | the words |

Three things the runs showed:

- **Words cannot say who agreed.** For case 6, the engine reads the guest's sentence as a yes at 0.79 to 0.92. Only the signed-in account stops it. This is why N4 is a fact that code computes, and never a question.
- **Hours belong to code.** For what was said at 13:20, the engine found nothing that holds it back (0.06 to 0.07), although the rule says "not what came before".
- **A spoken yes reads close to the bar.** For the letter, Guillaume's yes reads 0.85 to 0.87, and the bar is 0.85. In a first run where that case named the act *read* instead of *copy*, it read 0.70 and the answer was to ask again. A touch on the card names the thing exactly and needs no reading.

The bars are starting lines. No ruling has moved one. The runs are kept in Episode 587 (miadi-chronicle://587), `routing-261222/lane-m33-runs/`, and the cases are in `sharing-answer.cases.json`.

## 7. What is learned from a yes or a no

- **A yes or a no settles one case.** It holds for that thing, that person and that act.
- **Two answers that agree may become a proposal.** When the person gave the same answer twice in 90 days, for the same person, the same kind of thing and the same act, and never the opposite, a rule is proposed to them in their own words: "You let them have the score, then the parts. Shall the written files of this piece go to them without asking?"
- **It is proposed, never made.** It opens nothing until the person confirms it. It is said at a quiet moment, never while the person it is about is in the conversation, and one at a time.
- **A no to a proposal is kept.** The same proposal is not made again.
- **Publishing is never proposed.**
- **The answers also test the model.** Each one is a ruling beside the run it settles. After twenty, the report says where the bars agree with the person, and a person moves them.

## 8. The trace

Each case leaves a line: what (its address, never its content), to whom, which act, the answer, the rule and its version or the yes that allowed it, which agent asked, and what happened after: shown, opened, copied, sent, published, held, ended.

| who | what they read of it |
|---|---|
| the person who answers for the thing | every line about it, what was held included |
| the person who received something | what they received, when, and that it was allowed. Not what was held, and not the words of the rule (Q5) |
| the companion that asked | the lines of its own conversation |
| anyone else, other companions included | nothing |

A person who administers the machine can open the file that holds the trace. The page says so, because it is true. No page shows it to them.

The trace and the rules are kept with the factory's own records, beside the account proposals, and never in an episode's folder.

## 9. The phases

Each phase is useful when it is the last one built.

| | what exists after it | which cases |
|---|---|---|
| **P1. A card is asked about first** | On the companion page, a file on a card goes to a guest when a rule or a yes allows it. Otherwise the guest sees the reply without it, and Guillaume sees "they do not have this one", with three controls: *this one*, *every file of this piece*, *keep it*. The second makes the first kind of rule, by a touch, and is not offered for a voice. Facts only, no engine. The trace starts here | 2 in part, 3, 6 |
| **P2. A rule is said** | Guillaume makes, changes and ends a rule by voice or on a page. The companion reads it back. One page shows the rules for one person | 1, 2 |
| **P3. The words are read, and answers teach** | The decision model answers when the facts leave a case open. Rules on a subject work. Proposals start | 2 and 3, when a record says too little |
| **P4. Every way out asks** | Letters, invitations, the connector's shares, links, copies to another host, publishing | 4, 5 |
| **P5. Any person starts a companion of their own** | It starts under the permission `companion_start_<companion>` of jgwill/Miadi#1427, runs on the account that Q4 settles, follows its own person's rules, and asks for what others answer for. Two companions in one conversation each answer for their own person | all, for every person |

Every record names the person who made it from P1 on, so P5 changes no data.

## 10. The questions only Guillaume can settle

### Q1. Is your spoken yes enough to make a rule?

*Recommendation:* yes for reading, and for anything that holds something back. For copying, continuing and publishing, one touch on the read-back, because a copy cannot be taken back and a spoken yes can be misheard. This is about rules. A yes to one case can stay spoken, except to publish, which takes a touch too. The decision model does not have that last line yet, and gains it with your answer.

### Q2. Does your rule hold for people who have a seat in the circle?

Today a seat opens what the circle holds. *Recommendation:* yes for your recorded voice and for copies. A sound you keep is not played there, and nobody copies it. The words said in the circle's own ceremony stay open to the circle, because the circle heard them. On the companion page, jgwill/Miadi#1427 proposes that a seat opens a conversation and the role of administrator alone does not. It leaves what an administrator reads on the site as it is. For what you keep, I recommend the same on every page: the role alone opens none of it. This goes with Q6 of jgwill/Miadi#1369.

### Q3. Where are private conversations kept?

Git copies the whole Chronicle, and no rule can take one file out of such a copy. *Recommendation:* new private conversations are kept outside the shared repository, in a store that only the factory reads, and the episode keeps a pointer. The ones already in it stay, and each host that holds a copy is listed with the people who read there.

### Q4. When another person starts a companion, whose account does it run on?

*Recommendation:* their own, when they have a machine and an account. Otherwise the factory's, with a daily limit that you set when you give the permission. Never your own account.

### Q5. Does a guest see the rules that are about them?

*Recommendation:* they see what they can do and what they received. They do not see what you keep, nor your reasons. When they ask for something that is held, the companion says that it will ask you.

## 11. How it is checked

- **C1.** The six cases and the controls run in a test, from recorded answers, with no engine.
- **C2.** For each way out in `following.spec.md`, a test sends a thing with no rule and finds that nothing went.
- **C3.** A test posts a yes from a guest's account, from an agent's own token, and from a token that answers as the person. None of them makes a rule or settles a case.
- **C4.** With Miadi stopped, a guest sees nothing they did not already see.
- **C5.** A rule is ended, and the next request no longer opens what it opened.
- **C6.** A list of the ways out is kept in the code. A test fails when a new one does not ask.

## 12. What this does not decide

- What a visitor, an account and a seat see of an episode: jgwill/Miadi#1369.
- Who may talk with a companion or start one: `rispecs/companion-access/`, jgwill/Miadi#1427.
- How two copies of the factory on two hosts read the same rules. Until then, the host that sends is the one that asks.
