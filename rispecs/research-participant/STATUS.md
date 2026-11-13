# Research Participant — status

Built on 2026-11-11 on branch `feature/research-participant-976` (jgwill/Miadi#976), on host `hu`. Tested there; not deployed. The first-pass inventory of 2026-11-08 is in git history.

## Built and tested

| requirement | state | anchor | evidence |
|---|---|---|---|
| Seat on the wheel, `being: agent`, `integration_ai`, its profile and accountable person in metadata | source, tested | `lib/research-participant.ts`, `app/api/identity/seats/route.ts` | `tests/research-participant-seat.test.mjs` |
| Participation profile `external_research_contributor@1` and client profile `perplexity-research@1`, as data | source, tested | `lib/research-participant.ts` | same |
| Grant: one credential per connection, client profile, environment, audience, expiry (default and maximum 90 days) | source, tested | `lib/research-participant.ts` (`grants.json` beside the credentials), `app/api/identity/seats/[id]/grants/` | same |
| A seat's credential without a live grant, or with no active person answering for it, opens nothing | source, tested | `lib/identity.ts` `identityFromToken`, `participationOf` | same |
| A seat fails closed while the wheel is out of reach | source | `lib/identity.ts` (a seat is never kept in `lastKnown`) | read, not run |
| The ceiling: `GET /api/identity/me`, and reads the connector vouches for, nothing else; no permission, never write | source, tested | `lib/identity.ts` `seatMayPass`, `may`, `effectivePermissions`; `lib/api-access.ts` `seatTier` | same |
| The connector vouches with `MIADI_CONNECTOR_KEY` | source, tested | `lib/connector-attestation.ts`, connector `config.ts`, `miadi.ts`, `people.ts` | both suites |
| No ordinary token for a seat | source, tested | `app/api/identity/people/[id]/tokens/route.ts` | Miadi suite |
| `/me`: who-am-I says what a seat is; a person sees "Seats I answer for" and revokes a grant | source, type-checked | `app/api/identity/me/route.ts`, `app/me/page.tsx`, `components/community/seats-card.tsx` | route tested; page not walked in a browser |
| `/admin → Seats`: bring a seat in, issue and revoke grants | source, type-checked | `components/admin/seats.tsx`, `app/admin/page.tsx` | not walked in a browser |
| Seat signs in through OAuth only, for this connector as the resource | source, tested | connector `oauth.ts` | `packages/connector/test/participation.test.mjs` |
| Discovery and invocation follow the profile, minus a floor | source, tested | connector `participation.ts` `seatServer`, `SEAT_NEVER` | same |
| Audience on reads and on what a record cites | source, tested | connector `participation.ts` `Audience`, `tools.ts` `requireAdmitted`, `append` | same |
| Attribution: seat, accountable person, client profile, grant, claimed model as said | source, tested | connector `tools.ts` `actorOf`, `records.ts` `Actor` | same |
| Claim categories `source_claim`, `participant_account`, `assistant_interpretation` | source, tested | connector `records.ts` | same |
| `get_participation_context`, `begin_contribution`, `checkpoint_contribution` | source, tested | connector `tools.ts` | same |
| Private delivery, read back, receipt, idempotent, versions | source, tested | connector `contributions.ts`, `deliver_contribution` | same |
| A local agent reads and verifies a delivery; a changed file is reported | source, tested | `get_contribution` | same |
| Operation log, server-observed, per seat call | source, tested | connector `participation.ts`, `<state>/operations.jsonl` | same |
| A person's connection unchanged, apart from `get_contribution` | tested | `test/connector.test.mjs` (504 connector tests pass) | |

## Not built

| requirement | why |
|---|---|
| Telling the new accountable person when it changes | No mail is sent; the audit entry records it |
| A delivery sent in parts with an `upload_id` | v1 takes inline text, at most 2 MiB and 50 files per call |
| Moving a staged delivery to the shelf, a repository or an issue on a person's decision | No request kind for it yet; `propose_work` asks for it in words |
| Exporting the operation log through `@miadi/tracing` | The log is local JSONL; the tracing layer has no span writer to hand it to |
| `review_lookup` for a seat | Its search runs over the whole review service; `search` covers reviews for a seat, filtered to its audience |
| Seats in circles | A later decision: seating a seat would let circle-shared material reach it outside its audience |
| A fresh identity check before `deliver_contribution`, `propose_work` and `revise_pending_request` | Required by `participant-seat.spec.md`; today they use the connector's check from the last 5 minutes |
| A grant whose credential was revoked by deactivating the seat reads as revoked | Required by `participant-seat.spec.md`; today it reads as live until it expires, and opens nothing |

## Held for a person on the main system

1. Set `MIADI_CONNECTOR_KEY` (32 characters or more, the same value) in Miadi's environment and in `~/.config/miadi/connector.env`, then restart both. Without it a seat reads nothing.
2. Merge, rebuild :3335, and restart `miadi-connector.service`.
3. Bring the seat in under `/admin → Seats`, name who answers for it, and issue its first grant with the inquiries it may read.
4. Add the connector in the client with OAuth, and run acceptance checks C1 to C10 in `SPEC.md` against the live connection.

Acceptance checks C1 to C10 hold in the test suites against fakes of Miadi and the review service. C4 holds for connector calls. C8 holds within the 5-minute identity check.
