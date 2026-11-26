# STATUS — the Return

## What is built (2026-11-26)

Commit 21de6f07 on branch `feat/1102-screenwalk-entry-door-amend`, merged as f0f7e454 (jgwill/Miadi#1103). Running on :3335 since build `z1tRwv2ytIXMX4HsNdlKG`, verified read-only there (`.mia/screenwalk-entry-door-261126/verify-3335-261126.log`). `@miadi/episodic-memory-schema` 0.18.0 published (`latest`). Recorded under Episode 257's `rispecs:` (chronicle commit b8022b3d).

- A registered walk is corrected through the entry door it was registered by: the page `/screenwalks/new` (or `?amend=<id>` from the record page's "correct" row) and `POST /api/screenwalks/registrations`; the check says *correction*, names what changes, and writes nothing; the write lands revision N+1 and its commit.
- Who amends, on both amend routes: the person who registered the walk, or a holder of `screenwalk_steward`.
- The title stays the YouTube title (100 at most); `creative_title` keeps a creative title at any length, noted when longer than 100.
- Episode pages gather what their walks relate to them, for a person signed in; Episode 257 shows 15 relations, the 10 SharedSpark possibilities first.

## What is not yet

- The acceptance correction of 2611260648, Iggy's act through the built route. Under her own agent token (jgwill/Miadi#1097) it needs `screenwalk_steward` on her agent person, because the walk records Guillaume's id; through the page under Guillaume's sign-in it passes as it stands.
- The six corrections of 2026-11-25, waiting with Iggy.
- Follow-ups named in the brief and not built: coverage labels composed from the record's own level and note; the capture-state ↔ review-state mapping shown where the episode and the registry show the same walk; `continues` rendered in one direction with the inverse derived.
- Whether a person's agent may correct what that person registered: a decision for Guillaume, not built.

## What the Return will check

After Iggy's acceptance: 2611260648 at revision 2 with one amendment whose parts are `stages` and `relations`, its three SharedSpark relations stamped as before, 2611260729-002 unchanged; Episode 257's card showing the ten possibilities from the records as they stand.
