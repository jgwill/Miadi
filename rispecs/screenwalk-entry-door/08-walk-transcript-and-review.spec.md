# 08 — A walk's transcript, and the registration as the review of a walk

Issue: jgwill/Miadi#1182, which continues jgwill/Miadi#1180. The codes D1 to D7 and Q1 are that issue's. D1 to D6 are the factory mail seat's decisions on Guillaume's words of 2026-12-02. D7 is the builder's choice.

## Desired outcome

A person who reads a registered walk checks each timeframe and each attribution against the words of the video, on the walk's own page, and sees where those words come from: who or what made the transcript, when, and its sha256.

The registration is where a walk is read, verified by a person and routed to sessions. It is the review of a walk.

## Current reality, measured 2026-12-02

- A registration keeps what was read in the video: segments, aspects, sources, questions, and one list of timeframes per purpose. Each item carries a verification a person sets against a transcript. A purpose segment is routed with one of five kinds: `delegated`, `circle`, `follow-up`, `review`, `work`.
- A registration stored a transcript only when a person pasted one into its page.
- The review service holds the review of a video and that review's transcript. The connector's transcript job stores it there (jgwill/Miadi#995). This host keeps the digest of what it stored, in the job's receipt in the connector's ledger. It keeps no copy of the text.
- miadi-screenwalk://2612020933 is related to miadi-review://367818bc-cc52-49c3-9ba0-4a1c99b62fbb (jgwill/Miadi#1180). That review holds a transcript of 37,757 characters. The registration stores none, so its page said "No transcript is stored".

## What is built

### The page shows the transcript its related review holds (D2, D7)

The Transcript part of `/screenwalks/<id>` reads in this order:

1. The transcript the registration stores in its own folder, when it has one. Unchanged.
2. Else the transcript of the first review its relations name (a target `miadi-review://<uuid>`) that holds one. Two reviews at most are asked.

D7: the text is read through from the review service at each reading (`GET /api/reviews/<id>/transcript`, with this host's review token, eight seconds at most). The registry keeps no copy of it. One holder, so the page cannot show a text the review no longer holds. What the page pays is one request to the review service at each reading of a walk that has a related review and no transcript of its own.

The page shows, under the text:

- a line of facts: source, what made it, when it was stored, language, words, what it covers, sha256 (eight characters, the whole digest in the title);
- one line with a glyph, saying how the text read now stands against the digest recorded when it was stored. It reads as checked only when it matches this host's own record. Without a record on this host it is compared with the review service's own digest, and the line says so. A text that differs is a warning that names the digest recorded;
- an outbound row to the review in the factory, `/reviews/<uuid>`.

When the related review holds no transcript, the note says so, with the state of its transcript job when this host ran one. When the review service does not answer, the note says the review could not be read, with the reason and what this host recorded. These are two different statements: a service that does not answer is never shown as a review without a transcript. In both cases the form to store a transcript stays.

The verify controls take the transcript as stored in both cases, so an item is checked "against the stored transcript, from 8:02 to 10:02".

Code: `lib/screenwalk-transcript.ts` (`relatedReviews`, `transcriptRecordOf`, `readReviewTranscript`, `reviewTranscriptOf`, `checkDigest`), `app/screenwalks/[id]/page.tsx`. Tests: `lib/screenwalk-transcript.test.ts`.

### A walk gets its transcript without a review (D3)

The registry's transcript act (`POST /api/screenwalks/registrations/<id>`, `action: "transcript"`) was a person's from the page only. It now also takes a steward's token in a header, as the entry door takes a registration:

| Who | How | Recorded as stored by |
|---|---|---|
| A steward or a reviewer, signed in as a person | from the page | the person |
| A holder of `screenwalk_steward` | by token, from a script | the agent named in `agent`, else the token's person |

A reviewer's token is refused: by token the act is a steward's. Deciding and verifying stay a person's, from the page.

`packages/connector/scripts/screenwalk-transcript.mjs` acquires the words the way a review's transcript job does: YouTube's captions first, and a transcription made on this host only when the video has no captions at all. It keeps each text with a receipt (`<id>.txt`, `<id>.json`), then stores it through the act. `source` says the method, the language, what the text covers, the words and the sha256. That sha256 is of the file as the registry writes it, so `sha256sum` of the stored `transcript-<stamp>.txt` gives the same value. No review is created, no model service is called, a source registered as withheld is not read. The script is outside the package's `files`, so the published connector is unchanged.

On the page, a transcript the registration stores shows its sha256, computed from the stored file. When its source records a digest, one line says whether the file still matches it. A source a person typed records none, and nothing is compared.

### Not built, by decision

- D1: no review is created at registration. The registration is the review of a walk. `request_screenwalk_review` stays as it is: a review is made on request.
- D4: no v0 prompt. A change to the review service waits for the decision on the next version, below.

## What each side holds today (D5)

| | The registration, in the factory | The review service |
|---|---|---|
| Holds | What was read in the walk, a person's verifications, the purpose lists and their routes, the relations, the names | The transcript of the video, and a review made on request |
| A person does there | Reads, verifies against the transcript, decides names, routes a segment to a session, a circle, a follow-up, a review or work | Reads the review |
| Changes through | The page and the door, each write naming the revision it read | The connector's requests, each decided by a person |

## Intention for the next major version

A record of intent. Nothing in this section is built, and none of it is decided until Guillaume settles the next version.

**One record per walk, in the factory.** It holds the transcript once, the readings as versions, and a person's verdicts. A separate first review written by a model is no longer made.

### Two kinds of review

- **An external review.** A video the review service reads with its own model, as today. Its record lives in the review service.
- **A screenwalk review.** The review service renders a walk whose record lives in the factory, at its public UUID URL, from the factory's API, with a cache it refreshes. The page does not have to say the data comes from the factory.

The review service already carries `kind`, `kind_suggestion` and `workflow_kind` on a review. All three are null on 367818bc-cc52-49c3-9ba0-4a1c99b62fbb (the mail seat's measure, 2026-12-02). Which of them tells the two kinds apart is settled when the v0 prompt is written.

### The read contract the review service would call

The door is `GET /api/screenwalks/registrations/<id>`. It gives three answers today.

| Part of the review service's page | Answer | What it reads there |
|---|---|---|
| Head: titles, description, video, duration, status, who registered, counts | the whole record, `summary` | `summary.current`, `summary.video`, `summary.status`, `summary.registered`, `summary.counts` |
| The reading: segments, aspects, sources and questions with each verification, the purpose lists and their routes, relations, names, topics, notices | the whole record, `registration` | `registration.knowledge`, `.purposes`, `.relations`, `.names`, `.topics`, `.notices` |
| The timeline beside the player: one row per timeframe, with everything that sits there | `?format=moments` | `moments`, with `screenwalk` and `revision` |
| A reading asked of a model for one purpose, when a review is made on request | `?format=brief&purpose=<list id>` | The Markdown brief. It is not drawn on the page. |
| The transcript's text | none today | `registration.knowledge.transcript` gives its state, its source, who stored it and when. No answer of the door carries the text. A page that shows the transcript needs a fourth answer. |

**The credential.** Every read of the door needs a sign-in that holds `screenwalk_steward` or `screenwalk_review`: the `GET` handler of `app/api/screenwalks/registrations/[id]/route.ts` answers 401 without one and 404 without the right. There is no public read and no read for a service. The review service would hold a service read: a token of a system identity (the connector's records already name the review service `system:review-service`), sent in a header, that the door answers for `GET` only and only for a walk its owner opened by link (Q1). It is not a person's token, so nothing the review service does is recorded as a person's act, and withdrawing it withdraws no person's access.

**How a cache knows a revision changed.** A registration's `revision` is raised by one on every change. Both JSON answers carry it (`registration.revision` and `summary.revision`, and `revision` beside `moments`). The cache keeps the revision it rendered. A refresh reads the record and compares: the same number means nothing changed. A conditional read, where the revision is the answer's ETag, would make that check cost no body. It is not built.

### D6 — Editing happens in the factory

The review service only displays. Every edit opens the walk in the factory, `https://miadi.sanctuaireagentique.com/screenwalks/<id>`.

The reason: an edit of a walk rests on four things, and all four already exist in the factory.

| What an edit needs | Where it is |
|---|---|
| The sign-in | A person's own session on the page. The door refuses a decision or a verification that does not come from the page. |
| The rights | `registryRights`: steward, reviewer, or a facilitator of a circle of the episode. |
| The approval | The decide act: a person approves, approves with changes or rejects, with testimonies. |
| `expected_revision` | Every write names the revision it read. A record that moved answers 409 and nothing is written. |

A form in the review service would need a second copy of all four, in a second codebase that is deployed apart from this one. Two copies of a rule about who may change a record can disagree, and the record would then accept in one place what it refuses in the other.

### Q1 — Who sees a walk

A walk is seen today only by those with registry rights. A public UUID page shows it to anyone who has the link. The walk's owner decides that, per walk. Nothing is built for it.

Where the decision would be recorded: on the registration, as a part `visibility`.

```
visibility: {
  state: "private" | "link",   // absent means private
  review: "<uuid>",            // the review service's page for this walk: the only public name of it
  by: <actor>, at: <time>      // who decided, and when
}
```

- It is set by an act of the page, by the person who registered the walk (`registered.by`) or a steward. Until the schema names it, the record has a place for such a part: `extensions`.
- The act raises `revision`, so the cache of the review service sees the decision at its next refresh, in both directions: a walk closed again stops being served.
- The service read answers only a walk whose `visibility.state` is `link`. The registry id is never the public name. The UUID is.

### The v0 prompt

It is written from this section once Guillaume settles the next version. D4 stands until then.
