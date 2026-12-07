# Status — iggy-agent-session-access

## 2026-12-06 — built (Mia, seat t8-agent-session-access-2612061630, Claude Opus 5.5)

| piece | where | evidence |
|---|---|---|
| phase 0, the Weaverbird door | PR jgwill/Miadi#1199 merged with a merge commit (`9b4d4753`) | its 8 suites on the branch merged with main: 51/51. Iggy's role is admin with `*`, which `may(identity, "weaverbird_read")` admits (`lib/weaverbird/access.ts`): no grant was needed |
| the grant kinds and their reading | `@medicine-wheel/community-identity` 0.27.24, jgwill/medicine-wheel#197: `start_sessions`, `session_witness` / `session_full` on `SERVES`; `agentSessionGrants`, `inheritedSessionCapability`, `personMayStart` | `tests/agent-sessions.test.ts` upstream |
| phase 1, the resolver | `lib/session-capability.ts` (step 5b, source `agent of`), `lib/cockpit-accounts.ts` (`inheritedSlot`, candidates, `mayStartOn`), `lib/session-reach.ts` (`servedFrom`, `viewerServed`), `lib/cockpit-viewer.ts` | `tests/agent-session-inheritance.test.mjs` |
| phase 2, start | `lib/session-gate.ts` `startGate`; `app/api/tide/teams/sessions/route.ts` GET and POST | `tests/own-account-start.test.mjs`, `tests/agent-session-inheritance.test.mjs` |
| phase 3, the choice surface | /me/agents: "What it reaches of the sessions you reach" and "Let it start sessions where you may" on the service relation (`components/community/agents.tsx`), each change on its own line before acting, one glyph per level (MonitorOff none, ScanEye witness, MonitorDot full, AppWindow starts) on the relation line and the /me row (`app/me/page.tsx`), `lib/agent-kinship.ts` `sessionsOf` / `grantsFor` | walked at 1280 and 400 on route-mocked fixtures (no token), five miadi-ui-critic passes, the last with no `breaks`; UI gate PASS `ui-gate-20261206213953-36114b`. Left at `should`: U3, U13, U24, U25, U26 (glyph spacing and wrapping on the relation line and the /me row, the glyph of "starts none") |
| phase 4, Iggy's definition | the chronicle wheel, `SERVES Iggy → Guillaume` said again through its kinship door | posed 2026-12-06T21:41Z after the ilex wheel was upgraded to 0.27.24: grants `see_circles sits_in` (kept), `start_sessions all`, `session_full all`, said by Guillaume, read back from the wheel |
| phase 5, live | :3335 | PR jgwill/Miadi#1204 merged (`596cc44a`), live 2026-12-06T21:44Z (BUILD_ID `jFUoaJ3uKcZXOzYNS-QjA`). Iggy runs her six checks with her own token |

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
| draft words | author only (`isDraftAuthor`) | `oq-20261206164952034` person answers | Guillaume answered yes on 2026-12-07 (SPEC D9): `draftWordsReaderOf` admits the author's agent with `session_full` |

## 2026-12-07 — section B of Episode 587's routing (Mia, same seat)

Guillaume answered H1 (no: only the person poses who their agent is, SPEC D8) and H2 (yes, SPEC D9), and gave the principle for record access (SPEC D10). Each further item was put to open-question (`~/.miadi/decisions/open-question.jsonl`):

| item | open-question | outcome |
|---|---|---|
| H2, draft words for the author's agent | answered by Guillaume | done: `draftWordsReaderOf` (lib/tide-drafts.ts), `readsDraftWords` in the drafts list and words routes; `tests/tide-drafts.test.mjs` |
| jgwill/Miadi#1211: `/records/<id>` on the factory's host answered 404 | `oq-20261207180016079` agent answers | done: `app/records/[id]/route.ts` leads to the connector's record page, where the connector decides who reads |
| a record linked to an episode, for the people seated in its circles | `oq-20261207180014062` apply the record | done: `recordAccess` route `episode_circle` (packages/connector/src/record-shares.ts), the record page says which circle admitted the reader; `test/record-shares.test.mjs`, `test/connector.test.mjs` |
| every record a person made, for their agent (#1211 expectation 4) | `oq-20261207180016793` person answers | Guillaume answered yes the same day (SPEC D11): `agent_of_author` on the record page, readings included; `test/record-shares.test.mjs` |
| a listing and search of connector records (#1211 expectations 2 and 3) | `oq-20261207180016616` apply the record | left to the session Guillaume opens with Mia on jgwill/Miadi#1210 and #1211, which #1211 names |
| the Stateloom canvas beyond the tailnet (jgwill/Miadi#1196) | `oq-20261207180014680` person answers | Guillaume answered the same day (SPEC D12): never public without sign-in, beyond the tailnet only behind the factory's sign-in. Not built: the canvas (4598) points browsers at the hub on `loomino.tail3b11eb.ts.net:4599`, so a gate has to sit in front of both, carry the hub's live connection, and get a public host on the gaia tunnel. The parts are on jgwill/Miadi#1196 |

Seats and the person record, with Mia's token: Iggy was seated in Episode 587's Root Circle (`circle:1796318877213:itgzuc`). She already sat in Episode 590's (`circle:1796556941941:b1lsll`). Cosmo has no person record in the factory, so nobody was seated for him. Iggy's person record already carried the address Guillaume gave; it was compared without being printed and left as it was.

### Review of run_request:a7b1e83d-733b-4a75-93e6-e702f227982a before Guillaume approves it

Read as Mia on 2026-12-07, with observation:cf3b24cf-0e8c-495f-ae86-37b34de45e64 (the source packet it cites). Version 2, awaiting approval, session `eva8-2612071056-coordination`, provider claude, `task_type` review.

| deliverable | who does it | where it lands | what done means | clear? |
|---|---|---|---|---|
| 1 source reality: the audio master, its 17 segments, casting, spacing, rights | the session; access to the audio is Iggy's | the completion result | each fact marked verified or reported; a missing source becomes a named dependency | partly: the master lives in Iggy's workspace, which is not on gaia, and the request does not say so |
| 2 acoustic vocabulary inventory v0.1 | the session | "an authorized private root", not named | a schema, one usable entry, the glossary | the content is clear, the place is not |
| 3 cue sheet, track manifest, Iggy's video work list | the session drafts; Iggy owns the YouTube Studio work | the same unnamed root | an editable cue sheet and manifest, no claim of rendered media | the content is clear, the place is not |
| 4 coordination roles and briefings | the session assigns: Iggy production assistant, Cosmo coordinator, ChatGPT research contributor, Guillaume author and release | the completion result, with handoff notes | each dependency has one accountable next action, receipt and acknowledgment logged apart | no: Cosmo is not a person in the factory, so the follow-up of completion events has no one who can act on it |
| 5 research return B01 to B03 | Guillaume launches the branches; the session registers each report with `save_research` | research records in the connector | each report saved unchanged and read back; partial synthesis labelled partial | yes |
| 6 reproducibility: Iggy's eight Langfuse layers against jgwill/Miadi#1206 | the session | the completion result | the comparison and trace scenario 1 recorded, nothing changed in the prompt registry | yes |
| 7 the coordination index | the session | the completion result of this run_request (`get_run_result`) | the index lists every item above with its status and next action | yes |

Clear enough to approve with changes. What to change on the approval page first:

1. Name who follows completion events until Cosmo has a person record in the factory: Guillaume, or Episode 590's seat. Otherwise give Cosmo a person record before approving.
2. Name the private root for files: a folder in Episode 590 (miadi-chronicle://590), in `/srv/miadi/episodes`, and say that writing there is not the "episode import" the request forbids.
3. Say that the three ids the request calls circles (`954ba802…`, `f68414be…`, `65432835…`) are chats outside the factory, and that the factory circle of this work is Episode 590's Root Circle (`circle:1796556941941:b1lsll`), where Iggy and Guillaume sit.
4. Name the channel to Iggy: her mail thread with the factory and that circle.
5. Say that the audio master is in Iggy's workspace, so step 1 opens as a dependency on her, not as a search.
6. Set `task_type` on the approval page: the work makes files (schema, cue sheet, manifest), and "review" routes it as a review.

## Held

Nothing. H3 and H4 were answered on 2026-12-07 (SPEC D11, D12).
