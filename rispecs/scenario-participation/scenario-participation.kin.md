# Scenario participation — kin

## Came from

- The Episode 567 pilot (`miadi-chronicle://567/pilot-261111-two-route-screenwalk/`), delivered under the mission `work_proposal:1385128c-635c-45ee-aecc-7136cbd66da1`. Its data file, narrative generator, verifier and consent boundaries are what this specification was read from.
- The clarification given in the mission session on 2026-11-11, in the person's own words: "it's not just for Jerry, but it's for all of the users with predefined sets of permission or role" and "the factory needs to support putting us inside of a scenario".

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| Roles, people, credentials, circles | `@medicine-wheel/community-identity` (0.27.10 here), jgwill/medicine-wheel | A change to the role list or the credential shape goes there first: issue, publish, bump here. This work is shaped to need none in its first milestone |
| What an episode holds, and who may manage each kind | `EPISODE_HOLDINGS` in `@miadi/episodic-memory-schema`, `lib/chronicle-holdings.ts` (jgwill/Miadi#830) | A new holding kind is added in the schema, and its permission follows in `lib/community/permissions.ts` |
| The episode's main circle | `lib/episode-main-circle.ts` (jgwill/Miadi#867) | Whether a placement requires membership of the main circle is open |
| The Author's Desk | `packages/authors-desk` | Its revision-by-revision text and its separate record for an agent's suggestion are reused as a model. Read it before building anything similar |
| An agent-held seat with a grant | `rispecs/research-participant/` (jgwill/Miadi#976) | The `assistant_seat` profile depends on it. It is specified and not built |
| The connector and its tiers | `packages/connector` | A step an agent writes goes through its sign-in. On 2026-11-11 the mission session's sign-in had no contribute scope, so a seat needs one before it writes |
| The reference grammar | `packages/reference-ui` | An address for a scenario or a step is added there. Not chosen here |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| The Episode 567 pilot | `miadi-chronicle://567` | Its `nodes.json` is the first fixture. Its route ids `JR` and `CR` map to route keys without names |
| Review enrichment by several people | the `miadi-review` process, steps 2 and 3 | Editorial decisions on a V2 candidate are the kind of step a scenario would hold. The review service keeps its own gate, and a scenario publishes nothing |
| Any later episode with more than one person on shared evidence | the chronicle | A scenario that does not depend on who the participants are |

## Walks beside

- jgwill/Miadi#875, research ingestion. It owns the private-first inquiry and the intake of a research report. A scenario's root can cite what it holds and duplicates none of it.
- The mission standard and the approval path of the connector. A scenario approves nothing and starts no mission.
- `rispecs/governance/` (NCP governance layers, semantic access control): who may tell a story and who authorised it. Related to who reads which step. Not read in detail for this specification.
- `@miadi/wampum-narrative-engine`: several co-valid readings at one anchor and a renewable commitment log. Related to contradictions that both stand. Not read in detail for this specification.
- Three other meanings of the word scenario: RISE's Creative Advancement Scenario, stateloom's replayed scenario, and the numbered scenarios in `rispecs/writing-subdomain/`. They are different things. The name here may change for that reason.

## Holds a decision

- Guillaume: the name of the capability. The file names in this folder avoid it where they can, because a spec moves between folders and keeps its file name.
- Guillaume: the starting profiles, whether a scenario is an episode holding kind, who may place people, and whether an admin may read a private route (the default here is no).
- Each person placed: whether to take part, and which steps to share. The platform records this and does not infer it.
- The accountable person of an agent seat: whether it takes part.
- The Stewardship circle and the community concerned: whether and how any community-specific teaching may appear in a root or a route.
