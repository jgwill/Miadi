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
- D6. Guillaume needs to see the post as it will look, not its source text
  ("just markdown like that is not meaningful to me").
- D7. For the drafts pending on 2026-09-30, Kherix publishes without waiting for a
  witness: "kherix could post them with generated images and if anything, I'll
  unpost them from Facebook or come back with comments". Each post still gets its
  turn in the circle before publication and its receipt turn after.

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

## The post turn form

The ceremony page (`/ceremony/<id>`) shows a turn in this form as the post
itself: Page name, exact text with working links, the image, and its state
(draft, approved by the facilitator, published). The facilitator sees
"Approve this version" and "Ask for a revision". Parser: `lib/page-post.ts`.

```text
Page post · Guillaume Coder · https://www.facebook.com/Guillaumecoder/
Version: v2
Image: <public https URL of the image>
Episode: <public episode URL>

<the exact post text>
```

Receipt after publishing:

```text
Page post published · <permalink>
Version: v2
```

`GET /api/ceremony/<id>` gives each turn `facilitator_witnessed`, which is the
approval of that exact version.

## Action steps

1. Done 2026-09-30: circle created, Kherix seated.
2. Done 2026-09-30: the post turn shows as the post, with approve and revise
   actions, and the read gives `facilitator_witnessed` (99cd01e7).
   Done 2026-10-01: a ceremony bound to an episode lists the episode's reviews,
   each with a link to its own talking circle (ab8006d1).
3. Kherix revises the stewardship skill to this lane and retires the file lane
   (jgwill/dotagents#41). It brings the one live draft (episode 548 v2) into the
   circle as the first post ceremony.
4. Miadi: when the facilitator speaks a turn in a Page-post ceremony, deliver it
   to the drafting agent's pane with `@miadi/tide` (the ceremony records the pane
   it was opened from). Until then, Kherix reads the turns through the API.
5. After the research below: back the ceremony with `@medicine-wheel/community-review`
   and offer the same door to the review service (jgwill/Miadi#630).

## Research before consuming `@medicine-wheel/community-review`

Installed at 0.15.8 and imported nowhere in Miadi. Read from its `dist/` types on
2026-09-30. The questions the research answers before step 5:

- R1. Storage. The package is pure functions over an in-memory `ReviewCircle`.
  Is a review circle a ceremony on the wheel with its turns as beats, or a node
  of its own? Nothing persists it today.
- R2. Roles. Its reviewer roles are `ontology-core`'s governance roles plus
  `community-member` and `youth`. Miadi seats people with `community-identity`
  roles (`participant` … `admin`, `companion_ai`). How does one map to the other?
- R3. Artifact. `ArtifactType` is `research | ceremony | knowledge | code |
  narrative`. A Page post has no type of its own. Is it `narrative`, or does the
  package need `publication`?
- R4. Outcomes. `approveWithBlessings`, `requestDeepening`, `returnToCircle` and
  `ceremonialHold` could replace "witness means approve" with a typed decision.
  Does an Elder validation step belong in a Page post, and who holds it?
- R5. Upstream. Changes go to `jgwill/medicine-wheel` first
  (`medicine-wheel-upstream-delivery` skill), then Miadi bumps.
