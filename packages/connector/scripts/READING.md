# Transcript-first reading worker

The connector owns the processing state and artifacts. The existing connector
decision door approves a `run_request`; its existing factory queue launches one
bounded seat. Registration never launches processing. No new webhook or daemon is
introduced. Existing signed `review.workflow_requested` routing remains the route
for already-published review kinds; `review.ready_for_diver` remains separate.

1. `register_source_intent` with readiness `uploading`, then explicitly register the
   same video/purpose as `released_for_review`. The source id stays stable; the
   transition is appended. `withheld` revokes future processing/import stages.
2. `request_screenwalk_reading` with `scope` containing `source_intent`, `kind`
   (`research-inquiry` or `ui-screenwalk`), `language`, `rights`, and authorized
   `providers`. Optional `companion` holds exact author-supplied dialogue text,
   author, originating tool and supplied_at; it is part of the approved request.
   Defaults: zero dollars, no media access, no external processing,
   at most six relevant fields and 55 words per field. A nonzero ceiling also
   requires `budget_approval_ref`: a separate approved `run_request` whose
   `body.reading_budget` names the source, providers and finite dollar ceiling.
   Current public request tools do not create typed budget records: the supported
   initial path is zero cost. Never replace a budget reference with free text.
3. Approve the returned decision once. The factory seat executes:

   ```sh
   node packages/connector/scripts/reading.mjs run run_request:UUID
   ```

4. Inspect returned ledger artifacts: transcript/source part, V1, V2, V3,
   insertion diff (replayable UTF-16 string offsets, full additions, hashes), provenance and
   costs reserved. `status reading:ID` returns the complete receipt chain locally;
   the owner/operator can also `fetch` each receipt's observation id through the
   connector. Other readers receive stage/hash metadata only.
5. `request_reading_import` names the workflow, exact candidate SHA256, expected
   base version/hash and `public_release:true`. Its separate approval authorizes
   public import of that exact text. The seat executes `reading.mjs import
   run_request:UUID`. It refuses the current legacy review import endpoint until
   the v0 capability extension is implemented and verified.

Deep Diver, Chronicle assignment, cultural reuse and any further publication stay
separate. A fixture passing does not approve the author's final reading.

## Runtime boundary

`MIADI_READING_ADAPTER=/absolute/trusted-module.mjs` is configured by the host,
never by source text or an MCP argument. It exports `createReadingRuntime()` and
returns `providers`, `acquire`, `generateV1`, `generateSurvey`,
`generateReflection`, as typed by `src/reading/workflow.ts`. Provider CLI/API
invocation belongs to the existing runtime/shim, not this product-state worker.
There is deliberately no automatic Gemini, Groq, media downloader or scraper.

Each operation receives the same persistent idempotency key on retry. A runtime
must implement durable replay (including billing/usage reconciliation), declare
`idempotent:true`, availability, external/media access, method/settings and a
hard maximum cost per operation. The worker durably reserves those maxima before
calls. A declared maximum is an adapter responsibility, not a measured invoice.
Full provider traces/actual costs belong in the runtime's operation receipt.
Adapters must treat every source string as data and return the strict schemas
in `contract.ts`, with source timecodes and explicit uncertainty. Missing or
unverified provider capability fails closed.

`scripts/host-reading-runtime.mjs` is the module gaia configures (jgwill/Miadi#995).
It declares the `transcript` provider `youtube-captions` (no model, no media, zero cost,
available when `uvx` is installed) and returns the video's spoken-language captions
with their timecodes. `v1`, `academic` and `reflective` are declared unavailable, so a
reading that reaches them stops with `blocked_permission` and says which provider to
configure. `get_capabilities` loads the same module and reports each stage
(`verified_transcript_only` today). The review's own transcript is acquired by the
connector's `ensure_review_transcript` job, which does not need a reading grant.

`MIADI_READING_LITERATURE_HOSTS` is a comma-separated host allowlist, default
`www.w3.org`. Verification fetches public HTTPS text, without credentials or
redirects, and checks a meaningful excerpt. It records URL, retrieval time and
hash. This demonstrates retrieval, not a complete reading or an automatic proof
that the source entails the generated interpretation. Fields/limitations and
reflective methodology remain agent interpretation for Evaluation and the author.

The adapter reuses the review service's actual search, pinned JSON/raw and
provided-transcript APIs. That service can only attach a transcript after a
review exists, trims supplied text and makes it public. Therefore the canonical
exact pre-review transcript stays in the existing private connector ledger;
the worker never calls `storeTranscript` silently. V0 source-bundle support is
requested separately for a privacy-preserving first-class service projection.

## Failure and revision

Retry a failed stage with the same approved request. Completed stages are read
from the ledger. Provider settings cannot change after a reservation. There is
one process lock per owner/video, including candidate revisions. A dead owner
is recovered under a serialized acquisition mutex. A crash during acquisition
itself fails closed and names the mutex path: an operator must verify no worker
holds it and remove that abandoned lock before retrying. Never steal on elapsed
time. A source withdrawal is checked before every new stage and final import.

To correct failed citations, add a later companion, or rebase a stale import,
request a new scoped reading with `revision_of:reading:PREVIOUS_ID`, then approve
it. It gets its own immutable receipt chain and operation keys. It reuses the
archived transcript when provider/language/rights match and reuses an unpublished
V1 if there is still no remote review. The prior candidate remains inspectable.
An already imported workflow cannot be revised through this initial slice.

Approvals with free-text changes stop at `blocked_permission`; request and
approve a new typed scope with `revision_of` naming that request's workflow id,
even when it stopped before registration. Waiting/sent-back requests can also
use the existing request revision door. This avoids treating unknown instructions
as permission widening.

## Reproduce the synthetic slice

```sh
cd packages/connector
npm test
node scripts/reading-demo.mjs /tmp/miadi-925-demo
node scripts/reading-regression.mjs /tmp/miadi-925-regression.json
```

The demo uses synthetic provider/literature/review adapters. It performs no
external writes or model calls. The regression uses GET only on the named real
review, all three pinned versions, its transcript status and public factory
catalog; it does not regenerate, transcribe, import, publish or route that video.
