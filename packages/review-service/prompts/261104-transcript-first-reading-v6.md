# V6 — source-first reading, exact editorial import, and accountable review history

Ref: jgwill/Miadi#925. Builds on the research-inquiry V4 and reference/approval V5
prompts. This is an implementation request for v0, not a claim about deployed
capabilities. Preserve the fixes in `lib/workflow.ts` (`ownerName`,
`ensureWorkflowSchema`) and existing editor permissions (#818/#885).

## Result and ownership

A creator releases one screenwalk and approves one bounded processing grant.
They later read the exact transcript, grounded review, academic survey and
generated reflective synthesis, inspect what was added and make the meaningful
editorial/publication decision. Story judges creative usefulness; Evaluation
judges source/citation and operational checks separately. Neither substitutes
for the other. No generic statement of Indigenous cultural approval is generated.

Factory implementation: `packages/connector/src/reading/`, tools
`request_screenwalk_reading` and `request_reading_import`, worker
`packages/connector/scripts/reading.mjs`. These reuse the connector's existing
signed-in approval and factory run queue. Do not add a rival task store, new
agent-launch webhook, always-on daemon, provider SDK or Gemini fallback here.
Existing signed `review.workflow_requested` catalog/routing and
`review.ready_for_diver` stay intact for their present purposes.

## A. First-class private source bundles BEFORE a review exists

Add authenticated source bundle/part APIs and database tables independent of
`reviews.id`. Bind ownership and access to the existing editor identity and
explicit grants; a shared bearer API credential alone does not establish a
human's editorial consent. Start with an explicit owner-mapping service contract
and fail closed if the review identity cannot be matched to the connector person.

Store immutable original UTF-8 text and timing, plus separate optional normalized
text, with bundle id, part id, canonical video id, media hash if known, channel
(`video`/`commentary`), kind (`captions`/`verbatim_transcript`/`summary`/`dialogue`),
language, caption kind, locator, provider/method/settings, original hash,
normalized hash, timestamp granularity, fetched/stored times, rights evidence,
consent scope, actor, speaker verification and alignment status. Unknown stays
unknown. Summary cannot satisfy transcript-first. An author-supplied dialogue
preserves exact text and tool/date attribution as a separate contribution.

Return exact bytes and provenance to authorized owners/operators, including
after multiple review versions. Keep raw and normalized content separate.
Unique source/media/provider/settings keys and durable idempotency prevent
duplicate capture charges/storage. Return a conflict if a key is reused with
different content. Do not make a source public when merely linking its id to a
review or showing a draft. Require explicit source-sharing authority. Do not
backfill or replace the named real review's transcript during this implementation.

Retain the existing provided `POST /api/reviews/:id/transcript` and its behavior
for compatibility; never call its generation-on-empty branch from this workflow.
The connector's exact pre-review source record is authoritative until a verified
projection is read back. Legacy `reviews.transcript` must not silently replace
that original. Document migration and privacy explicitly.

## B. Negotiate a real atomic import extension

Add authenticated `GET /api/reviews/capabilities`. Advertise these values only
after their full transactional guarantees and tests exist:

```json
{
  "conditional_import": "sha256-cas-v1",
  "idempotency": "durable-transactional-v1",
  "publication": "explicit"
}
```

Extend the existing `POST /api/reviews/import`, preserving legacy callers. For
`contract:"sha256-cas-v1"`, require this request plus `Idempotency-Key`:

```json
{
  "contract": "sha256-cas-v1",
  "url": "https://youtu.be/VIDEO_ID",
  "review_id": "EXACT_UUID_OR_NULL",
  "expected_version": 0,
  "expected_sha256": "SHA256_OF_EXACT_BASE_UTF8_OR_EMPTY_STRING",
  "markdown": "EXACT_APPROVED_MARKDOWN",
  "sha256": "SHA256_OF_EXACT_CANDIDATE_UTF8",
  "public_release": true
}
```

Within ONE database transaction:

1. Bind request identity/authorization and idempotency key; record a digest of
   the entire exact operation. A replay returns the original id/version/outcome
   even after a response is lost. A key reused for different content returns 409.
2. Serialize by canonical video, including the no-existing-row case (advisory
   transaction lock or unique source identity constraint). Lock the explicitly
   named review row when one is supplied. Do not select a different row by video.
3. Compare latest version AND SHA256 of exact stored UTF-8 Markdown with the
   expected base. Expected version 0 requires that no review exists for that
   video. Refuse ambiguity, stale base, mismatch or concurrent creation with
   409/412 and no new version. Do not rely on an earlier client-side GET.
4. Check candidate SHA256, explicit public release/editorial authority, and
   request size. Preserve all original bytes, CRLF, trailing spaces and comments.
   Insert one immutable new version. Carry forward the base structured claims
   and source-bundle/provenance links; do not replace structured aspects/results
   with empty arrays as current manual import does. Keep enrichment data separate.
5. Update latest-version pointer and store the completed operation outcome in
   that same transaction. Return `{id,version,sha256,bytes}`. Atomic rollback on
   any failure. Enforce unique `(review_id,version)` and operation keys.

Pinned JSON and raw reads must return the exact requested version or 404, never
silently select latest for an invalid/missing version. Exact JSON/raw Markdown
must match. The factory verifies id, video, version, bytes and hash after import.
Return a usable idempotency receipt lookup for recovery without another write.

## C. One release, one scoped decision, one final editorial decision

Add a source intake surface with a YouTube URL and explicit readiness. Registering
`uploading` or `withheld` never starts processing. Release is a distinct owner
action; preserve the source id on transitions. Present the bounded grant in an
unfold before confirmation: kind (research-inquiry or UI screenwalk), language,
source/media rights, providers, external/media permissions, field depth/length,
total cost ceiling. Default cost is zero. Local/free means a verified capability,
not merely the presence of an agent CLI. A paid alternative requires a separate
budget decision and may not be selected as a retry. Do not add a recurring charge.

Use the existing connector `request_screenwalk_reading` approved run, preserving
the person's identity. A server-to-server call must not invent a person from a
writer token. Return the existing approval card rather than a second actionable
decision UI. After approval, show real stage receipts; do not infer completion
from an approved request, uploaded video or idle agent. Refresh status through
existing read tools, not a parallel state machine. Free-text approval changes
remain outstanding until represented in the typed scope.

Show stages: registered/released, transcript acquiring/stored, V1, academic
survey, reflective draft, awaiting editorial decision, imported/declined. Surface
blocked_transcript, blocked_permission, blocked_citations and failed_retryable
with an actionable next step. Resume by operation key. Allow a separately
approved candidate revision naming `revision_of`; never mutate prior candidates.

Preview Source + Transcript, immutable V1/V2/V3 candidates, and Sources/Provenance.
Academic Fields appears immediately after Summary. Unknown timestamp/speaker or
visual verification must be visible. V3 is labelled AI-generated; the supplied
author dialogue is separate and exact. Bibliographic retrieval does not claim a
whole book was read. Render hypotheses, proposed methods and contradictions as
proposals. Display the actual insertion/semantic diff, retained base checks,
candidate bytes/hash and citation retrieval evidence before the final decision.

Final confirm calls `request_reading_import` with the exact staged candidate
hash, base version/hash and `public_release:true`. State plainly that import is
public release under this service's current model. If private import/publication
separation is later built, negotiate a new capability rather than reinterpret
this flag. Decline leaves all candidates and V1/V2/V3 intact. Chronicle placement,
Deep Diver, public source sharing and culturally sensitive reuse remain distinct
actions with their existing approval doors. Saving a review kind triggers none.

Use existing UI components/tokens, Miadi gold action accent, state glyphs,
accessible icon actions, unfold/confirm pattern, and 34px minimum touch targets.
No emoji controls. Verify keyboard, reduced motion, contrast, 400px and 1280px
layouts; preserve dark/light theme behavior. Run the project's UI review gate
and save the screenshots/reviewer findings in v0's delivery report.

## D. Required tests and return evidence

Test source creation before review, exact raw/normalized/timed content read-back,
ownership/reader denial, two unsynchronized channels, no transcript from summary,
no generation before durable transcript, zero budget/401/403/unavailable provider,
same video concurrent release and different URL forms, process restart and lost
response, stale base, new-review creation races, duplicate/conflicting idempotency
keys, malformed input, Unicode/CRLF/fences/trailing spaces, preserved structured
claims and pinned-version 404. Test no implicit publication, source sharing,
Deep Diver or Chronicle. Use a synthetic source for writes.

Read-only regression target: video `uqqTMx47SbY`, review
`2df86bf3-1bfc-44e9-a505-b4321a146498`, existing V1/V2/V3. DO NOT regenerate,
replace, attach a transcript, publish a version or route that example. Return
files/migrations, test evidence, authenticated capability/read-back receipts,
screenshots, remaining gaps, and creator usefulness separately from test success.
