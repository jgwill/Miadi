# STATUS — the Return

## What is built (2026-12-14), the screenwalk review type

Branch `feat/screenwalk-review-type-261214`, issue jgwill/Miadi#1182. Spec: `09-screenwalk-review-type.spec.md`. The factory side is built and tested: the document, the Kobo template, the publication after each registration write, and the act `/api/screenwalks/registrations/<id>/review`. The review service's typed door is the v0 prompt `packages/review-service/prompts/261214-screenwalk-review-type.md`. Until v0 deploys it, every publication is recorded as `service_not_ready`.

## What is built (2026-12-02), the walk's transcript and the review of a walk

Branch `feat/screenwalk-review`, merged to main, issue jgwill/Miadi#1182 (continues jgwill/Miadi#1180). Spec: `08-walk-transcript-and-review.spec.md`. Proven on a preview built by `scripts/ops/miadi-lane-build.sh`, against a copy of the chronicle. It reaches :3335 at the mail seat's build at close.

- The page of a registered walk shows the transcript its related review holds, read through from the review service at each reading, with its source, what made it, when, its sha256, and one line saying whether that sha256 matches the digest this host recorded. miadi-screenwalk://2612020933 shows the 37,757 characters held by miadi-review://367818bc-cc52-49c3-9ba0-4a1c99b62fbb, and the digest matches.
- A related review that holds no transcript, and a review service that does not answer, are two different notes.
- The transcript act takes a steward's token from a script. `packages/connector/scripts/screenwalk-transcript.mjs` acquires a walk's words by YouTube's captions, else by a transcription made on the host, and stores them with no review.
- The Episode 550 ERD (`diagrams/screenwalk.erdf.json` in the chronicle) holds `Transcript`, stored by a Registration and held by a Review, and says the registration is the review of a walk.

## What is not yet (2026-12-02)

- The next major version, in `08`, "Intention for the next major version": one record per walk in the factory, two kinds of review, the service read, editing in the factory only (D6), visibility per walk (Q1). A record of intent, decided by Guillaume.
- A v0 prompt for the review service (D4): written from that section once the next version is settled.
- An answer of the door that carries the transcript's text, and a conditional read by revision. Both are named in the read contract and not built.

## What is built (2026-11-26), the entry door

Commit 21de6f07 on branch `feat/1102-screenwalk-entry-door-amend`, merged as f0f7e454 (jgwill/Miadi#1103). Running on :3335 since build `z1tRwv2ytIXMX4HsNdlKG`, verified read-only there (`.mia/screenwalk-entry-door-261126/verify-3335-261126.log`). `@miadi/episodic-memory-schema` 0.18.0 published (`latest`). Recorded under Episode 257's `rispecs:` (chronicle commit b8022b3d).

- A registered walk is corrected through the entry door it was registered by: the page `/screenwalks/new` (or `?amend=<id>` from the record page's "correct" row) and `POST /api/screenwalks/registrations`; the check says *correction*, names what changes, and writes nothing; the write lands revision N+1 and its commit.
- Who amends, on both amend routes: the person who registered the walk, or a holder of `screenwalk_steward`.
- The title stays the YouTube title (100 at most); `creative_title` keeps a creative title at any length, noted when longer than 100.
- Episode pages gather what their walks relate to them, for a person signed in; Episode 257 shows 15 relations, the 10 SharedSpark possibilities first.

## What is not yet (2026-11-26)

- The acceptance correction of 2611260648, Iggy's act through the built route. Under her own agent token (jgwill/Miadi#1097) it needs `screenwalk_steward` on her agent person, because the walk records Guillaume's id; through the page under Guillaume's sign-in it passes as it stands.
- The six corrections of 2026-11-25, waiting with Iggy.
- Follow-ups named in the brief and not built: coverage labels composed from the record's own level and note; the capture-state ↔ review-state mapping shown where the episode and the registry show the same walk; `continues` rendered in one direction with the inverse derived.
- Whether a person's agent may correct what that person registered: a decision for Guillaume, not built.

## What the Return will check

After Iggy's acceptance: 2611260648 at revision 2 with one amendment whose parts are `stages` and `relations`, its three SharedSpark relations stamped as before, 2611260729-002 unchanged; Episode 257's card showing the ten possibilities from the records as they stand.
