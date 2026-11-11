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

## Proposals for P2.1 (not decisions)

Prepared for Guillaume on 2026-11-11 from the P2.3 reading (`STATUS.md`, and Walks beside W1 to W7 in `scenario-participation.kin.md`). None of these is a decision. A choice becomes one when Guillaume's words are written under Decisions.

### Name

The word scenario already names three things: RISE's Creative Advancement Scenario, stateloom's replayed scenario, and the writing host's numbered scenarios. The episode room also labels every stateloom sequence drawing "scenario" on screen (W7), so a person, not only a reader of code, would meet two things under one word on one episode page. At `a398b42a`, workshop and cohort appear nowhere in `lib`, `app` or `packages/*/src`. Study appears there in one code comment (`app/v/asset-types.ts`) and in article prose.

| | name | why | collision it avoids | weakness |
|---|---|---|---|---|
| N1 | workshop | In a writers' workshop each person brings a piece of their own and the others answer it: routes, corrections, contradictions and returns, for any set of profiles. The mentor-led form is the research-creator path, where Guillaume authors, Jerry learns and an agent seat assists | the three senses of scenario and the on-screen label | suggests an event on one date. A workshop that runs for months is still one |
| N2 | cohort | Names the people placed together, each under a profile, and grows with them ("more than the both of us") | the three senses of scenario and the on-screen label | names the people and not the shared root, the routes or the returns. A school cohort moves at one pace, and routes here diverge |
| N3 | study | Names the whole arrangement as research: evidence, participants, routes, returns, synthesis | the three senses of scenario and the on-screen label | one letter from studio (`MIADI_STUDIO_DIR`, `@miadi/ncp-story-studio`), and "case study" suggests a single report |

Recommended: N1. The on-screen collision is the strongest reason to rename, and N1 is the only candidate that names how participants work with each other, for Jerry's path and for any other set of profiles. Under N1 the records become `Workshop` and `WorkshopProfile`. Participant, placement, route, step, correction, contradiction and return keep their names.

Keeping scenario is possible: it is Guillaume's own word, and a training scenario means what this folder means. If it is kept, a person always reads "participation scenario", and the room's label for sequence drawings stays as it is.

### A new package, not an extension of `@miadi/authors-desk`

Recommended: a new package, `@miadi/<name>` (`@miadi/workshop` under N1), with no dependency on `@miadi/authors-desk`. The reading (W1) supports it for three reasons.

1. A desk has one author by rule: `author_changed` and `decision_not_by_author` are validator errors. A scenario has many authors with different rights. Extending the desk would break that rule or put a second model in the same package.
2. `@miadi/authors-desk` is `private: true`. A library published to npm, as 62 of the 66 packages here can be, cannot depend on a private one. The one piece of code a scenario would take from the desk, address parsing, comes from `@miadi/inquiry-weave/references`, which the desk itself depends on (`src/address.ts`).
3. The rest is reused as a pattern: the pair `validateX(record)` and `validateXChange(before, after)` that a host runs before it persists, the separate record for an agent's words, and the `copied_material` error for a field that would hold a source's text.

### Starting profiles

Recommended: three profiles first, named for the research-creator path. Each keeps the rights of the profile it maps to in `scenario-placement.spec.md`, and each keeps that file's `never` list. `observer` waits for a scenario that needs it.

| profile | label | maps to | reads | writes | places | hosts a synthesis | first holder | the account it needs |
|---|---|---|---|---|---|---|---|---|
| `learner` | Research-creator learner | `explorer` | root, own route, shared steps | own route, corrections, contradictions, returns | no | no | Jerry | any account. Reach never rises above it |
| `mentor` | Mentor who authors the scenario | `facilitator` | root, own route, shared steps | root steps, own route, corrections, contradictions, returns | yes | yes | Guillaume | the reserved permission to place people (P2.6) |
| `assistant_seat` | Agent seat | `assistant_seat` | root, own seat route | own seat route | no | no | a seat with an accountable person | `integration_ai` and a #976 grant. Its accountable person accepts for it and reads its route |

- `learner` rather than `explorer`: explorer already names the explorer host and its pages (`app/explorer/`, jgwill/Miadi#966).
- `mentor` rather than `facilitator`: the scenario's circle has a facilitator seat (`facilitator_id`), and `ceremony_facilitator` is one of the eight roles. A profile with the same word would name a third thing.
- The record is a scenario profile (`ScenarioProfile`), not a participation profile: `rispecs/research-participant/` already names its seat type `ParticipationProfile`.
- A mentor does not read a learner's private route. That is D3, and the held decision on admin reading stays where the kin file puts it.

### How a scenario's material reaches its participants

Recommended: through the shelf sharing live since 2026-11-11 (jgwill/Miadi#1005), in four steps.

1. The mentor opens a circle for the scenario in its episode, with `episode_path` set and no `episode_role`. `@medicine-wheel/community-identity` 0.27.10 already reads that as "one circle among others", so nothing changes upstream. The episode's Root Circle is not used, because its members are everyone in the episode and the audience of a share has to be the scenario's participants.
2. The root's material is shelf folders the mentor owns, each shared with the scenario's circle (`POST /api/research/reports/<folder>/shares` with `{ circle_id }`). Only the owner shares or withdraws, and every share and withdrawal stays in the folder's `.weave.yaml`.
3. Accepting a placement seats the participant in the circle. Leaving or removal takes the seat away. `shelfAccess` reads the reader's circles on every read, so a participant seated after a share reads from then on and one who left stops at the next read. No share changes when membership does.
4. A reader is told how the material reached them: `access.routes` names the circle, or the person who shared it.

A share to one person (`{ person_id }`) is for material meant for one participant alone.

What does not go through the shelf:

- Route steps. A share reaches a whole folder, while a step is shared one at a time by its author (D3). `shelfAccess` also admits Miadi's write tier to every folder, and no admin reads a private route by default. Steps stay in the scenario's own record and are served by `readableBy(viewer)` (P2.4).
- A person who was offered a place and has not accepted. An offer opens no folder (D6).
- An agent seat, until its profile version adds `read_research_artifact` and `list_research_artifacts` (the #976 row in the kin file).

One thing this path still needs: a shelf folder has no address in `@miadi/inquiry-weave/references`. `inquiry-artefact:<name>` is read only by the share door and the connector, so a root step cannot yet cite a folder in the reference grammar. It belongs with the scenario and step addresses (`STATUS.md`, last inventory row).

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
