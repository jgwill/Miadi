# Guillaume, 2026-10-15 (two messages in one turn)

## Message 1

@packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md @packages/review-service/prompts/261012-ready-for-deep-diver.md

probably needs o reviewand upgrades considering what might have been implemented in @packages/ in between their creation.  do that then review and revise the architecture and @app/ to ensure we will support all that is needed for sending these agents these prompts

## Message 2 (arrived mid-turn)

it will serve miadi-chronicle://340 and miadi-chronicle://552 and more sending these prompt and extending the 'miadi-review'  ; consider that and show me a survey of the academic fields involved in what we are trying to achieve in this workflow given your upgrades to these prompts and that should be stored as practices in software architecture / prompt engineering (or whatever it is named in @foundations/ when the time is right...

## Context the agent observed before decomposing

- Both prompts are v0 prompts for the review service (packages/review-service/app is a v0 project, deployed by v0; agents write prompts, never deploy).
- The last zip of the review service is from 2026-10-06; neither prompt is applied.
- @miadi/reference-ui moved from 0.1.2 to 0.2.2 (notebook, prototype, pde, tracing, rise:// chips through /api/chronicle/open).
- The factory receiver POST /api/factory/review-ready exists in Miadi (lib/factory-review-ready.ts, #775).
- Episodes hold reviews (`reviews:` in episode.yaml, @miadi/episodic-memory-schema episode-review.ts), yet `miadi-review:<uuid>` is not a resolvable address: /api/chronicle/resolve refuses it, and 7 occurrences in live review markdown stay plain text.
