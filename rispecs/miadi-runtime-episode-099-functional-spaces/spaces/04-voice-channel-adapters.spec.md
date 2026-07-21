# Space 04: Voice and Channel Adapters

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime can deliver review-pack sections through Assembly Voice, Redis Streams, Telegram, or future channels while keeping delivery replaceable and observable.

## Current Reality

Assembly Voice already has evidence of `assembly.voice.ready` output and Redis/PubSub publishing. The Episode 099 plan names Telegram as the review conversation path. Miadi-runtime needs an adapter boundary so voice/channel choices do not become core runtime logic.

## Runtime Responsibility

- accept `miadi.plan.audio_review.requested`
- dispatch section text to one or more channel adapters
- collect generated audio URLs or delivery references
- emit delivery status
- preserve relation to the review pack and source session

## Inputs

- section-pack event
- delivery target
- voice persona
- adapter configuration

## Outputs

- delivery manifest
- `assembly.voice.ready` references when Assembly Voice is used
- Telegram message references when Telegram is used
- adapter errors

## Authority

This space delivers review material. It cannot classify replies and cannot authorize execution.

## Acceptance Criteria

- A local dry-run adapter can produce a delivery manifest without live services.
- Assembly Voice-specific fields stay behind an adapter contract.
- Telegram-specific fields stay behind an adapter contract.
- Delivery status can be traced back to `source_session_id` and `plan_pane_id`.
