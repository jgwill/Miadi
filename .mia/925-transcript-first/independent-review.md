# Independent review — Miadi #925

Verdict: PASS for the bounded connector implementation after the fixes reviewed below. No remaining P1/P2 code finding was identified in this final pass. This verdict does not establish a working live transcript/model provider, a negotiated remote atomic import contract, deployment, or the creator's assessment of the resulting reading.

Scope: read-only independent review on `feat/925-transcript-first-reading`. I read the complete approved brief `/srv/miadi/factory/briefs/brief-261104-e85ef13a412797a5.md`, issue #925 and its comment. I sent independent acceptance criteria before opening the implementation or the implementer's prediction. No live connector ledger or reference review was mutated. I made no repository edits, commits, pushes, deployments or external messages. All reviewer writes were isolated test fixtures and this report under `/tmp`.

## Independent acceptance criteria

1. Registration/uploading/withholding cannot execute processing; explicit release plus a bounded approved grant permits one resumable workflow.
2. Exact authorized transcript text/timing, source identity and provenance must be durable before generation. Missing rights, access, provider or budget fails closed without invented transcript or paid fallback.
3. Duplicate triggers, concurrent workers, a real process crash and lost responses preserve completed work and operation keys without duplicate spend/import.
4. Original Markdown and immutable V1/V2/V3 survive enrichment. Academic survey follows Summary; retrieved citations, source evidence and interpretation are distinguished. Generated voices are labelled; supplied dialogue remains exact and attributed.
5. Exact candidate/base approval, an actual atomic remote contract, and exact pinned read-back gate import. Publication, source sharing, Chronicle and Deep Diver do not inherit processing approval.
6. Real connector/review contracts are reused. Missing live capabilities are reported as blockers. V0-owned app code is untouched; required changes are a versioned owner prompt.
7. Test evidence and production evidence remain separate, as do operational correctness and creator usefulness.

## Findings fixed during review

| Priority | Finding and reproducible evidence | Final resolution |
| --- | --- | --- |
| P1 | A separately approved budget object missing its numeric ceiling still permitted a $1 transcript reservation and acquisition under a $5 scope because `undefined < 5` was false. | `reading/workflow.ts` strictly validates finite budget, source, owner and provider binding. Budget regressions pass. |
| P1 | Two dead-lock recoverers could both inspect a stale PID and the second rename could move the first recoverer's new active lock. | Lock acquisition/recovery is serialized with a separate acquisition mutex; no timer-based stealing. A crash during acquisition fails closed for operator inspection. All revisions/imports share the owner/video lock. |
| P1 | Unrelated read-tier users received raw nested transcript/draft artifacts through connector records; a later pass also reproduced leakage through completion summaries and HTTP `/records/:id`. | Shared `reading/privacy.ts` owner/operator policy protects receipt/run/import/completion records. `tools.ts` filters visibility before mission-result rehydration; `approve.ts:816` protects HTTP records. Independent final probes pass on all these paths. |
| P1 | A whitespace-only citation excerpt normalized to an empty string, which matched even an empty fetched document. | Citation verification requires meaningful source and excerpt text before matching. Dishonest/empty excerpt regressions pass. |
| P2 | A source initially registered as uploading could not transition its stored readiness while retaining its id. | Explicit owner readiness transitions append and fold through `records.ts`; release/withhold tool lifecycle passes. |
| P2 | Immutable bad/stale candidates originally had no supported repair path; new transcripts could inherit claims from an older transcript. | Explicit approved `revision_of` lineage creates an immutable successor, with new operation keys. Transcript/V1 reuse is gated; a fresh transcript requires freshly grounded V1. |
| P2 | An unclosed Markdown fence could hide the new survey inside code despite byte preservation. | The Markdown structure check blocks unclosed fences. |
| P2 | Withdrawal during survey generation still permitted later citation/V2 work; supplied companion support was initially library-only. | Source release is checked before citations/V2/V3/import. Approved typed companion text now travels from the connector request into the worker and is bound to approval. |
| P2 | Stage attempt/timing receipts and uncertain import failures were incomplete. | Completion uses the active attempt/start timestamp; import failures are recorded durably and replay the identical operation key. |

Relevant final files: `packages/connector/src/reading/{contract,workflow,markdown,adapters,privacy}.ts`, `src/{store,records,tools,approve}.ts`, `test/reading.test.mjs`, `test/connector.test.mjs`, `scripts/READING.md`, and `packages/review-service/prompts/261104-transcript-first-reading-v6.md`.

## Final evidence

- Reviewer ran `npm run build`: passed.
- Reviewer ran final `cd packages/connector && node test/reading.test.mjs`: **39 passed, 0 failed**, including real subprocess exit(97) after transcript storage, restart without reacquisition, stale base/exact-hash/declined import, attribution, bad citations, wrong video, budget and withdrawal cases.
- Reviewer independently exercised **11 passing privacy checks** using isolated ledger fixtures, captured connector handlers and captured HTTP route handlers. Other readers cannot retrieve staged source or completion text via list/fetch/get_run_result/mission_status/HTTP records; the owner retains access.
- Reviewer independently verified withdrawal: **0 literature requests**, no completed following stages, and a retained `citations/withheld` receipt.
- Reviewer ran the synthetic demonstration successfully with **0 external calls and $0 provider costs**. Evidence: `/tmp/miadi-925-independent-demo/a5ce6ec0-549b-43fc-99ae-953b5f9e9b3b/proof.json`; transcript, V1/V2/V3 and replayable diffs are alongside it. The final import in that demonstration is synthetic.
- Final full connector run inspected in `/tmp/miadi-925-connector-tests.log`: **237 passed, 0 failed**, after the final fixes. This run was executed by the implementer with permission for the isolated fixture subprocesses; the reviewer inspected its completed log.
- Reviewer inspected the GET-only reference regression script and `.mia/925-transcript-first/regression.json`: all three original versions have matching pinned JSON/raw Markdown, latest remains V3, the transcript endpoint is 404, and the review is unchanged during those reads. This is inspection of recorded live-read evidence, not an independent reviewer mutation or provider run.

## Operational limits and next step

- No trusted live transcript/generation adapter is configured. Real processing must remain explicitly blocked; fixture success does not establish provider availability, lawful acquisition or creative quality.
- Remote atomic import must remain blocked until an authenticated capability handshake and transactional guarantees are verified. The recorded unauthenticated 401 and reported authenticated HTTP 500 establish an unverified capability, not proof of endpoint absence.
- Exact pre-review transcripts remain private connector-ledger source parts. V0 source-bundle projection, identity mapping, remote conditional import and the integrated author UI are requested in the V6 owner prompt; they are not deployed functionality from this change.
- The protected real video/review must remain read-only. Its missing transcript was not acquired, generated or attached by this review.
- This initial slice cannot revise an already imported workflow; documentation states that limit. Citation retrieval checks an excerpt; it does not certify that the source entails every interpretation or that an entire work was read.
- Deployment was outside the reviewer scope. The implementer must independently verify any authorized connector restart before reporting production delivery.

Next action: deliver only the authorized connector update with truthful runtime/CAS status and verify the running service independently. A real source-processing pilot requires the missing verified runtime capabilities and the author's applicable source and editorial decisions. Creator usefulness remains a separate review of the staged reading.
