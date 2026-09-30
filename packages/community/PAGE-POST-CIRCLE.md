# Page posts through a talking circle

Proposal 2026-09-28, decisions 2026-09-30. Ref: jgwill/Miadi#642, jgwill/dotagents#41.

## Current reality

Hermes (Kherix) drafts Facebook Page posts with two skills from `jgwill/dotagents`:
`miadi-facebook-page-stewardship` and `miadi-facebook-page-publishing`
(source `~/.agents/skills/miadi/social-media/`, loaded by Hermes through symlinks in
`~/.hermes/skills/miadi/social-media/`).

Its approval lane is a folder on one host:
`~/.kherix/facebook/guillaume-coder/approvals/{pending,approved,published}/`.
On 2026-09-30 it held 4 pending files. Two mark themselves superseded, one is from
2026-09-20, and one is live (episode 548 visual preview v2). Guillaume could not
tell from the folder what needed him. Kherix asked for approval at steps that did
not need it.

The circle **Guillaume Coder Page** exists since 2026-09-30:
`circle:1790787727155:2slscw`. Guillaume is facilitator, Kherix is a member.
Kherix's person carries `facilitate_ceremony`, `witness`, `create_beats` and the
`tide_*` grants (given per person in /admin → Additional permissions).

## Decisions (Guillaume, 2026-09-30)

- D1. Page posts live in the Chronicle, not in `~/.kherix`. A post draft sits in
  the episode it comes from. Without an episode yet, it sits in the staging hub.
- D2. Whoever holds the circle's facilitator seat approves.
- D3. The facilitator's witness on the exact post turn is what allows publication.
- D4. Approval is asked once, for the post itself. Episode files, renders,
  verification and commits of Kherix's own vessels are Kherix's work and need no
  approval. A published post that is inadequate gets corrected afterwards.
- D5. Revision notes must stay available to the drafting agent, and should reach
  its live session when it has one.

## How a post moves

| step | who | where |
|---|---|---|
| draft text + image | Kherix | `<episode>/page-posts/guillaume-coder/<date>-<slug>.md` and the image beside it |
| open the post ceremony | Kherix | `POST /api/circles/circle:1790787727155:2slscw/ceremonies` with `episode_path` |
| propose the exact post | Kherix | one turn: target Page, exact text, image URL, links |
| revise | facilitator | a turn in the same ceremony; Kherix answers with a new version turn |
| approve | facilitator | witness on that version's turn (`/ceremony/<id>` on a phone) |
| publish + receipt | Kherix | publish only a turn the facilitator witnessed, then speak the permalink as a turn |
| return | facilitator | close the ceremony; the closing note and learnings land in the episode |

## Action steps

1. Done 2026-09-30: circle created, Kherix seated.
2. Kherix revises the stewardship skill to this lane and retires the file lane
   (jgwill/dotagents#41). It brings the one live draft (episode 548 v2) into the
   circle as the first post ceremony.
3. Miadi: when the facilitator speaks a turn in a Page-post ceremony, deliver it
   to the drafting agent's pane with `@miadi/tide` (the ceremony records the pane
   it was opened from). Until then, Kherix reads the turns through the API.
4. Miadi: a read of a ceremony says whether a turn carries the facilitator's
   witness, so the rule in D3 is checked by the platform, not only by Kherix.
5. Later, after research: back the ceremony with `@medicine-wheel/community-review`
   and offer the same door to the review service (jgwill/Miadi#630).
