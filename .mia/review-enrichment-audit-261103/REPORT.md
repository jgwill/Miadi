# Review enrichment, Phase 1: what works, what failed, what to change

Brief: `run_request:f67fe890-0b74-42cc-a3ee-d6a678b62dac` (approved by Guillaume, 2026-11-04 01:23Z). Case: review miadi-review://8031484c-fab8-4061-8cb1-094306ad4002, screenwalk 2611031301, https://youtu.be/38rsaFfX10g. Issue: jgwill/Miadi#692.

No review version was created, nothing was published or deployed. The four versions were read from the public `/raw?v=N` and `/json?v=N` doors and copied into `fixtures/`.

## Current reality of the case

| version | model | when (UTC) | Markdown | structured data |
|---|---|---|---|---|
| v1 | gemini-3.7-flash | 11-03 23:45 | 3,956 B | 5 aspects, 3 results, core aspect |
| v2 | manual-edit | 11-03 23:52 | 4,157 B, CRLF | same as v1 (carried) |
| v3 | manual-edit | 11-04 00:40 | byte-identical to v2 (sha 2088fc…) | same as v1 |
| v4 | manual-import | 11-04 00:44 | 18,304 B | emptied: 0 aspects, 0 results, "Manually imported review." |

Correction to the brief: the author's edit and the internal-origin note landed in **v2**. v3 has the same Markdown.

v4 against v3 (`out/replace-v4-audit/report.json`): 1 of 20 paragraphs kept verbatim, the Gemini summary and all 8 aspect and result titles absent, 2 of 8 time ranges absent (142:20-144:30, 144:00-147:00), the note's wording paraphrased, structured data emptied. All earlier versions stay readable.

## Findings

### F1. "Append a version" is not "append sections"

The v4 request (`review_operation_request:c3839b78-c3b5-4be0-b476-3e408b55652a`) states the intention "Append one human-reviewable enriched Markdown version … retaining v1/v2". The service did exactly that: a new immutable version. The Markdown in it was a new document. The contract mismatch is that the only write door takes a whole review, so "enrich" can only be expressed as "replace with a text that happens to contain the old one".

### F2. Assistant execution failure

The assistant wrote v4 from v2 plus the conversation instead of from the exact live text. `miadi-review-academic-fields` §0 says "Stage every edit locally, starting from that exact Markdown. Never rebuild a review from memory." Its idempotency key names "v3" while v3 already existed (saved 00:40:58, request 00:42:53), and v4 itself says "built on Review v2". The ChatGPT path does not load the skills, so none of their rules applied.

### F3. API limitations (enforced by code, independent of any assistant)

1. `POST /api/reviews/import` has no base-version precondition. A stale base goes through (`app/lib/reviews-store.ts:216`).
2. It picks the target review by `video_id`, the most recently updated one. The connector record carries `review_id`, but `approve.ts:199` sends only `url` and `markdown`.
3. It writes an empty `data` stub, so even a perfectly additive Markdown loses aspects, results and timestamps in the structured record. The editor path (`storeEditedVersion`, `reviews-store.ts:311`) carries the previous data forward.
4. The approval page shows the first 1,200 characters (`approve.ts:305`) and the card says "Approving calls the review service once: import markdown" (`approve.ts:496`). There is no diff and no statement that the text becomes the whole latest edition.
5. The connector's tool describes `import_markdown` as "a hand-written version" (`tools.ts:1725`). It has no word for enrich or replace.
6. The Python client's `--dry-run` reports bytes and a hash, not a diff against the latest version (`miadi_review.py:252`).

### F4. What is enforced versus instructed

Enforced in code: versions are immutable, every write appends one, earlier versions stay readable, writes need the token, and connector writes need a person's approval. Only instructed in skills: start from the live text, one version per group of changes, dry run, read-back, section order, 55-word fields, sources. Nothing enforces the instructed half.

## Decision matrix

| mode | what it promises | today, by hand (editor or client) | today, through the connector | change needed |
|---|---|---|---|---|
| O1 append sections | every existing byte kept, new `##` sections at named places | works if the agent follows the skill. Editor keeps data. Client import empties data. No precondition. | unsafe: no diff, no precondition, data emptied | precondition, data carry, diff on the card |
| O2 modify named sections | only the named sections change | same as O1 | same as O1 | same as O1 |
| O3 replace expressly | a new text becomes the latest edition, losses stated | works (this is what import does) | works, but the card does not say it replaces or what is lost | the card states the losses and needs explicit mode |

Every mode stays recoverable because versions are immutable. What is missing is preview and guard, not storage.

## Local prototype (dry run, no service calls)

Files in this folder:

- `compose.py`: composer for O1, O2, O3. It takes a plan (mode, base version, base hash, named placements), writes `composed.md`, `composed.diff`, `composed.data.json` and `report.json`. It imports no network module (a test checks this).
- `plan-append-v3.json` with `additions/`: Academic Fields after Summary (5 fields, 45 to 52 words each, each with its discipline's limit), Candidate Narrative Beats (v4's beats A to D carried verbatim, marked as candidates, with "Not a ticket"), Sources last. The five citations are from memory, labelled so, not re-checked.
- `test_compose.py`: 12 tests.

Results:

| run | command | result |
|---|---|---|
| append onto v3, latest 3 (the state when v4 was drafted) | `python3 -I compose.py plan-append-v3.json --latest 3 --out out/append-v3` | exit 0, 14 of 14 checks pass |
| v4 audited as a replace of v3 | `python3 -I compose.py plan-replace-v4.json --latest 3 --out out/replace-v4-audit` | exit 1, losses listed (above) |
| same append today, latest 4 | `python3 -I compose.py plan-append-v3.json --out out/append-v3-today` | exit 2, refused: base 3 is not latest 4 |
| tests | `python3 -I test_compose.py` | 12 passed |

The append's diff (`out/append-v3/composed.diff`) has added lines only. Removing the three added spans gives back v3 byte for byte, CRLF included. The v2 note, every paragraph, all 8 time ranges, all aspect and result titles and the structured data (5 aspects, 3 results) are kept. Added text reuses only time ranges already in v3 and labels them "not checked against the video". The tests also refuse: a stale base (what v4 did), a wrong base hash, a missing anchor, a second identical append, and a replace without `confirm_replace`. Section mode changes only the named section.

## Proposed contract for a later change (not built, needs authorization)

One operation, `enrich`, beside `import_markdown`, on the connector's `request_review_operation`:

```
operation: "enrich"
review_id: <uuid>                      required, the review is addressed by id, never by video
base_version: <n>                      required
base_sha256: <hex>                     filled by the connector when it reads the base
mode: "append" | "section"             required
sections: [{ heading, after | before | at: "end", markdown }]
```

At request time the connector reads `/raw?v=base_version`, composes with the `compose.py` rules, and stores the composed text, the diff and the check report on the record. It refuses a duplicate heading, a missing anchor, or a failed check. The card shows the diff and the check summary, and states that nothing outside the named sections changes. At approval the connector re-reads `latest_version` and sends the request back for revision if it moved. After the write it reads `/raw?v=N` back, compares the sha256, and puts the result in the receipt.

`import_markdown` keeps the replace behavior, with a required `mode: "replace"` and the card listing what the new text drops (paragraphs, time ranges, data).

The review service needs one change, written as a v0 prompt because v0 deploys that app: `POST /api/reviews/import` accepts an optional `review_id` and `base_version` (409 with the latest version on a mismatch), and carries the base's `data` forward unless the mode is replace.

## Next action

A1. After the author's reading of v4 and only on his authorization: the connector `enrich` operation and the `import_markdown` card text, in this repo (connector patch release), reusing `compose.py`'s checks. The v0 prompt for the import route goes with it.

## Questions for the author after reading v4

Q1. Which text should enrichment start from: v3 with v4's sections added, v4 as it stands, or v4 with v1's Summary, Aspects and Results restored?

Q2. Which v4 sections stay (evidence contract, five-circle map, friction ledger, territories, beats, processing)?

Q3. Beats A to D: keep them in the review as candidates, move them to the Author's Desk, or drop them?

Q4. The internal note reads "type: internal which with shall be understood Semeria enhancement …". Keep it verbatim, or correct "Semeria"?

Q5. Through ChatGPT, should `enrich` be the default and replace need your explicit choice on the card?
