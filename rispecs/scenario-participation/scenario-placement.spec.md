# Scenario placement

What this enables: a person who may place people puts participants into a scenario under a profile, each participant accepts for themselves, and no one reads more than their profile and their account allow.

## Desired Outcome

A scenario knows who is in it, in which profile, since when, and who offered the place. A participant sees their own placement and what it allows. Reach in a scenario never exceeds the reach of the participant's account.

## Current Reality

A role and per-person additional permissions decide what an account may do (`@medicine-wheel/community-identity`, `lib/community/permissions.ts`, `may()` in `lib/identity.ts`). A circle has members and facilitators (`episode_role: main`). An agent-held seat with a grant is specified and not built (`research-participant/`). No record says that a person was offered a place in an arrangement of shared evidence and own routes, and no record says that the person accepted.

## Data

### Scenario

```ts
interface Scenario {
  id: string;                    // durable, never reused
  episode: string;               // the episode that holds it, as miadi-chronicle://<n>
  title: string;
  intention: string;             // the person's own words
  created_by: string;            // a person id
  created_at: string;
  root: string[];                // ids of the shared root's steps, in order
}
```

### ScenarioProfile

Versioned and held as data, so changing what a role may do is an edit and a new version. A starting set is proposed and is settled in phase 2.

```ts
interface ScenarioProfile {
  id: string;                    // "explorer", "observer", "facilitator", "assistant_seat"
  version: number;
  label: string;
  reads: ("root" | "own_route" | "shared_steps" | "own_seat_route")[];
  writes: ("own_route" | "correction_anywhere" | "contradiction_anywhere" | "return")[];
  may_place: boolean;            // offer places to others
  may_host_return: boolean;      // open a synthesis for others to cite
  never: string[];               // refused whatever else is held: publish, import a review,
                                 // request a run, contact a person, change a role, issue a token
}
```

Proposed starting profiles:

| profile | reads | writes | places | for |
|---|---|---|---|---|
| `explorer` | root, own route, shared steps | own route, corrections, contradictions, returns | no | a person working a route |
| `observer` | root, shared steps | nothing | no | a person who follows |
| `facilitator` | root, own route, shared steps | own route, root steps, corrections, contradictions, returns | yes | a person who sets the scenario up and hosts a synthesis |
| `assistant_seat` | root, own seat route | own seat route | no | an agent-held seat |

### Placement

```ts
interface Placement {
  id: string;
  scenario: string;
  participant: string;           // a person id, human or seat
  profile: { id: string; version: number };
  route_key: string | null;      // assigned on acceptance, stable, never reused, carries no name
  state: "offered" | "accepted" | "declined" | "left" | "removed";
  offered_by: string;
  offered_at: string;
  decided_at?: string;
  accountable_person?: string;   // required when the participant is a seat
}
```

## Behavior

### Placing

A person with the placement permission offers a profile to a participant. The offer holds what the profile allows, in plain words. It appears on the participant's own page. It sends nothing outside the platform unless the placing person chooses to send it, and that choice is their own act, not the platform's.

### Accepting and declining

Only the placed person accepts or declines. For a seat, its accountable person decides. Accepting assigns the route key and opens an empty route. Declining records the decision and creates no route. A person who never answers stays offered, and the offer can be withdrawn by whoever made it.

### Leaving and removal

A participant can leave. A person who may place can remove a participant. Their steps stay. A route of a participant who left stays readable by the others only for the steps that were shared.

### The ceiling

A profile lists what a participant may do in the scenario. It never adds to what the account may do. A participant whose account cannot read a source cannot read it through the scenario, and a step that cites such a source shows its address and says that the source is not readable to the viewer.

### Who may read a step

| step | who reads it |
|---|---|
| a shared root step | every participant, and anyone the episode's own audience rules admit |
| a step on a route, private | its author, and for a seat the accountable person |
| a step on a route, shared | every participant |
| a correction or contradiction | follows the visibility its author gave it |

## Permissions

| permission | holds | state |
|---|---|---|
| Place people in a scenario | the act of offering a profile | new, Miadi-only (`source: "miadi"`), reserved until a feature checks it |
| Hold a scenario in an episode | attach a scenario to an episode | proposed as an episode holding kind, so the permission for that kind comes with it (#830). Guillaume decides |
| Take part | accept a placement | none. Any account the placement names |

A permission only Miadi checks is added to the catalog in `lib/community/permissions.ts`. A change to the role list goes first to jgwill/medicine-wheel as an issue, then a published release, then a bump here. This phase needs none.

## Acceptance

C1, C2, C3, C8 and C9 of `SPEC.md` apply here. Two more:

| | check |
|---|---|
| P1 | A participant with a declined or withdrawn offer has no route, and reading the scenario shows no trace of them to anyone except the person who made the offer |
| P2 | A participant whose account cannot read a source sees the address of a citing step and no content of the source |
