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
| The Author's Desk | `packages/authors-desk` | Its revision-by-revision text and its separate record for an agent's suggestion are reused as a model. Read for P2.3: W1 |
| An agent-held seat with a grant | `rispecs/research-participant/` (jgwill/Miadi#976) | The `assistant_seat` profile depends on it. It is specified and not built. Its `external_research_contributor` allowlist has no `read_research_artifact` and no `list_research_artifacts`, so a seat seated in a scenario's circle reads none of the shelf material shared there until a profile version adds them. Its type is named `ParticipationProfile`, the term this folder's vocabulary also uses |
| Shelf sharing | `shareResearchArtefact` in `packages/inquiry-weave`, `shelfAccess` in `packages/connector`, `/api/research/reports/<folder>/shares` (jgwill/Miadi#1005) | A scenario's root material reaches its participants as shelf folders shared with the scenario's circle. Only the folder's owner shares or withdraws, and the reader's circles are read on every read. The write tier reads every folder, so no route text is kept on the shelf |
| The connector and its tiers | `packages/connector` | A step an agent writes goes through its sign-in. On 2026-11-11 the mission session's sign-in had no contribute scope, so a seat needs one before it writes |
| The reference grammar | `packages/reference-ui` | An address for a scenario or a step is added there. Not chosen here |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| The Episode 567 pilot | `miadi-chronicle://567` | Its `nodes.json` is the first fixture. Its route ids `JR` and `CR` map to route keys without names |
| Review enrichment by several people | the `miadi-review` process, steps 2 and 3 | Editorial decisions on a V2 candidate are the kind of step a scenario would hold. The review service keeps its own gate, and a scenario publishes nothing |
| Any later episode with more than one person on shared evidence | the chronicle | A scenario that does not depend on who the participants are |

## Walks beside

W1 to W4 and W7 were read from source for P2.3 on 2026-11-11, at `a398b42a`. Each names what it shares with this specification and where they part.

- W1 `@miadi/authors-desk` 0.5.0 (`src/desk.ts`, `src/validate.ts`) and its host in `app/ncp/desk/`.
  - Shares: text kept revision by revision and checked between two saves by `validateDeskChange` (`revision_overwritten`, `revision_removed`, `decision_overwritten`), which is C4 and R1 for one author. An agent's words sit in their own record (`Suggestion`), and a revision that repeats them word for word is `agent_text_as_author_text`, which is the closest rule to C8. A citation holds an address and no text (`copied_material`), which is P2. A Ceremony trace is refused in the doorway (`private_trace_in_doorway`).
  - Parts: a desk has one `author`, and `author_changed` and `decision_not_by_author` are errors, so several participants do not fit in one desk. The app keeps one desk per person per episode (`<episode>/desk/person-<id>.desk.json`), writable by that person and readable by every reader tier, so it has no owner-only reading for a route (D3). The package is `private: true`. Its one runtime dependency is `@miadi/inquiry-weave`, and its `./ncp` subpath takes `@miadi/ncp-story-studio` as an optional peer.
- W2 `@miadi/wampum-narrative-engine` 0.1.1.
  - Shares: an anchor's `readings` are keyed by perspective with no `canonical` or `primary` field, the refusal to promote one reading that D5 and the synthesis rule make. Its perspective registry is open and seeded with a starting set, as D2 makes profiles data. `mayGenerateInto` refuses the `sacred` register and every consent-required position to any generator, the same shape as C8. `Custodianship` reads an absent record as absent, never as permission, as D6 records consent and does not infer it.
  - Parts: the commitment log is a status, and `callUnderReview` and `polishTheChain` drop the previous note, so it is no model for correction history (D4). `anchorsInFieldOrder` says a belt carries no order, while D8 makes a line the primary reading. The scenario's line is the time each step was written, a fact of the record, and claims no sequence of meaning. The seeded `OBSERVER` position and the proposed `observer` profile use the same word with close meanings.
- W3 `rispecs/governance/`, five layers, specification only since 2026-09-20.
  - Shares: transmission conditions say who may tell and who may listen. Relational provenance keeps permission history apart from edit history, as a placement (who offered, who accepted) is kept apart from corrections. Semantic access control refuses rather than redacts, as P2 shows a citing step's address and none of the source. Performativity and the L4 gate (`rispecs/wampum-narrative-engine/perspective-prompt-layering.spec.md`) decline before generating and record the refusal, the shape the voice rule needs.
  - Parts: governance expresses conditions and leaves enforcement to communities. A scenario's reading rule is enforced by the platform (C1). A profile is a rule about people, which semantic access control says is not enough for community knowledge, so a root step that carries such knowledge needs that layer's declaration too, and the Stewardship circle decides it. `Step.provenance` lists source addresses, while relational provenance is the chain of permission: one word, two records. Semantic access control expects revocation after sharing, and `routes-and-return.spec.md` does not yet say whether a shared step can be taken back. The linguistic frame layer has no overlap with the record.
- W4 The explorer host and the teachings door (`app/explorer/lib/access.ts`, `app/api/teachings/requests/route.ts`, jgwill/Miadi#966, Episode 573).
  - Shares: `refusedAsNotThePage` refuses a write that presents a token in a header or comes from another origin: "An answer comes from the page, under the person's own sign-in." It is the working code nearest to C2 and D7.
  - Parts: the explorer's readers are one environment list (`MIADI_EXPLORER_READERS`), not placements.
- W5 jgwill/Miadi#875, research ingestion. It owns the private-first inquiry and the intake of a research report. A scenario's root can cite what it holds and duplicates none of it.
- W6 The mission standard and the approval path of the connector. A scenario approves nothing and starts no mission.
- W7 Other meanings of the word scenario. None holds people, a placement or a route.
  - The episode room names every stateloom sequence drawing (`.sqdf.json`) "scenario" on screen (`KIND_LABEL` in `app/chronicle/components/EpisodeDiagrams.tsx`, `app/chronicle/lib/drawings.ts`). This is the sense a person meets: one episode page could show a sequence drawing and a participation scenario under the same word.
  - RISE's Creative Advancement Scenario, cited by number in code: teachings S1, S2 and S6 (`app/teachings/[episode]/[slug]/page.tsx`, `app/api/teachings/requests/route.ts`), explorer host scenarios 1 to 3 (`app/explorer/page.tsx`, `app/explorer/[slug]/page.tsx`). The numbered scenarios in `rispecs/writing-subdomain/` are the same sense.
  - Walkthroughs in the docs: `SCENARIO` in `app/docs/miadi-agent/storyweaver/_data.ts` and its page, the navigator's four scenarios (`app/docs/miadi-agent/navigator/page.tsx`), `ScenarioVote` in `app/docs/kids/coherence-scoring/page.tsx`.
  - English prose: the live story monitor's prompt (`app/api/live-story-monitor/scene/route.ts`) and two comments in `lib/workflow-client.ts`.
  - The name here may change for these reasons. Candidates are in `SPEC.md`, "Proposals for P2.1".

- W8 `rispecs/ceremony-threshold/` (jgwill/Miadi#1184), named from its side on 2026-12-03.
  - Shares: nothing moves between people unless a person makes the act. Here a step is private until its owner shares it (D3). There a session reaches another ceremony only through an intention its person lays.
  - Parts: this folder places people in a scenario an episode holds. That folder places a session among ceremonies.
  - Words: `Participation` there is the link between a session and a ceremony, and a participation profile here is what a person may do in a scenario. "Scenario" in its file 05 is one flow told from end to end.

## Holds a decision

- Guillaume: the name of the capability. The file names in this folder avoid it where they can, because a spec moves between folders and keeps its file name.
- Guillaume: the starting profiles, whether a scenario is an episode holding kind, who may place people, and whether an admin may read a private route (the default here is no).
- Each person placed: whether to take part, and which steps to share. The platform records this and does not infer it.
- The accountable person of an agent seat: whether it takes part.
- The Stewardship circle and the community concerned: whether and how any community-specific teaching may appear in a root or a route.
