# #925 — transcript-first reading vertical slice

Mission: `run_request:7ea3e7ed-1a78-4414-b750-dd262d720531`.
Approved brief: `/srv/miadi/factory/briefs/brief-261104-e85ef13a412797a5.md`.
Implementer/reviewer: separate GPT-6.1-Sol Codex contexts. The pre-review
prediction is committed in `7ae0429f`; independent findings were reproduced and
fixed before delivery. This report distinguishes implemented mechanics from a
live screenwalk processing result.

## Authorized and delivered

One bounded engineering mission: implement/test a runnable non-v0 vertical slice,
review it independently, and put the factory-owned connector change in production
under the approver's explicit instruction. No npm publication, v0 app change or
deployment, provider charge, Deep Diver, Chronicle mutation or retrospective
example-review edit was performed.

The connector's existing decision door and factory queue carry two typed
`run_request`s: one bounded reading, then a separate exact editorial/public import.
There is no new webhook/daemon. The existing signed review-kind route remains
unchanged; it is post-review routing, so it cannot itself archive a transcript
before a review exists. The source-release path reuses the connector's source
intent and approved-run infrastructure instead of inventing a pre-review webhook.

Transcript acquisition is an injected runtime capability. Its exact source part
(video binding, text, raw timing, language, rights, locator, caption type, provider,
fetch/store times, original/normalized hashes, speaker/sync uncertainty) is fsynced
into the EXISTING connector ledger before V1 generation. A summary/commentary
cannot satisfy video transcript-first. No empty remote transcript POST is used.
Generation, citation retrieval, V2/V3 and final import have durable receipts and
retry keys. One owner/video lock covers concurrent releases and revisions.

V1 is either generated once against that archived transcript or reused verbatim
from the existing review. V2 inserts relevant fields immediately after Summary;
V3 adds labelled generated voices, a cross-field synthesis, questions, proposed
methods, possible evidence and contradictions. Author-supplied dialogue travels in
the approved request, stays exact and separately attributed. All earlier versions
and unsuccessful candidates remain immutable; an explicit `revision_of` starts
a new candidate chain and reuses eligible transcript/V1 artifacts.

Each candidate carries replayable insertion diffs (UTF-16 string offsets),
SHA256/UTF-8 byte counts, source provenance, source-claim categories and retrieval
receipts. Public literature verification checks actual retrieved excerpts;
it does not claim a whole work was read or prove the interpretation's truth.
The final approval record contains the complete Markdown, diff and manifest.
Import requires a separate exact candidate/base/version approval including public
release, negotiated atomic server-side CAS/idempotency, and exact pinned JSON/raw
read-back. Legacy unconditional import is refused. Deep Diver, Chronicle,
source-sharing escalation and culturally sensitive reuse retain separate gates.

Private processing records and factory completion results are restricted to the
source owner and factory operators across MCP list/search/fetch, mission/result
reads, and HTTP record pages. Processing approval does not publish drafts.

## Current implementations verified before editing

| Reference | What exists now | Limit established by inspection/read-only checks |
|---|---|---|
| #847 | Source-intent/review operations; Gemini transcription script; capture-service Groq Transcriber; Hermes built-in/plugin STT boundaries and YouTube transcript script | No verified local STT or configured reading runtime. No whisper/whisper-cli/yt-dlp executable found. Ollama CLI exists, but localhost:11434 refused connection. Provider scripts/CLIs are not proof of a working transcription model or media permission. No provider invoked. |
| #692 | Academic Fields and Internal Usage skills; prior byte-preserving Python dry-run composer in `.mia/review-enrichment-audit-261103/` | Skills were manual, not this automatic pipeline. Their academic placement, attribution and preservation discipline is carried into the worker; its stricter retrieved-source gate does not accept memory-only citations. |
| #818 | Live `/api/factory/review-workflow` catalog and HMAC/freshness-checked factory routing; five kinds including research-inquiry | Already-published review/version is required by the existing event. No automatic pre-review transcript-first job existed. Existing route untouched. |
| #889 | Connector version truth, approval projection, research-inquiry routing, V4/V5 v0 prompts | Live handshake was 0.1.19. Research-inquiry workflow stops at a candidate; it did not supply automatic V1→V3 processing. |
| #816 | Live connector `review_lookup`, `review_versions`, source intents, approved create/import/new_version/store_transcript, factory approved runs | Individual operations do not make an automatic bounded reading. Transcript API attaches to an existing review, trims text, and exposes public transcript reads. Exact/private pre-review source therefore belongs in the existing connector ledger. |
| #870 | Installed `miaco decompose review --help` succeeds; source chain route exists | Speaker labels remain uncertain; decomposition is separate from this reading pipeline. Live catalog's unreleased-command note is stale; not changed in this mission. |
| #885 | Current v0 snapshot contains `ownerName()` and `ensureWorkflowSchema()` and their tests | Read-only verification of source, not a claim that every UI/editor flow is accepted by its owner. V0 app untouched. |
| Review storage | Existing immutable version table, search, pinned JSON/raw, provided transcript and Markdown import APIs | Legacy import lacks base version/hash and durable operation key. Public capability GET returned 401; host-authenticated GET returned 500 at 2026-11-04T14:14:41.487Z. Atomic import was NOT negotiated. Local snapshot has no requested extension. |

Parity decision: intentional boundary. TypeScript connector owns this product
state/authorization contract; Hermes/Python and other existing runtime shims own
provider execution. No Python parity product route was changed or duplicated.
No dependency manifests or package versions changed.

## Evidence

- Code: `packages/connector/src/reading/{contract,workflow,markdown,privacy,adapters}.ts`.
- Integration: connector `src/tools.ts`, `src/records.ts`, `src/store.ts`, `src/approve.ts`.
- Usage and provider contract: `packages/connector/scripts/READING.md`.
- Runnable worker/demo/read-only regression: `packages/connector/scripts/reading*.mjs`.
- Tests: `packages/connector/test/reading.test.mjs` and added connector integration tests.
- Reproducible synthetic sample: `synthetic/transcript.json`, `v1.md`, `v2.md`,
  `v3.md`, `diff.json`, `proof.json`, `ledger.jsonl`. Its stage ids/hashes and
  exact source receipts are present in those files. All provider/literature/review
  adapters in this sample are explicitly synthetic; external calls and costs are zero.
- Protected example: `regression.json`, GET-only, zero writes/provider calls.
- Full connector test evidence: `tests.json` and `tests.log`.
- Independent review: `independent-review.md` (final findings and resolved defects).
- V0 owner implementation prompt:
  `packages/review-service/prompts/261104-transcript-first-reading-v6.md`.

The tests include missing captions/unavailable or malformed transcripts, wrong
video/channel/language/rights, permissions/media/external processing, zero and
separately approved budgets, concurrent release, dead-lock recovery and actual
worker exit(97), durable restart/retry and lost import response, duplicate videos,
unknown/false/whitespace citations, timecode provenance, exact CRLF/fenced Markdown
and open-fence refusal, attribution, source withdrawal, private result access,
version/hash/decline refusal, 401/403/409/429/503 and pinned-read parity.

## Real source and open conditions

`uqqTMx47SbY` / `2df86bf3-1bfc-44e9-a505-b4321a146498` is still V3, last updated
2026-11-04T13:35:15.031Z. Its V1/V2/V3 exact raw/JSON hashes and sizes are in
`regression.json`. It has no stored transcript (GET transcript 404). It was not
released for processing under this engineering mission and remains untouched.

Two conditions prevent claiming a live end-to-end reading service:

1. Runtime owner: configure and demonstrate a trusted caption/supplied-transcript
   or local STT provider and the generation stages behind the existing runtime
   boundary, with persistent operation replay and actual traces/cost evidence.
   The worker reports `blocked_transcript`/`blocked_permission` until available.
   No paid fallback is offered automatically. The initial supported public grant
   is zero-cost; a typed paid-budget request UI remains future owner work.
2. V0 owner: apply V6, including atomic conditional/idempotent import and private
   source-bundle projection; prove the authenticated capability and exact
   read-back before enabling public import. Deployment of that app belongs to v0.

Next actionable step: give the V6 prompt to v0, while the runtime owner binds one
verified zero-cost transcript/generation adapter. Then release a NEW synthetic
or explicitly authorized screenwalk for the first live pipeline pilot. The
protected example needs separate explicit authorization before any alteration.

Operational success: measured tests and synthetic execution, plus connector
deployment evidence once recorded. Creative usefulness: NOT assessed by these
tests; the author decides whether the proposed reading helps the work.

This bounded engineering session should end after its implementation/deployment
receipt is submitted. Issue #925 stays open for the two live capability conditions;
the connector completion proposal asks a person to decide the session ending.

## Production delivery receipt

[PR #927](https://github.com/jgwill/Miadi/pull/927) merged at
2026-11-04T14:24:32Z as `92ffd3b0f2b84164868d8a32bfe7587038d67cc2`;
implementation `b8413caa01f48772e73716058c93d442698b8ed9`.
The workspace connector build was restarted through `miadi-connector.service`
at 14:25:20Z, process 441577. Local health was OK; an independent authenticated
public MCP handshake at 14:26:06.799Z confirmed both new tools and
`reading_workflow.contract: transcript-first-v1`, `provider_runtime: not_configured`,
and the atomic-import blocker. The package still reports 0.1.19; no npm release
was made. Artifact hashes, endpoint and compiled pre-change rollback backup are
recorded in `deployment.json`. Neither :3335 nor the v0 app was rebuilt/deployed.

The post-deployment GET-only regression at 14:26:13.524Z found the same exact
V1/V2/V3 hashes and update timestamp; transcript still 404. See
`regression-after-deployment.json`. Production delivery means the connector
mechanics are reachable; it does not mean a real screenwalk completed the pipeline.
