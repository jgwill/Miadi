# Status — iggy-agent-session-access

## 2026-12-06 — built (Mia, seat t8-agent-session-access-2612061630, Claude Opus 5.5)

| piece | where | evidence |
|---|---|---|
| phase 0, the Weaverbird door | PR jgwill/Miadi#1199 merged with a merge commit (`9b4d4753`) | its 8 suites on the branch merged with main: 51/51. Iggy's role is admin with `*`, which `may(identity, "weaverbird_read")` admits (`lib/weaverbird/access.ts`): no grant was needed |
| the grant kinds and their reading | `@medicine-wheel/community-identity` 0.27.24, jgwill/medicine-wheel#197: `start_sessions`, `session_witness` / `session_full` on `SERVES`; `agentSessionGrants`, `inheritedSessionCapability`, `personMayStart` | `tests/agent-sessions.test.ts` upstream |
| phase 1, the resolver | `lib/session-capability.ts` (step 5b, source `agent of`), `lib/cockpit-accounts.ts` (`inheritedSlot`, candidates, `mayStartOn`), `lib/session-reach.ts` (`servedFrom`, `viewerServed`), `lib/cockpit-viewer.ts` | `tests/agent-session-inheritance.test.mjs` |
| phase 2, start | `lib/session-gate.ts` `startGate`; `app/api/tide/teams/sessions/route.ts` GET and POST | `tests/own-account-start.test.mjs`, `tests/agent-session-inheritance.test.mjs` |
| phase 3, the choice surface | /me/agents: "What it reaches of the sessions you reach" and "Let it start sessions where you may" on the service relation (`components/community/agents.tsx`), each change on its own line before acting, one glyph per level (MonitorOff none, ScanEye witness, MonitorDot full, AppWindow starts) on the relation line and the /me row (`app/me/page.tsx`), `lib/agent-kinship.ts` `sessionsOf` / `grantsFor` | walked at 1280 and 400 on route-mocked fixtures (no token), five miadi-ui-critic passes, the last with no `breaks`; UI gate PASS `ui-gate-20261206213953-36114b`. Left at `should`: U3, U13, U24, U25, U26 (glyph spacing and wrapping on the relation line and the /me row, the glyph of "starts none") |
| phase 4, Iggy's definition | the chronicle wheel, `SERVES Iggy → Guillaume` said again through its kinship door | **not posed yet**: the ilex wheel runs 0.27.23, whose kinship door refuses the new grants; it is upgraded first (`mw-fw-upgrade.sh`) |
| phase 5, live | :3335 | **not yet**: PR #1204 stays draft until phases 3 to 5 are done |

## Corrections to the specification, and why

- **"The model has no agent relation" was wrong.** The wheel held `SERVES Iggy → Guillaume` with a grant the person chooses (`see_circles`), and its package says "With no grant nothing passes": default none by construction. The definition is that relation, not a new `AgentDefinition` record. Building a second record would have given the same fact two homes.
- **The options are grants on that relation, in `session-reach.ts`'s words**, written upstream because the wheel's kinship door validates grants against the package's schema (`.strict()`), and the wheel reads them back through `serviceGrantsOf`, which drops a kind it does not know. A Miadi-only reading could not have been written or read back.
- **The ontology's `RelationGrant` requires a `scope`.** Reach is therefore `{ kind: "session_full", scope: "all" }`, not `{ kind: "reach", capability }`: a field the ontology does not name would be stripped by `RelationGrantSchema`.
- **"Start in the person's account" was too narrow.** The New session form's team start runs in the factory's account (`mia@gaia`), where Guillaume starts through his trust in Mia, not through an account he holds. Start is now "where the person may start": their own seat or full trust (D6).
- **Which of the person's reach passes** was open. open-question `oq-20261206163531527` answered agent-answers-person-reviews, and the seat chose the sessions the person answers for. Guillaume's Amendment 1 (take 261206113411) ruled the whole trust instead (D6); the ruling is a line in `~/.miadi/decisions/open-question.jsonl`.

## What the package did not name

Surveyed on Guillaume's Amendment 2 (take 261206113614): what Iggy's cockpit refused her beyond the phases. Each was put to open-question (`~/.miadi/decisions/open-question.jsonl`).

| item | what the code did | open-question | outcome |
|---|---|---|---|
| Drafts tab 403 | named `tide_drafts_read` / `tide_drafts_write`, which she held through `*`; the cause was the factory's seat resolving to nothing (`draftReach`) | `oq-20261206164951892` agent answers | done: the refusal names the seat when the seat is the cause. With phase 1 she reads drafts at the full level |
| pane read (`tide_peek`) | `peekDenied` admits an admin; her refusal was the gate's 404 for a seat that resolved to nothing | not a question | resolved by phase 1, no change |
| Weaverbird drawing door | `weaverbird_read` admits `*` | not a question | no change |
| prepared sessions | shown only to the persons in `shown_to` and their preparer: Iggy could not see or start one prepared for Guillaume | `oq-20261206164951977` apply the record (Amendment 1) | done: `seesPrepared` shows them to an agent whose person lets it start (`on_behalf_of`) |
| team ledger | named Iggy as the one who started, not on whose behalf | `oq-20261206164952076` agent answers, person reviews | done: `on_behalf_of: { person_id, through: "agent of" }` on the line |
| draft words | author only (`isDraftAuthor`) | `oq-20261206164952034` person answers | **HELD (H2, Guillaume)**: should Iggy read the words of your drafts? |

## Held

- H1 (Guillaume): pose-on-behalf as a general rule.
- H2 (Guillaume): draft words for the author's agent.
