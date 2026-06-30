# Space 03: Perspective Review-Pack Worker

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime can turn a `miadi.miette.perspective.ready` event into a section-pack review request that Jerry can hear and answer from the field.

## Current Reality

The Miette perspective exists as a beloved artifact and the prior pack defines `miadi.plan.audio_review.requested`. The runtime still needs a worker space that prepares review sections without binding itself to any specific voice service.

## Runtime Responsibility

- read `plan_path` and `perspective_path`
- split the review into human-sized sections
- preserve source session, trace, and plan pane provenance
- emit `miadi.plan.audio_review.requested`
- make the requested decision explicit
- prevent review generation from implying plan approval

## Inputs

- `miadi.miette.perspective.ready`
- plan file path
- Miette perspective file path
- review prompt template from `../episode-099-review-loop/prompts/section-pack-review.prompt.md`

## Outputs

- `miadi.plan.audio_review.requested`
- section manifest
- review prompt artifact

## Authority

This space can request review audio. It cannot interpret human replies, approve plans, or authorize execution.

## Acceptance Criteria

- Output uses `review_mode: section_pack`.
- Output includes at least desired outcome, evidence, smallest first step, current decision, and non-authorized execution sections.
- Source session and plan pane provenance are preserved.
