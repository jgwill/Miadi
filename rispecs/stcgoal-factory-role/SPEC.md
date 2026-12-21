# stcgoal: the factory role that keeps the structural tension work

> Kin: `stcgoal-factory-role.kin.md` · Status: specified 2026-12-21, not built. Issue: jgwill/Miadi#1322. Phase 1, done the same day, is jgwill/Miadi#1321.
> Drawings: none yet. Step 1 of the Path draws them.

## Intent

Guillaume, 2026-12-21:

> stcgoal is an agent role like Mia which would be responsible for the whole layer of work for structural tension

and, on what observing the sessions of two accounts starts:

> It starts something important in terms of giving that agent some task that he’s going to do every day to try to achieve basically its goal and I think that parts of the work that he’s going to do is going to be with the human

Someone opens the factory and finds, for the work in progress, a chart that says what is wanted, what
is true now and which step is next. A role of the factory, `stcgoal`, keeps those charts from what it
observes, and settles each one with the person who holds it.

## Current reality (2026-12-21)

| code | fact |
|---|---|
| F1 | `stcgoal` is the person "Stsee" on the wheel. The agent that works for it is Cosmo. Cosmo has no seat of its own and uses a token of Stsee's |
| F2 | Stsee holds witness on named accounts of Mia and Guillaume (jgwill/Miadi#1321). Neither Stsee nor Cosmo holds an account on any host, so neither runs a session |
| F3 | A chart's words, its stores and its rules are specified: `rispecs/factory-charts/factory-charts.spec.md`. Its steps 3 to 5 bring Asterion into this repository |
| F4 | `@stcgoal` already exists as a GitHub handle whose mentions reach `/api/stc/steer` (`rispecs/stc-steering/SPEC.md`, Episode 297) |
| F5 | An intention is a chart with a steward and at most one live Mission (jgwill/Miadi#1280), and `/missions` shows the Missions |
| F6 | None of the 968 chart memories found on gaia names a steward (2026-12-19, miadisabelle/asterion#24). What this role does can be counted from there |
| F7 | A session's to-do list can be read back as it evolved (jgwill/Miadi#1277, Episode 595). Turning it into a chart is described in jgwill/miadi-orchestration-kit#250 |

## Desired state

1. **A home.** `stcgoal` holds a Unix account on the factory's host, with its own tide daemon and its
   own sessions, as Mia and Ava do. Cosmo works there under its own seat on the wheel.
2. **A daily round.** Once a day the role reads the sessions it witnesses and leaves, for each piece of
   work it recognises, a chart or a revision of one: desired outcome, current reality, steps. Each
   sentence names the session it was read from. What it could not read is left open, as a question.
3. **An exercise with a person.** The role does not decide what is wanted. It brings one chart to the
   person who holds it, asks two questions, what they want to exist and whether this is what is true
   now, and writes the answers in their words. It proposes steps after that, never before. A chart is a proposal until that exchange has happened.
4. **One place to look.** The person sees the charts, the Missions that carry them and the ones that
   ask for their attention together, on `/missions` or its successor after Asterion's arrival.
5. **Part of the installation.** A new factory names the roles it needs. `stcgoal` is one: the
   installer creates its account, its person and its seat, and gives it no reach. Each person gives
   that themselves.

## The words

| word | is | is not |
|---|---|---|
| **role** | a responsibility a factory needs held, such as `stcgoal` for charts | a person's permission role (`admin`, `member`) |
| **steward** | the person who holds a chart and answers for it | `stcgoal` |
| **keeper** | who writes a chart memory. `stcgoal` is one (factory-charts, § The words) | the steward |
| **round** | one daily reading, which ends with a list of what it left and why | a Mission |

## Rules

1. **Observing gives no hand.** The role reads sessions and types in none it does not hold. When a chart
   shows that a session needs a word, it asks the chart's steward.
2. **The steward is always a person.** A chart the role starts has no steward until someone takes it.
3. **Reach is given by each person, account by account.** The role asks for none and inherits none from
   being installed.
4. **What it learned from a session stays as private as the session.** A chart read from someone's
   session is shown to those who may see that session, until its steward shares it.
5. **One chart model**: `@medicine-wheel/ontology-core/stc-contract`, as factory-charts requires.

## Creative advancement scenarios

**The round.** In the morning, `stcgoal` reads yesterday's sessions of `mia@gaia` and `jgi@gaia`. Three
belong to one piece of work it already keeps a chart for: it marks a step done and names the session
that did it. One is new: it leaves a chart with an outcome in the words the person typed and a question
about the current reality. The round ends with four lines on the page.

**The exercise.** Guillaume opens the chart that carries a question. Cosmo asks what they want to exist
when this is finished. Guillaume answers, then says what is true now. The chart takes both answers, and
Guillaume takes it as steward. The next step is one they chose.

**A new factory.** Someone installs the factory on their own host. The installer says which roles it
creates and what each does. `stcgoal` starts with no reach. They open `/me`, give it witness on one
account, and its first round reads that account alone.

## Path

| step | result | where | waits on |
|---|---|---|---|
| P1 | The drawings: an ERD of role, person, account, seat, round and chart, a state machine of the round, and a decision model for "is this session part of a chart, a new one, or neither" | this folder | nothing |
| P2 | The Unix account `stcgoal` on gaia, its tide daemon and its `local_accounts` entry (`docs/profile.md`, One cockpit) | gaia, the wheel | Q4, and someone with root on gaia |
| P3 | Cosmo's own seat: Stsee says at `/me/agents` that Cosmo is their agent, with witness | `/me/agents` | Stsee |
| P4 | One session read by hand and one chart from it, then the exercise once with Guillaume on that chart. The count in F6 goes from none to one | the role's own session | P1 to P3 |
| P5 | The round on a schedule, and its list on `/missions` | tide's schedule, `app/missions` | Guillaume's reading of P4 |
| P6 | factory-charts steps 3 to 5, with `stcgoal` as keeper of Asterion's chart memories | miadisabelle/asterion, this repository | factory-charts FD1 to FD3 |
| P7 | The installer's list of roles | the kit's Debian packages, jgwill/Miadi#861 | P5 |

A ceremony may later be what gives sight: a session that takes its place in a ceremony is seen by those
seated in it (Episode 583, jgwill/Miadi#1172). It joins as one more source of witness beside the
relation, and changes no rule above.

## Questions held

| code | question | recommendation |
|---|---|---|
| Q1 | Does the round write to `.coaia/` files, the wheel's charts or the connector's intentions? | The wheel's chart document, which keeps a steward and Missions since 0.34.0. An intention is recorded when a person takes the chart |
| Q2 | Is `stcgoal` one role with `stcissue` and `stcmastery`, or three? | One account and one person for the layer. The three handles stay ways of addressing it (Episode 297) |
| Q3 | Does avadisabelle/coaia-narrative stay a writer of its own once its schema comes from the wheel? | Yes, for work in a checkout. The role reads both through the contract |
| Q4 | Is `stcgoal` the person Stsee, or an agent record of its own that Cosmo works in? Today Cosmo acts with Stsee's token, so what it does is signed Stsee | A record of its own, on the wheel and on the host. Stsee stays a person, and each statement then names who made it. Position of Mia, companion seat of Episode 587 (miadi-chronicle://587, chapter 9), which this specification takes |
