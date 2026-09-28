# Page posts through a talking circle

Proposal, 2026-09-28. Ref: jgwill/Miadi#642, jgwill/dotagents#40, jgwill/dotagents#41.

## Current reality

Hermes (Kherix) drafts Facebook Page posts with two skills from `jgwill/dotagents`:
`miadi-facebook-page-stewardship` and `miadi-facebook-page-publishing`
(live at `~/.agents/skills/miadi/social-media/`).

Approval is a file lane on one host:
`~/.kherix/facebook/guillaume-coder/approvals/{pending,approved,published}/`.
On 2026-09-28 it held 4 pending, 0 approved, 1 published. Only Guillaume approves,
and only inside the Hermes chat. The preview image and PDF already live in the
episode's files on the platform (episode 548), but the decision does not.

The platform already has what the lane needs, unused for this purpose:

| lane step (skill) | platform piece that exists today |
|---|---|
| one Page, its stewards | a circle: `app/api/circles/[id]/members` (facilitator + member seats) |
| one post proposal, tied to its source | a ceremony bound to an episode: `POST /api/circles/:id/ceremonies` with `episode_path` |
| exact preview v1, v2 | a turn: `POST /api/ceremony/:id/turns` |
| approval of that exact version | a witness on that turn: `POST /api/ceremony/:id/turns/:beatId/witness` (a speaker cannot witness their own turn) |
| published receipt + permalink | a closing turn, then `POST /api/ceremony/:id/close`, which writes the note into the episode |

`@medicine-wheel/community-review` (installed, 0.15.8) holds the same state machine
(`gathering → reviewing → deliberating → decided`, `approveWithBlessings`,
`requestDeepening`, `ceremonialHold`). Nothing in Miadi imports it yet.

## Desired outcome

A Page post proposal lives on the platform as a ceremony in that Page's circle,
bound to its episode. Anyone seated sees the image and exact text on a phone and
speaks to it. The person holding the approving seat approves by witnessing the
exact preview turn. Hermes publishes only a witnessed turn, then returns the
permalink to the same ceremony. The record lands in the episode, not in a home
directory.

## Action steps

1. Create one circle per Page ("Guillaume Coder Page"). Guillaume holds the
   facilitator seat. Kherix is seated as a person with its own API token.
2. Revise the stewardship skill (jgwill/dotagents#41): the file lane becomes the
   circle lane. Open a ceremony with `episode_path`, speak the preview as a turn,
   poll for the facilitator's witness on that turn id, publish, speak the receipt,
   close. The `~/.kherix` file stays as an optional local mirror.
3. Add a phone view of open Page-post ceremonies (image, exact text, one
   "approve this version" action that is the witness call).
4. Later: back the ceremony with `@medicine-wheel/community-review` so the
   outcome (approved, deepen, hold) is a typed decision, and offer the same door
   to the review service (jgwill/Miadi#630).

## Open questions

- Q1. Who may approve besides Guillaume: the circle facilitator only (exists,
  hand-over already built), or a new grantable permission such as
  `approve_publication`?
- Q2. Kherix's role. `companion_ai` has no `create_beats`, so it cannot speak a
  turn. Seat it as `emerging_guide`, or grant `create_beats` to `companion_ai`
  through `role_grants`?
- Q3. Does any member's witness count as a voice while only the facilitator's
  witness authorizes publication? The rule is Hermes-side in step 2; the
  platform could enforce it in step 4.
