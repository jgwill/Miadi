# Who proposes a ceremony to a session, and who closes a session

> Part of `SPEC.md`. **Proposed, not built.** jgwill/Miadi#1124, for Guillaume and for the circle of Episode 583 (miadi-chronicle://583).
> The decision model beside it: `session-ceremony.dmdf.json`.

## Intent

A session started for a ceremony takes its place by itself. Most sessions name none. They work for days, and no ceremony can say that they took part.

Guillaume said in the recording of 2026-11-29 (jgwill/Miadi#1132): "I'm not expecting the factory will do it automatically, but will need to be capable of wiring up a ceremony and its sessions". So a place is proposed, with its reason, and somebody says yes.

## Desired state

1. A session that names no ceremony gets one proposal, or a clear "none", with the fact it rests on.
2. The person who can say yes is the one who is asked, and nobody else is.
3. An ending is decided once, by somebody the record names. The session's place in its ceremonies follows it.
4. A person can undo a place or an ending at any time.

## Two keepers that already have a name

Guillaume asked if the Fire Keeper is the one that relates sessions and ceremonies. Today it is not. Episode 583 draws another agent for that, the ceremonial agent.

| | Fire Keeper | Ceremonial agent |
|---|---|---|
| where it is | a package, `@medicine-wheel/fire-keeper`. Miadi lists it and imports it nowhere yet | a drawing in Episode 583. No code |
| what comes to it | an act, or a unit of work, that waits | a turn that asks for work, or a session that names no ceremony |
| its question | may this go on, and if not, who is asked | which session does this work, and in which ceremony |
| what it looks at | consent, the ceremony's phase, whose act it is (jgwill/medicine-wheel#207) | the circle, its open ceremonies, the sessions that take part |
| knows a session | no | yes |
| what it leaves | a person's ruling beside the decision | a proposal, then a place in the ceremony |
| who it asks | the person the act belongs to | the person, before a new session starts |

**Proposed: they stay two, and one uses the other.** The ceremonial agent finds the place. The Fire Keeper's rule says who is asked: `permissionEscalation` with the owner of the ceremony. Its `RulingsStore` keeps the answer. Nothing new is needed in jgwill/medicine-wheel for this.

Whether the ceremonial agent is one identity in every circle or one for each circle is Q2 of Episode 583. This page needs either answer, and gives none.

## Who proposes

Facts come before any engine. The first line that holds gives the proposal.

| code | what is known | what is proposed | who proposes |
|---|---|---|---|
| P1 | the launch named a ceremony | nothing: the session takes its place | the session |
| P2 | the take, the turn or the diary page that asked for the work is kept in a ceremony | that ceremony | whoever opened the session, in its brief |
| P3 | the brief names a ceremony it works for | that ceremony | whoever opened the session |
| P4 | the session goes on with the work of another one that has a place | the same ceremony, the same role | the session that hands over |
| P5 | several sessions were opened for one ask, and no ceremony holds it | one new ceremony for all of them | the coordinating session |
| P6 | none of these | the ceremonies whose intention fits, shown as possible | the decision model |
| P7 | nothing fits | none. The session stays with its episode | nobody |

P5 has a precedent. On the night of 2026-12-22 a coordinating session opened one ceremony for the build of that night. Its workers took part in it, and each place was returned.

A proposal is a line in the ledger and one sentence to the person who can say yes. It is not written on the wheel, because the page of a ceremony is read by everyone who sits in its circle. `Proposed` stays for what Episode 583 draws: a turn in the ceremony asked for a session, and it has not started.

## The decision model, on its real cases

`session-ceremony.dmdf.json` reads one session and one open ceremony. Its first two rules are facts (P1, then P2 and P3). It asks an engine one question, about the intention, for P6 only.

Run on 2026-12-25, `jev-1.14.0`: 23 pieces of work of December 24 and 25, each against six open ceremonies, 138 runs. The bars, 0.7 and 0.3, are starting lines. No ruling has moved them.

| what the engine answered on the intention alone | pieces of work |
|---|---|
| yes to one ceremony | 8 |
| yes to several, once to all six | 6 |
| yes to none | 9 |

Three pieces of work have a ceremony known by a fact (P2 or P3). The engine gave that ceremony 0.07, 0.18 and 0.43. It would have proposed none of the three.

What follows:

- **M1.** The facts decide, and the intention only suggests. An answer by intention alone is never acted on without a yes.
- **M2.** When several pass the bar, the two highest are shown, with their numbers. None is chosen.
- **M3.** A wide intention attracts everything. An intention that names what it asks for makes better proposals than a lower bar.
- **M4.** Twenty rulings come before a bar moves, as Episode 564 (miadi-chronicle://564) does.

## Who says yes

| the ceremony | the proposal rests on | who says yes |
|---|---|---|
| the person's own, with their own agents only | a fact (P2 to P4) | the agent takes the place and says so. Proposed, and Q3 of Episode 583 can answer otherwise |
| the person's own, with their own agents only | the intention (P6) | the person |
| other people sit in it | anything | the person who holds the ceremony |
| not open to the session's account | anything | nobody. No proposal is made, and the ceremony is not named |

## Who closes a session

The rule is written already. jgwill/miadi-orchestration-kit#175 holds it as CW1 to CW7, for the circle of Episode 583. In short: an ending is decided by the owner, by a seat that applies the owner's standing rule, or by an agent that follows a decision model. It is done one session at a time, never in the middle of a reply, with its record kept. This page adds what a place in a ceremony changes.

| code | rule |
|---|---|
| C1 | **Returned comes before closed.** A session says that its work is back in the circle. That is the best sign that its work is complete, and it is written by the one who did it |
| C2 | **An ending is not a return.** A session that stops becomes `Suspended`. Only the session, or the person, says `Returned` |
| C3 | **A place is closed by whoever holds the ceremony,** or by the rule they gave. Closing the session does not close its place |
| C4 | **A companion rests and is not completed.** Its work is to be there |
| C5 | **The record names who decided, and through what:** a person, a standing rule with who gave it, or a model with its run |

The real cases of the same two days, for the completion model that CW1 asks for. That model is not drawn here.

| code | case | what the facts say | the ending they lead to |
|---|---|---|---|
| K1 | a worker's place is `Returned` for two days, and a restart of the computer brought the session back. Its inventory record still says `in_progress` | complete, nobody waits | rest, by the standing rule or the model |
| K2 | an account reached its limit, and another session went on with the work | the work moved. The first one is not complete | rest. Its place names the one that goes on |
| K3 | a companion with no message for days | it waits, as it should | rest after the owner's seven days, with the line that wakes it |
| K4 | a trial in an invented episode | its lab is finished | close, with no ceremony |
| K5 | a coordinating session whose workers have all returned | the person still speaks with it | none |
| K6 | a session whose changes are merged and whose documents are not | one named part is open | none |

## What a person always decides

- **D1.** Who sits in a circle, and to whom a ceremony is open. A place in a ceremony changes neither.
- **D2.** The first place of somebody's session in a ceremony held with other people. The person who holds it decides.
- **D3.** Whose voice a session carries, when it is not its own.
- **D4.** Opening a ceremony that other people join, and closing one.
- **D5.** The standing rules and the bars.
- **D6.** Taking back a place or an ending, at any time and with no reason to give.
- **D7.** The six categories of Episode 564: a deletion, a credential, a new name, money, somebody else's repository, an outside audience.

## What waits for an answer

- Q2 and Q3 of Episode 583: the ceremonial agent's identity, and whether a place known by a fact needs a yes.
- Where a proposal is shown. Proposed: in the companion's next message, and nowhere else at first.

## Path, once it is agreed

1. A brief names its ceremony in one line, and `mct new --ceremony` reads it. P2, P3 and P4 then need nothing more.
2. A command lists the sessions of a day that have no place, with their proposals. It writes nothing.
3. A yes writes the place, with `origin: "routed"` and the run it answers.
4. The completion model is drawn from K1 to K6 and CW1 to CW7.
