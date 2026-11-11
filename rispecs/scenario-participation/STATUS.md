# Scenario participation — status

Specified on 2026-11-11. Nothing is implemented in the platform. The only running form is the Episode 567 pilot: a data file, a generator and a verifier in the episode's vessel. This is the first pass of the inventory, read from source in `/a/src/Miadi-18` at `355f0d50`. "Source" means the code exists and was read. It does not say it is deployed.

## Inventory

| requirement | state | anchor |
|---|---|---|
| Roles for people, including agent roles | source | `@medicine-wheel/community-identity` 0.27.10 `ROLES` (8 roles), `AI_ROLES` (`companion_ai`, `integration_ai`) |
| Additional permissions for one person | source | `lib/community/permissions.ts`, `may()` in `lib/identity.ts` |
| A permission for each kind an episode holds | source | `lib/chronicle-holdings.ts`, `EPISODE_HOLDINGS` in `@miadi/episodic-memory-schema` |
| An episode's main circle with members | source | `lib/episode-main-circle.ts`, `EPISODE_ROLES` is `["main"]` |
| One author's text for one episode, revision by revision | source, a private library with no storage | `packages/authors-desk` 0.5.0 |
| An agent seat with a grant, an audience and an accountable person | specification only | `rispecs/research-participant/`, jgwill/Miadi#976 |
| A scenario record | missing | A search for "scenario" in `lib`, `app` and `packages` found 12 files (live story monitor, teachings, explorer, docs, workflow client). None was read for a participant-placement concept |
| Placement and acceptance | missing | |
| A participation profile for a human | missing | #976 defines one profile, for an external research contributor |
| A route readable only by its owner | missing | |
| Correction and contradiction records | missing | |
| A return and a synthesis | missing | |
| A reading route that serves each viewer only what they may read | missing | the generator in the pilot: `pilot/build.mjs` in the Episode 567 vessel |
| Voice validated against the author's kind | missing | |
| An address for a scenario or a step | missing | `packages/reference-ui` |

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

Not in phase 2: storage, doors, any page, and the placement of any real person.

## Held

The decisions in `scenario-participation.kin.md`, "Holds a decision".
