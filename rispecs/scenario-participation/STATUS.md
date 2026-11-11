# Scenario participation — status

Specified on 2026-11-11. Nothing is implemented in the platform. The only running form is the Episode 567 pilot: a data file, a generator and a verifier in the episode's vessel. The inventory was first read from source at `355f0d50`, and read again for P2.3 at `a398b42a` on 2026-11-11. "Source" means the code exists and was read. It does not say it is deployed. What each relative shares with this specification, and where they part, is in `scenario-participation.kin.md`, Walks beside (W1 to W7).

## Inventory

| requirement | state | anchor |
|---|---|---|
| Roles for people, including agent roles | source | `@medicine-wheel/community-identity` 0.27.10 `ROLES` (8 roles), `AI_ROLES` (`companion_ai`, `integration_ai`) |
| Additional permissions for one person | source | `lib/community/permissions.ts`, `may()` in `lib/identity.ts` |
| A permission for each kind an episode holds | source | `lib/chronicle-holdings.ts`, `EPISODE_HOLDINGS` in `@miadi/episodic-memory-schema` |
| An episode's main circle with members | source | `lib/episode-main-circle.ts`, `EPISODE_ROLES` is `["main"]` |
| One author's text for one episode, revision by revision | source, stored by the app | `packages/authors-desk` 0.5.0 holds no storage. `app/ncp/desk/lib/desk-store.ts` keeps one file per author, `<episode>/desk/<key>.desk.json`, and runs `validateDeskChange` before each write. Only the person writes their desk. Any account with the reader tier reads it (`deskCaller` in `app/ncp/desk/lib/caller.ts`) |
| Material shared with a circle or one person, each share recorded | source | Shelf sharing, jgwill/Miadi#1005: `shareResearchArtefact` in `@miadi/inquiry-weave` records each share and each withdrawal in the folder's `.weave.yaml`. `shelfAccess` in `@miadi/connector` admits the owner, a person it is shared with, a member of a circle it is shared with (circles read on every read), and Miadi's write tier |
| A circle for one group inside an episode | source | `Circle` in `@medicine-wheel/community-identity` 0.27.10: `episode_path` set and `episode_role` absent is "one circle among others" in that episode. No upstream change |
| An agent seat with a grant, an audience and an accountable person | specification only | `rispecs/research-participant/`, jgwill/Miadi#976 |
| A scenario record | missing | The 12 files in `app` and `lib` that use the word were read for P2.3. None holds people, a placement or a route. The senses they use are in the kin file, W7 |
| Placement and acceptance | missing | Nearest record: a shelf share (who, whom, when, withdrawn). It has no acceptance by the person it reaches |
| A participation profile for a human | missing | #976 defines one profile, `external_research_contributor`, for a seat. Its type is also named `ParticipationProfile` |
| A route readable only by its owner | missing | A desk is written by its person only and read by every reader tier. `shelfAccess` admits Miadi's write tier to every folder |
| Correction and contradiction records | missing | Append-only revisions for one author: `validateDeskChange` (`revision_overwritten`, `revision_removed`). The wampum commitment log replaces its note and keeps no history |
| A return and a synthesis | missing | `NarrativeAnchor.readings` in `@miadi/wampum-narrative-engine` holds several readings with no canonical one, for one anchor. It cites no steps |
| A reading route that serves each viewer only what they may read | missing | the generator in the pilot: `pilot/build.mjs` in the Episode 567 vessel. `manuscript(desk)` reads one author's staged words in order |
| Voice validated against the author's kind | missing | Nearest rules: `agent_text_as_author_text` in the desk validator, `mayGenerateInto` in the wampum registry, `refusedAsNotThePage` in `app/explorer/lib/access.ts` |
| An address for a scenario or a step | missing | `packages/reference-ui`. A shelf folder has none either: `inquiry-artefact:<name>` is read by the share door and the connector, not by `@miadi/inquiry-weave/references`, so the desk's `parseCitationAddress` refuses it |

## What the Episode 567 pilot showed

- Twenty steps in three lanes (shared, one participant, another participant) hold together as one data file, and a script writes a linear narrative and an optional picture from it.
- A verifier (59 checks at its last run on 2026-11-11) keeps ids unique, references resolved, every person's slot empty of words written for them, and the generated files equal to the data. Copies broken on purpose fail the checks that guard what was broken: 4 of 47 in a first run, 6 of 59 in a second.
- Privacy held because the author opened nothing. No rule enforced it.
- Not tested: any real participant, any placement, any correction by someone other than the pilot's author.

## Intentionally excluded

Publishing a review, importing one, requesting a Deep Diver run, contacting a person, issuing a token, changing a role, and starting a mission.

## Plan for phase 2 (proposed)

Phase 2 produces a library with tests and no storage, no route and no page. Each step says when it ends and what needs a person.

| step | what | ends when | needs a person |
|---|---|---|---|
| P2.1 | Settle the name, whether the library is a new package or an extension of `@miadi/authors-desk`, and the starting profiles | the choices are written in `SPEC.md` Decisions with the person's words | Guillaume |
| P2.2 | Open the tracking issue in jgwill/Miadi with the five sections of the structural issue pattern. It names this folder, #976, #830, #867 and the Episode 567 pilot | the issue number stands on the Tracking line here, and later commits cite it | an outward act: the person's word |
| P2.3 | Read before building: the 12 "scenario" files, `packages/authors-desk` (`src/desk.ts`, `src/validate.ts`), `@miadi/wampum-narrative-engine`, `rispecs/governance/` | the inventory rows and the walks-beside list are updated from what was read, and each overlap is named. No code | no |
| P2.4 | Write the library: types and validators for scenario, placement, profile, step, correction and return, a `readableBy(viewer)` filter, the voice rule and the linear narrative builder ported from the pilot | tests for C1 to C10, P1, P2 and R1 to R3 pass without a server, and `miadi-package-truth` was followed | no |
| P2.5 | Make the pilot the first fixture: map `nodes.json` to steps with route keys, add a synthetic third participant and an assistant seat | C9 and R3 pass: the reading of the original two routes equals the pilot's `linear-narrative.md` | no |
| P2.6 | Add the reserved permission to place people to the catalog in `lib/community/permissions.ts`. No door yet | the admin page lists it as reserved | no |
| P2.7 | Write the phase 3 specification: storage, the placement door, the offer on the participant's own page, and the reading route, screen-reader first | it is committed and recorded in the episode | no |

P2.3 was done on 2026-11-11: the rows above and the kin file's Walks beside were read from source at `a398b42a`. P2.1 is prepared: `SPEC.md`, "Proposals for P2.1", holds name candidates, the package recommendation, three starting profiles and the sharing path. They are not decisions until Guillaume's words are written in Decisions.

Not in phase 2: storage, doors, any page, and the placement of any real person.

## Held

The decisions in `scenario-participation.kin.md`, "Holds a decision".
