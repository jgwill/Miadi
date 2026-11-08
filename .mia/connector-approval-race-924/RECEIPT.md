# Receipt: connector 0.1.19, approval race and card token lifetime (jgwill/Miadi#924)

Mission: `work_proposal:90ec0800-7e6c-4505-b162-d4e11bb8c44e`, approved by Guillaume 2026-11-04T13:11:09Z.
Commit: `18a5dae0` on `main` (worked in worktree `fix/924-approval-race-expiry`, fast-forwarded).

## Root cause, from the ledger (`/srv/miadi/connector/ledger.jsonl`)

| request | evidence | cause |
|---|---|---|
| `review_operation_request:e9e5d389-…` | decided on the ChatGPT card at 13:08:24.032Z; the review service answered 201 and the decision record was appended at 13:09:26.142Z | `decide_request` held the host's call for the whole review create (62 s). The host gave up, the card offered Approve again, and the second call met the in-memory lock: `AlreadyDecided("A decision on this request is being recorded.")`, returned with `isError`, shown by ChatGPT as `INVALID_ARGUMENT`. The first call completed and created review `2df86bf3-…` once. |
| `review_operation_request:80335e72-…` | created 03:05:49Z, still `awaiting_approval` | The request never expired. The card's decision token did: `DECISION_TOKEN_TTL = 30 * 60`. The card showed "This card is too old" as a final failure with no path. OAuth access (8 h) and refresh (90 days) were not involved. |

## What changed (packages/connector)

- `approve.ts`: one decision per request. The same decision while one is recorded waits for it and answers with its receipt (`replayed`). The same decision after it answers with the recorded receipt. A different one is `DecisionConflict`. An approved run that calls another service is written ahead as approved and running. A run the connector lost to a restart becomes failed and re-runnable at start (`reconcileInterrupted`). One JSON journal line per step.
- `tools.ts` `decide_request` and the approval page: answer within `MIADI_CONNECTOR_DECISION_WAIT_MS` (20 s). Past it the answer is "recorded and running" (page: HTTP 202 with a refresh button). Expired and stale tokens answer with the projection and the approval page.
- `decisions.ts`: token lifetime 7 days, `MIADI_CONNECTOR_DECISION_TOKEN_TTL` (300 s to 30 days). The card follows a running decision through `get_run_result` every 3 s. After a call the host gave up on, it reads where the request stands before offering buttons again. An expired token keeps the request open and links its approval page.
- `request-state.ts`: approved with outcome `running` is stage `recording`, label "Approved, running".

## Security review of the 7-day token

The token is an HMAC over record id, person id, OAuth client id, expiry and version. Using it also needs the same person's bearer for the same client carrying `miadi:approve`, and the write tier Miadi gives that person at call time. That bearer can already call `show_decisions` for a fresh token, so a longer lifetime gives a stolen token nothing a stolen bearer does not. A decided request no longer awaits a decision, and a revision makes the token stale. The journal logs no token and no instructions; a test asserts both.

## Tests

`cd packages/connector && npm test`: 194 pass, 0 fail (184 before, 10 added).

- `#924 R1`: a held review call: card answered at the bound as recorded and running; retried click, page POST (202) and get_run_result read running; `decline` is `decision_conflict`; after release the outcome is completed with the review link; a later click is `replayed`; the review service was called once; journal phases start, running, answered_running, replay, conflict, done with status 201 and one correlation id.
- `#924 R2`: instructions never reach the journal.
- `#924 R3`: a written-ahead run found at start is failed, re-runnable, still approved; a second start changes nothing.
- `#924 R4`: token boundary (ok at 7 days, expired at 7 days + 1 s), person, client and version binding, environment bounds.
- `#924 R5`: an expired token leaves the request awaiting, names its approval page, and a fresh card decides it.
- `decisions-card.test.mjs`: the card's own script against a DOM stand-in: lost call, running decision followed to the outcome, call lost before arrival, expired token, repeated click. All four fail against the 0.1.18 card.
- Existing tests that asserted the old refusal of a repeated identical decision now assert the replay; each still asserts the run happened once.

## Deployment

- `systemctl --user restart miadi-connector` at 08:28:34 EST: journal `@miadi/connector 0.1.19 on http://127.0.0.1:3337`.
- `https://mcp.sanctuaireagentique.com/health`: `{"ok":true,"service":"@miadi/connector","version":"0.1.19"}`.
- Through the public `/mcp`: `get_capabilities` reports 0.1.19; the card resource carries the follow-up read; `get_run_result` on e9e5d389 reads completed with `review/2df86bf3-1bfc-44e9-a505-b4321a146498`, which answers HTTP 200. The completed review was not rerun.
- No interrupted run was reconciled at start.
- npm: `pnpm publish` reported `@miadi/connector@0.1.19` published; registry visibility is checked separately (it stages before it shows).

## Rollback

```bash
cd /a/src/Miadi-18
git checkout 3520eaf4 -- packages/connector
pnpm --filter @miadi/connector build
systemctl --user restart miadi-connector
curl -s http://127.0.0.1:3337/health    # version 0.1.18
git checkout HEAD -- packages/connector  # restore the tree after the service runs the old build
```

The ledger stays readable by 0.1.18. A written-ahead record reads there as "Approved, dispatching", and 7-day tokens still verify, because the expiry is inside the token. A permanent rollback is `git revert 18a5dae0`.

## Open

- The ChatGPT card smoke test needs a person's click. The safe fixture is this mission's `session_completion_proposal`: deciding it on the card exercises 0.1.19 and writes `connector.decision` lines to the journal.
- A restart in the middle of a run of an episode door or a review `new_version` leaves a failed run. Running it again could repeat what had finished. The receipt says to read first. Only a review `create` is safe to run again automatically, because the review service reuses a video's review.
- `review_operation_request:80335e72-…` still awaits a decision and duplicates the completed create. Approving it would return the existing review (`reused: true`). Declining it is Guillaume's decision.
