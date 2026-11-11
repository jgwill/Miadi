# Scenario participation

What this enables: a person with an account in the Factory is placed in a scenario under a defined role, reads the evidence the scenario shares, works a route of their own, and returns what they found to a shared synthesis. Every correction is kept and the system merges no route into another.

Tracking: none yet. The first step of phase 2 opens it (`STATUS.md`). Derived from the Episode 567 pilot, `miadi-chronicle://567/pilot-261111-two-route-screenwalk/`, delivered by the mission `work_proposal:1385128c-635c-45ee-aecc-7136cbd66da1`. The scope comes from a clarification given in the mission session on 2026-11-11 by the person who questioned it: the capability serves every user, each with a predefined set of permissions or a role, and more people than the two of the pilot will use it.

The name is provisional. See `scenario-participation.kin.md`, "Holds a decision".

## Desired Outcome

- A person who may place people puts any number of participants into a scenario. A participant is a person or an agent-held seat. Each is placed under a participation profile that fixes what they read, write and decide there.
- A scenario has one shared root: evidence every participant can read, each item with its provenance and its state (observed, unverified, blocked).
- Every participant has a route. The words of a route belong to the person who writes them and stay private until that person shares a step.
- Any participant can correct any step or contradict it. A correction is appended and the original stays readable. A contradiction is a new step that names the step it contradicts.
- A return is written by a person. It cites steps from one or more routes by id and labels each point as complementary or contradicting. The system never merges routes.
- Voices stay apart: source evidence, human teaching, agent action, companion testimony, proposal. A step always shows its voice, and an agent's action cannot carry a human's voice.
- Reading a scenario starts with a linear narrative in temporal order, with durable step ids and low visual burden. A picture of the branches is optional and is drawn from the same data.
- Adding a participant changes the scenario's membership. It changes no existing step, id or route.

## Current Reality

Verified on 2026-11-11 from source (anchors in `STATUS.md`):

- People hold one of eight roles in `@medicine-wheel/community-identity` (0.27.10): `participant`, `emerging_guide`, `ceremony_facilitator`, `firekeeper`, `story_keeper`, `admin`, `companion_ai`, `integration_ai`.
- An admin can give one person additional permissions beyond the role (`lib/community/permissions.ts`). One permission exists for each kind of thing an episode holds (jgwill/Miadi#830).
- An episode has a main circle where its people and agents meet (jgwill/Miadi#867). The only episode role is `main`.
- `@miadi/authors-desk` keeps one author's text revision by revision for one episode, with an agent's suggestion as a separate record the author decides on. It has no route, no storage and no participants.
- A seat held by an agent, with a grant bounded by audience and expiry, is specified in `rispecs/research-participant/` (jgwill/Miadi#976). Nothing of it is implemented.

What the Episode 567 pilot did: it held two people's routes in one data file, with a voice label on every step, a linear narrative generated from the file and an optional picture. Names were written into the step ids (`JR`, `CR`). Nothing enforced privacy: Jerry's route stayed untouched because the pilot's author opened nothing of his. No platform record says who was placed, who accepted, who may read which step, or who wrote a return.

Not in the platform: a scenario record, a placement, a participation profile for a human, a route readable only by its owner, a correction record, a contradiction, a return, and a reading route that serves a viewer only what the viewer may read.

## Structural Tension

Two people can already work the same evidence along separate paths if one careful author holds the file. The desired state is a platform that holds the scenario, so that any number of participants, each with their own permissions, can take part without anyone's care standing in for a rule. Each phase below resolves one part of that tension.

## Vocabulary

| term | meaning |
|---|---|
| Scenario | A bounded arrangement held by an episode: one shared root, a set of participants and their routes, and the returns |
| Participant | A person or an agent-held seat placed in a scenario |
| Participation profile | A versioned set of what a participant may do in a scenario. A profile never raises reach above what the participant's account holds |
| Placement | The act of offering a profile to a participant. It becomes active only when the participant accepts |
| Shared root | The steps every participant reads |
| Route | One participant's own sequence of steps |
| Step | One unit of a scenario with a durable id, a voice, a state, a claim category, provenance and a visibility |
| Voice | Who speaks in a step: `source-evidence`, `human-teaching`, `agent-action`, `companion-testimony` or `proposal` |
| Correction | An appended change to a step, with its author and date. The original stays |
| Contradiction | A new step that names the step it contradicts. Both stay |
| Return | A person's account of what they found, citing steps by id |
| Synthesis | A return that cites steps from at least two routes. Several can exist and none is canonical by default |

The word scenario is also used in three other places: RISE's Creative Advancement Scenario (a flow inside a spec), stateloom's scenario (a sequence that is replayed), and the numbered scenarios of the writing host (`miadi-chronicle://567`, `rispecs/writing-subdomain/`). This folder means the first sense named in the table above, and says so wherever a reader could confuse them.

## Decisions

Proposed. Guillaume decides the ones the kin file lists.

- D1 A scenario belongs to one episode. The episode is where its people already meet, and its holdings already have permissions (#830).
- D2 Participation profiles are data, versioned like the profile in `research-participant/`. The first milestone needs no change to the role list upstream: it uses the existing roles and per-person permissions.
- D3 A route is private to its owner by default. Sharing is an explicit act on one step. An agent seat's route is also readable by its accountable person.
- D4 Corrections append and contradictions are new steps. The system has no operation that overwrites or deletes a step's text.
- D5 A return is written by a person. The system offers no merge of routes, automatic or by one click.
- D6 A placement is an offer. Declining, or never accepting, leaves no route and no record beyond the offer. Placement sends nothing outside the platform. The offer appears on the person's own page.
- D7 An agent seat acts in its own name on its own route, at the request of its accountable person. It never writes a step labelled `human-teaching`.
- D8 The linear narrative is the primary rendering and is generated from the same data as any picture.
- D9 A scenario publishes nothing, imports no review, requests no Deep Diver run and contacts no one. Anything that leaves it goes through the existing request and approval path.
- D10 Step ids carry no personal name. A route gets a stable key at placement. A step is `<route key>.<n>`, and the shared root uses `root.<n>`.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A second person joins the pilot

**User Intent**: Guillaume wants Jerry to explore the same evidence as himself, along a route of Jerry's own.
**Current Reality**: A scenario holds the shared root of the two screenwalk reviews and Guillaume's route. Jerry has an account in the Factory.
**Natural Progression Steps**:
  1. A person with the placement permission offers Jerry the explorer profile. Jerry sees the offer on his own page.
  2. Jerry accepts. His route key is assigned and his route is empty.
  3. Jerry reads the shared root and writes a first step. It is private.
  4. Jerry shares one step. Guillaume's reading now includes it, in time order, with Jerry's route key and voice.
**Achieved Outcome**: Two routes exist over one root, and each person has read only what the other chose to share.
**Supporting Features**: placement, profiles, route visibility, the reading route.

**Creative Advancement Scenario**: Two routes disagree

**User Intent**: A participant finds that a claim in another participant's shared step does not hold.
**Current Reality**: A shared step from another route states a claim.
**Natural Progression Steps**:
  1. The participant writes a contradiction that names the step.
  2. Both steps remain readable, each labelled with its author and voice.
  3. A later return cites both and labels the point as contradicting.
**Achieved Outcome**: The disagreement is part of the record, and nobody's text was changed.
**Supporting Features**: contradiction steps, returns, append-only history.

**Creative Advancement Scenario**: A third participant and an agent seat

**User Intent**: A facilitator wants a third person and a research assistant in the same scenario.
**Current Reality**: Two routes exist with several shared steps and one return.
**Natural Progression Steps**:
  1. The facilitator places the third person under the observer profile and the assistant seat under the assistant profile, with its accountable person named.
  2. The third person accepts. The accountable person accepts for the seat.
  3. Existing step ids and routes are unchanged.
**Achieved Outcome**: The scenario has four participants, and every earlier id still resolves.
**Supporting Features**: placement, ids without names, seats.

## Phases

| phase | creates | file |
|---|---|---|
| 1. Shape | this specification, derived from the pilot | all files here |
| 2. Record and rules | the scenario, placement, profiles, steps, corrections, contradictions and returns as a library with tests and no storage | `scenario-placement.spec.md`, `routes-and-return.spec.md` |
| 3. Doors and reading | storage, the placement and step doors, the participant's own page, and the reading route, screen-reader first | a new spec when phase 2 has run |
| 4. A first live scenario | the Episode 567 pilot, placed by a person with two real participants | this file |
| 5. More participants and seats | a third person, an agent seat, a profile edited as data | this file |

## Acceptance checks

| | check |
|---|---|
| C1 | A participant reads the shared root, their own route and the steps others shared, and nothing else, through the reading route, search and direct fetch |
| C2 | A payload cannot place a person, change a profile or raise reach |
| C3 | A placement stays an offer until the placed person accepts. Declining leaves no route |
| C4 | A correction never changes the original text. History lists every correction with author and date |
| C5 | A contradiction names its target and both steps remain |
| C6 | A return cites at least one step by id and no merge happens by any other path |
| C7 | The linear narrative lists every step the viewer may read, once, in temporal order. A picture built from the same data lists the same ids |
| C8 | An agent cannot write a step with voice `human-teaching` |
| C9 | Adding a participant changes no existing step, id or route |
| C10 | Nothing in a scenario publishes, imports, contacts or requests a run |

## Boundaries

These specifications authorize no live role change, no permission grant, no placement of a real person and no publication. Placing a real person, naming a seat's accountable person, and deploying are done by people on the main system. A person's consent to take part is theirs to give, and the platform records it and does not infer it.

## How these files are used

| file | gives |
|---|---|
| `scenario-placement.spec.md` | the scenario, participants, profiles, placement and who may read what |
| `routes-and-return.spec.md` | steps, corrections, contradictions, returns and the reading route |
| `scenario-participation.kin.md` | who this is in relationship with, and who holds what |
| `STATUS.md` | the inventory read from source, what the Episode 567 pilot showed, and the plan for phase 2 |
