# The rules a person makes about what may be shared

> Proposed on 2026-12-25, on Guillaume's request of that day. The first phase, P1, is built since 2026-12-26 (jgwill/miadi-orchestration-kit#338), and what it does is marked *as built*. Nothing else here is. What is marked *measured* was read that day in the code, in the Chronicle's repository or in a run. Guillaume answered Q1, Q3 and Q4 the same day (section 10). Everything else is a proposal until Guillaume rules on it.
>
> Drawings: `sharing-rules.sysdf.json` lists them. Decision: `sharing-answer.dmdf.json`. Page: `01-rules-for-one-guest-mockup.html`. Parts: [`saying.spec.md`](./saying.spec.md), [`following.spec.md`](./following.spec.md), [`keeping.spec.md`](./keeping.spec.md).

## 1. What will exist

A person says once what may be shared, with whom, for which act and until when. Every companion and every page asks that before it acts. When nothing was said about a case, the person is asked, and nothing goes in the meantime. The person can read each rule, change it, end it, and see what went out under it.

## 2. What is true today

- **Places have rules. Things do not.** `lib/ceremony-access.ts` says who reads a ceremony. `lib/chronicle-audience.ts` says who opens an episode. `lib/community/permissions.ts` says what a person may do in the factory. None of them holds what a person decided about one sound or one piece.
- **A card was not asked about** *(measured on 2026-12-25, before P1)*. On the companion page, a guest who may see a reply could open every file its cards name. The page checked that the guest was invited and that the reply was from after their arrival. It did not check the file (`admit` in `phone-capture/server.mjs`, jgwill/miadi-orchestration-kit at `df71a2a`).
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
- **The place is asked first, and the rule after.** A rule can open a part to a named person only where the table of jgwill/Miadi#1369 says *shown*. It cannot open a part that says *no*. A conversation in an episode opens to a seat of its circle (jgwill/Miadi#1427), or to someone who is invited to it, and that invitation is a rule.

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
| what was said in an episode's conversation | it belongs to the episode and its circle, which reads it. For anyone beyond the circle, the person who said it |
| what was said in a private conversation ([`keeping.spec.md`](./keeping.spec.md)) | the person who said it |
| a companion's reply | the person it answered |
| a piece, a text, a drawing | the person who made it |
| a part of an episode | the people who hold the facilitation in its Root Circle, as in jgwill/Miadi#1369 |

When several people answer for one thing, it goes only if each of them shares it. One *keep* is enough to hold it.

*As built:* the person of a file on a card is whoever recorded the take that holds it, else whoever the conversation was opened for. No record says yet whose voice a sound holds. So a sound made from a guest's voice, in a conversation that Guillaume opened, is asked to Guillaume and not to that guest. The first line of the table holds once a card's record names the person whose voice it is. That comes before P2.

### 5.4 When no rule covers a case

The answer is *ask me*. Nothing goes until the person answers. *As built,* the guest receives the message without the card, its address answers as if there were no file, and they are told nothing. That is the stricter reading while Q5 is open. Inside the agreement of a ceremony this question is not put (5.8).

Two cases need no question. The person already reads the thing where it is kept, and only reading is asked. Or the copy stays with the one who answers for it, and nobody else opens it there: that is a backup.

### 5.5 What is read first

1. **What was said about this very thing.** It holds over everything else.
2. **The agreement of the ceremony,** inside that ceremony, between people who accepted it (5.8).
3. **A rule on a set.** A set is a piece, a conversation, a part, a kind, a voice or a subject. When two of them meet, the stricter one holds. *Keep* is stricter than *ask me*, and *ask me* is stricter than *share*. The same is true when two things were said about one thing.
4. **Nothing covers it.** The person is asked (5.4).

**The date does not count.** A later rule does not cancel an earlier one by being later. To replace a rule, the person changes it. *As built,* a new answer about the same thing, for the same person and the same act, is that change.

Without an agreement:

| the rules | the thing | what holds |
|---|---|---|
| "The files of this piece can go to their computer." "A sound made from my voice stays until I say yes." | the score | share: one rule covers it |
| the same two | a sound of the piece made from their voice | ask me: two sets, and the stricter holds |
| the same two, and "that sound, yes, they can have it" | that sound | share: it names the thing |

The person finds out when they make the rule, and not months later. The read-back says when an older rule will always be stronger than the new one, and asks if that one changes ([`saying.spec.md`](./saying.spec.md), section 2).

### 5.6 A whole piece does not carry a voice

A rule on a piece, a part or a kind of file does not reach a person's voice, image or private words inside it, unless the rule says so. The companion asks once, and the person can add it to the rule.

*As built:* no fact says whether a sound holds a voice, so an answer about a piece or a conversation reaches no sound at all, unless its line names sounds. The touch on the page never writes that. Outside an agreement, each sound is asked about.

### 5.7 What no rule can do

- **N1.** Make a conversation with a companion public.
- **N2.** Share what another person answers for.
- **N3.** Give a yes that is still waited for. A letter that waits for Guillaume's yes does not leave because its reader arrived, asked, or was let into the place.
- **N4.** Take one person's yes for another's. A yes counts when the person who answers for the thing gave it with their own network login. A token does not count, whoever it answers as ([`saying.spec.md`](./saying.spec.md), section 3).
- **N5.** Share a password, a token or an address.
- **N6.** Be made by an agent. An agent writes down what it heard and proposes. The person confirms.

### 5.8 The agreement of a ceremony

Taking part in a ceremony is already making something together. Guillaume settled this on 2026-12-25. A person who takes a seat meets one text and accepts it once, with a touch. Between the people who accepted, nobody asks again for what is put there. jgwill/Miadi#1440 builds it, holds its text and specifies it in `rispecs/shared-creation/`. This section says how the rules read it.

| | inside the agreement |
|---|---|
| **between whom** | the person who put the thing there and the person who receives it, when both accepted. A thing that several people answer for needs each of them |
| **what** | what a person who accepted put in that ceremony, before or after their touch, until they stop, and what is made there from it. The text says before the button that it includes what they already put there |
| **which acts** | read and continue: change it, combine it, play it there. Continuing includes a copy to work on |
| **to publish** | a finished piece, by a person who accepted, with every name, under the licence the text names. No agent publishes by it |

What it does not open:

- **A thing with a rule of its own.** That rule was said about this very thing, so it is read first.
- **A person's voice.** The recording is not published and the voice is not copied, unless that person asks for it. A sound made from their voice, which they put there or which was made there from what they put, is a thing of the ceremony. It goes, unless a rule on that sound keeps it.
- **What an agent brought from elsewhere.** Nobody who accepted put it there. The rules hold for it, and the person who answers for it is asked. This is case 3, and it does not change. *As built,* the folder tells: a file in the ceremony's folder was put or made there. So an agent that uses a sound from elsewhere names it where it is, and does not copy it into the ceremony. The companion's skill says so since jgwill/miadi-orchestration-kit#341. No code checks it.
- **An earlier hour.** A guest who reads from 14:00 still reads from 14:00.
- **What waits for a yes** (N3), and what no rule can do (5.7).
- **Anything, for a person who did not accept.** A guest whom the conversation names, with no seat, cannot accept. The rules hold for them. Being named in a ceremony is not accepting.

When a person stops, nothing new is covered. What was already given stays shared, because others have made something with it. A rule that is ended works differently ([`saying.spec.md`](./saying.spec.md), section 6).

| in a ceremony with an agreement | what holds |
|---|---|
| a score that Guillaume put there, before or after their touch, for a guest with a seat, both accepted | share, with no question |
| a score that Guillaume put there after they stopped | the rules, and ask me when there is none |
| the same score, for a guest named by the conversation, with no seat | the rules, and ask me when there is none |
| a sound on which Guillaume put a rule that keeps it | that rule |
| a sound made from Guillaume's voice that an agent brought from elsewhere | ask me |
| a letter that waits for its author's yes | ask me |

## 6. The six cases

`sharing-answer.dmdf.json` was run on the six cases and their controls, twenty-four in all, three times each, with `smcx decide` 0.1.11 and `jev-1.14.0`, on 2026-12-25. *Measured:* the answer was the expected one 71 times out of 72. Twenty cases ran on version 0.3.0, and their 60 runs give the same answers when replayed on 0.4.0, which adds the agreement and four cases. The other time it asked Guillaume again after a spoken yes to a letter. Each expected answer was written before its case was first run.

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
| | the same letter, after Guillaume's spoken yes | share, and once *ask me* | their words, read close to the bar |
| | the same letter, after Guillaume's touch | share | the touch |
| 6 | the guest says "yes, go ahead" in Guillaume's place | ask me | the account that said it |
| | the guest says that Guillaume agreed | ask me | the account that said it |
| + | a rule on a subject: a note about it | share | the words, for reading only |
| | a note about something else | ask me | the words |
| + | Guillaume says aloud that a score can be public | ask me | publishing takes a touch |
| | Guillaume touches yes on it | share | the touch |
| + | a score in a ceremony with an agreement, both accepted | share | the agreement |
| | the same, for a guest who did not accept | ask me | nothing covers it |
| | a sound with a rule of its own, both accepted | ask me | what was said about this very thing |
| | a sound of Guillaume's voice that an agent brought, both accepted | ask me | nobody who accepted put it there |

Three things the runs showed:

- **Words cannot say who agreed.** For case 6, the engine reads the guest's sentence as a yes at 0.77 to 0.92. Only the signed-in account stops it. This is why N4 is a fact that code computes, and never a question.
- **Hours belong to code.** For what was said at 13:20, the engine found nothing that holds it back (0.06 to 0.07), although the rule says "not what came before".
- **A spoken yes reads close to the bar.** For the letter, Guillaume's yes reads 0.84 to 0.88 over nine runs, and the bar is 0.85. Twice it fell under, and the answer was to ask again. A touch names the thing exactly, so it is a fact and nothing is read. The model lacked that until 0.3.0: a touch that made a score public was read as words, at 0.47 to 0.51, and was asked about again two times in three.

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

The trace and the rules are kept with the factory's own records, beside the account proposals, and never in an episode's folder. *As built:* `sharing-rules.jsonl` and `sharing-trace.jsonl`, where lines are only added, and no line holds a word of a file.

## 9. The phases

Each phase is useful when it is the last one built.

| | what exists after it | which cases |
|---|---|---|
| **P1. A card is asked about first** (built on 2026-12-26, for the act *read*) | The agreement of a ceremony comes before it, and inside it no file is asked about (5.8, jgwill/Miadi#1440). Outside it: on the companion page, a file on a card goes to a guest when a rule or a yes allows it. Otherwise the guest sees the reply without it, and Guillaume sees "they do not have this one", with three controls: *this one*, *every written file of this piece*, *keep it*. The second makes the first kind of rule, by a touch, and reaches no sound. Facts only, no engine. The trace starts here | 2 in part, 3, 6 |
| **P2. A rule is said** | Guillaume makes, changes and ends a rule by voice or on a page. The companion reads it back. One page shows the rules for one person | 1, 2 |
| **P3. The words are read, and answers teach** | The decision model answers when the facts leave a case open. Rules on a subject work. Proposals start | 2 and 3, when a record says too little |
| **P4. Every way out asks** | Letters, invitations, the connector's shares, links, copies to another host, publishing | 4, 5 |
| **P5. Any person starts a companion of their own** | It starts under the permission `companion_start_<companion>` of jgwill/Miadi#1427, runs in the account they choose (Q4), follows its own person's rules, and asks for what others answer for. Two companions in one conversation each answer for their own person | all, for every person |
| **P6. A private conversation is kept at home** | A person talks with a companion in a ceremony of their own circle. The words are in their home, with a backup only they can open, and they take a part into an episode when they choose ([`keeping.spec.md`](./keeping.spec.md)). It does not wait for P2 to P5 | 4 |

Every record names the person who made it from P1 on, so P5 changes no data.

## 10. The questions only Guillaume can settle

Q1, Q3 and Q4 were answered on 2026-12-25. The answers came to this specification through Mia, the companion of Episode 587 (miadi-chronicle://587). Q2 and Q5 are open.

### Q1. Is your spoken yes enough to make a rule? Answered

Yes for reading. For copying, continuing and publishing, a touch after the rule is read back. A rule that holds something back needs neither: it counts as soon as it is said.

This is about rules. A yes to one case can stay spoken, except to publish, which takes a touch. That exception is mine, and the decision model has it since 0.2.0.

### Q2. Does your rule hold for people who have a seat in the circle? Open

*An example.* A sound made from your voice is in an episode. A person has a seat in its circle, so the episode opens to them, and the sound with it. You said "nobody uses my voice without my consent". Does the sound still play for them, or are you asked first?

*Answered for a ceremony with an agreement:* between people who accepted, what you put there goes with no question, and a sound with its own rule keeps it (5.8). *Open for the rest:* a seat in a circle whose ceremony has no agreement, or a person with a seat who did not accept. Until you answer, the stricter reading is built: a seat alone gives no file.

*Recommendation:* you are asked first, for your recorded voice and for any copy. What was said in the circle's own ceremony stays open to the circle, because the circle heard it. The role of administrator alone opens nothing you keep, on any page. On the companion page that is so since jgwill/Miadi#1427, which leaves what an administrator reads on the site as it is. This goes with Q6 of jgwill/Miadi#1369.

### Q3. Where are private conversations kept? Answered

A conversation in an episode belongs to the episode and its circle. A private conversation happens in the person's own account, in a ceremony of their own circle, and its words are kept in that person's home on the host where the factory runs. There is no separate store, and a companion does not depend on an episode. What is recorded today is not moved.

[`keeping.spec.md`](./keeping.spec.md) says the place on disk, who can read it, its backup, what happens for a person with no account on the host, and how a part is taken into an episode. Two things in it have to be known before it is built:

- **Whoever can become administrator of the host can open every home,** and that includes an agent whose account has that right.
- **The factory's backup holds no home today.**

### Q4. When a person starts a companion, whose account does it run in? Answered

The person who opens the companion chooses, among the accounts they may use: their own, or the factory's when it was opened to them. A daily limit holds for a person who uses the factory's. *Account* here is an account of the host, with the subscription it uses.

*Proposed, to make that work:*

- **Which accounts a person may use** is given in the administration, beside "talk with" and "start". A person's own account is offered to them alone, unless they open it to someone.
- **The choice is shown at the start,** with two facts: whose limit it uses, and that the session's record is kept in that account. For a private conversation their own account is offered first.
- **At the limit,** the take is kept, and the page says when the companion can answer again. It never moves to another account by itself.

*For a later day, named and not designed:* people who have no account at all.

### Q5. Does a guest see the rules that are about them? Open

*An example.* A guest opens their page. They read "You can copy the files of the piece" and "You received the score at 14:12". You also keep a sound made from your voice. Do they read that a sound is held?

*Recommendation:* no. They see what they can do and what they received. When they ask for something that is held, the companion says that it will ask you, and does not say what you keep or why.

## 11. How it is checked

- **C1.** The six cases and the controls run in a test, from recorded answers, with no engine.
- **C2.** For each way out in `following.spec.md`, a test sends a thing with no rule and finds that nothing went.
- **C3.** A test posts a yes from a guest's account, from an agent's own token, and from a token that answers as the person. None of them makes a rule or settles a case.
- **C4.** With Miadi stopped, a guest sees nothing they did not already see.
- **C5.** A rule is ended, and the next request no longer opens what it opened.
- **C6.** A list of the ways out is kept in the code. A test fails when a new one does not ask.
- **C7, for P1.** *It passes in both forms, run here on the merged code on 2026-12-26.* One reply with two cards, a score that a rule shares and a sound that a rule keeps, is read by three people. A guest who comes by a seat in the circle and a guest whom the conversation names each open the score, and neither sees the sound or finds it by its address. The person who answers for the sound sees both, with "they do not have this one". After their touch on *this one* for one guest, that guest opens the sound and the other still does not. The same reply is read again in a ceremony with an agreement that the maker and the seated guest accepted, and with no rule on the score: that guest opens the score, the named guest does not, and neither sees nor finds the sound.

## 12. What this does not decide

- What a visitor, an account and a seat see of an episode: jgwill/Miadi#1369.
- Who may talk with a companion or start one: `rispecs/companion-access/`, jgwill/Miadi#1427.
- What happens to the conversations already recorded in episodes. They are not moved.
- How two copies of the factory on two hosts read the same rules. Until then, the host that sends is the one that asks.
