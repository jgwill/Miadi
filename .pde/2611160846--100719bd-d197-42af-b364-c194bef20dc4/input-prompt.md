# T8 session prompt — link a review to an episode

**Session:** t8-link-review-to-episode-261116
**Team:** T8, folder /a/src/Miadi-18, agent miadia2, remote control on, permissions bypassed.
**Started:** 2026-11-16, at Guillaume's direction ("open your session with the factory and fix it").
**Context:** Iggy explored Episode 120 in the factory this morning, read-only, and found how adding a review works. Guillaume wants the gaps it showed implemented right away, in phases.

## What was observed (08:20–08:23 EST, Episode 120)

Episode 120 — "Relational Film Production Media Editor", 2026-07-10:
https://miadi.sanctuaireagentique.com/chronicle/2026-07-10-episode-120-relational-film-production-media-editor

- The episode page has a REVIEWS section (between MISSIONS and INQUIRIES). At the bottom, a button "+ Add a review" opens an inline form. It asks for "Review URL" (required), "What this episode uses it for (optional)", a checkbox ticked by default "Open a talking circle about it", "What the talking circle holds (optional)", buttons "Add and open a talking circle" and "Cancel".
- An attached review shows as one compact line: title link, relation word, source label, version used / published, and "Talking circle →" or "No talking circle yet".
- Episode 120 lists 9 reviews. The ninth (review 4c59843a-6d11-4f79-9d84-e31aacac4fc8) has a talking circle (ceremony 58c5e559-b5c0-408b-ba61-d7dd2fa85d93). "Each review has its own talking circle."
- The two development-diary reviews are attached to no episode found: 575d122d-ccd9-4f28-b42c-3646ec2e9e04 (Babysitting an Overly Agreeable AI | Development Diary 001) and 825eda03-90ee-4f80-ad0e-6894fb3c30c6 (Defining the Development Screenwalk | Factory Development Diary 002).
- The factory's Search Center, searched by the Diary 001 review ID and by its title, returned only research-key matches, not the review and not an episode.

## The work, in phases — verify each phase before the next

### Phase 1 — A direct route to link a review to an episode
A link carrying an episode and a review URL lands on the add-review form with the episode set and the review address filled in. Keep the relation field and the talking-circle checkbox ticked by default. One way to attach reviews, not two. Verify landing and prefill in the browser; never submit a real attachment to a real episode as a test.

### Phase 2 — The Search Center finds reviews on their own
Reviews are searchable by title and by review ID, whether or not any episode holds them. A review result opens the review, and when an episode holds it, goes to that episode.

### Phase 3 — The two faults found in the same exploration
(a) The review service says "No episode holds this review yet" on the Episode 120 review's page, while Episode 120 lists it. Find the source of truth and fix it; if it lives in the review service, say where and open a precise issue.
(b) A "Cockpit review" link on Episode 120 returned a 404 on the review service, and on reloading the same link showed a different ID suffix (same a425d070- prefix). Investigate and fix the generation so a listed link stays stable and resolves.

## How to work
Tests first. Stop on points needing Guillaume's ruling (a name, a behaviour change beyond the brief). Report per phase. Open an issue if the workflow needs one. Do not touch the Gérico draft email, the review-service token, or any other session's work.
