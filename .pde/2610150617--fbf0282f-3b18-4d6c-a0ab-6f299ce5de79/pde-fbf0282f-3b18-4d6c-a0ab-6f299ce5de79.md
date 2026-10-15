# Prompt Decomposition

> Engine: **claude** (opus)

## Four Directions

### 🌅 EAST — Vision

- Learn what Episode 340 and Episode 552 need from these prompts and from an extended miadi-review [75%]
- State the desired outcome: both prompts describe the review service as Miadi now is, and every miadi-review address in review markdown opens what it names [70%] _(implicit)_
- Name who the agents receiving these prompts are (v0 for the service, the Deep Diver owner for the factory brief) [55%] _(implicit)_

### 🔥 SOUTH — Analysis

- Inventory @miadi/reference-ui 0.2.2 kinds (notebook, prototype, pde, tracing, rise://) and /api/chronicle/open against the 261002 prompt [90%]
- Compare the factory receiver with the 261012 prompt field by field [85%]
- Trace why /api/chronicle/resolve refuses miadi-review:<uuid> and list the 7 plain-text occurrences [85%] _(implicit)_
- Map the path from prompt to v0 to deployed service to Miadi receivers to episode reviews, and name what app/ lacks [70%]
- Survey the academic fields this workflow draws on and match each to an existing foundations packet [85%]

### 🌊 WEST — Validation

- Verify on :3335 and the public front that miadi-review:<uuid> resolves and the 261002 acceptance addresses resolve [75%] _(implicit)_
- Send a signed test event to /api/factory/review-ready and confirm the states the 261012 prompt promises (queued, already-queued, cancelled, 401) [65%] _(implicit)_
- Hold the foundations packet until Guillaume names the time and the packet [60%] _(implicit)_

### ❄️ NORTH — Action

- Rewrite both v0 prompts in place with a revised date line [85%]
- Implement the miadi-review resolver kind in app/ and, if needed, in @miadi/reference-ui [65%] _(implicit)_
- Commit with path-limited commits, push, rebuild :3335 [80%] _(implicit)_
- Present the revised prompts, the survey and held decisions [90%]

## Original Prompt

> # Guillaume, 2026-10-15 (two messages in one turn)
> 
> ## Message 1
> 
> @packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md @packages/review-service/prompts/261012-ready-for-deep-diver.md
> 
> probably needs o reviewand upgrades considering what might have been implemented in @packages/ in between their creation.  do that then review and revise the architecture and @app/ to ensure we will support all that is needed for sending these agents these prompts
> 
> ## Message 2 (arrived mid-turn)
> 
> it will serve miadi-chronicle://340 and miadi-chronicle://552 and more sending these prompt and extending the 'miadi-review'  ; consider that and show me a survey of the academic fields involved in what we are trying to achieve in this workflow given your upgrades to these prompts and that should be stored as practices in software architecture / prompt engineering (or whatever it is named in @foundations/ when the time is right...
> 
> ## Context the agent observed before decomposing
> 
> - Both prompts are v0 prompts for the review service (packages/review-service/app is a v0 project, deployed by v0; agents write prompts, never deploy).
> - The last zip of the review service is from 2026-10-06; neither prompt is applied.
> - @miadi/reference-ui moved from 0.1.2 to 0.2.2 (notebook, prototype, pde, tracing, rise:// chips through /api/chronicle/open).
> - The factory receiver POST /api/factory/review-ready exists in Miadi (lib/factory-review-ready.ts, #775).
> - Episodes hold reviews (`reviews:` in episode.yaml, @miadi/episodic-memory-schema episode-review.ts), yet `miadi-review:<uuid>` is not a resolvable address: /api/chronicle/resolve refuses it, and 7 occurrences in live review markdown stay plain text.
> 

## Primary Intent

**Action:** review and upgrade
**Target:** the two review-service v0 prompts packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md and 261012-ready-for-deep-diver.md, against what packages/ and the Miadi app now provide
**Urgency:** session
**Confidence:** 90%

## Secondary Intents

1. **review and revise** — the review-service to Miadi architecture and app/ so that Miadi supports sending these prompts to the agents that act on them _(explicit)_
   - depends on: upgraded prompts
2. **make resolvable** — miadi-review:<uuid> and miadi-review://<uuid> addresses in /api/chronicle/resolve, naming the review and the episodes whose reviews: list holds it _(implicit)_
   - depends on: architecture review of app/
3. **add and publish** — a miadi-review kind in @miadi/reference-ui, but only if its kind list is closed, then run scripts/ops/miadi-delivery.sh _(implicit)_
   - depends on: miadi-review address resolvable in Miadi
4. **serve** — miadi-chronicle://340 and miadi-chronicle://552, and later episodes, through the sent prompts _(explicit)_
   - depends on: reading both episodes
5. **extend** — miadi-review (service surface, addressing, and the chronicle relation of a review) _(explicit)_
   - depends on: upgraded prompts
6. **show** — a survey of the academic fields involved in this prompt-to-agent workflow, grounded in the upgraded prompts _(explicit)_
   - depends on: upgraded prompts
7. **store** — the survey as practice in a foundations/ packet (software architecture / prompt engineering, or the existing name for it) _(implicit)_
   - depends on: Guillaume naming the time and the packet
8. **rebuild and restart** — :3335 after any app/ change _(implicit)_
   - depends on: miadi-review address resolvable in Miadi
9. **commit and push** — revised prompts, resolver change, any package change, and the .pde vessel, with path-limited commits referencing jgwill/Miadi#713, jgwill/Miadi#775 and jgwill/Miadi#769 _(implicit)_
   - depends on: verification on :3335

## Context Requirements

### Files Needed
- packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md
- packages/review-service/prompts/261012-ready-for-deep-diver.md
- packages/review-service/AGENTS.md
- packages/review-service/skills/miadi-review/SKILL.md
- packages/review-service/app/app/review/[id]/page.tsx
- packages/review-service/app/lib/db.ts
- packages/review-service/app/package.json
- packages/review-service/app/pnpm-workspace.yaml
- packages/reference-ui/package.json
- packages/reference-ui/README.md
- packages/reference-ui/src/
- packages/episodic-memory-schema/src/episode-review.ts
- lib/factory-review-ready.ts
- app/api/factory/review-ready/route.ts
- app/api/chronicle/resolve/route.ts
- app/api/chronicle/open/route.ts
- foundations/README.md
- foundations/resource-addressing-and-terminal-hypermedia/
- foundations/bounded-contexts-and-integration-contracts/
- foundations/multi-agent-systems-and-software-orchestration/
- foundations/delegation-and-adjustable-autonomy/
- foundations/annotation-as-coordination/
- foundations/knowledge-organization-archives-and-provenance/
- $MIADI_CHRONICLE_ROOT episode 340 folder (episode.yaml and files)
- $MIADI_CHRONICLE_ROOT episode 552 folder (episode.yaml and files)

### Tools Required
- Read
- Grep
- Bash (git, curl, pnpm, node)
- Edit
- skill: pde-vessel-ceremony
- skill: miadi-review
- skill: miadi-package-truth
- skill: miadi-service-ops
- skill: miadi-factory-delivery
- skill: chronicle-medicine-wheel
- skill: deep-research-foundations (only when the packet is written)

### Assumptions
- Packages changed between the prompts' creation and today in ways the prompts do not reflect (partly verified: @miadi/reference-ui is 0.2.2 while the 261002 prompt pins ^0.1.2, which caret rules on 0.x keep below 0.2.0)
- app/ does not yet support everything needed to send these prompts to agents
- The factory receiver POST /api/factory/review-ready matches the 261012 prompt (unverified; it was built for #775 alongside the prompt)
- Neither prompt has reached v0 (last zip 2026-10-06)
- The upgraded prompts will serve Episode 340 and Episode 552
- miadi-review:<uuid> should become a resolvable address like miadi-chronicle and miadi-foundation
- A foundations packet for software architecture / prompt engineering practice may exist under another name or not exist
- The survey belongs in foundations later, not now ("when the time is right")

## Expected Outputs

### Artifacts
- .pde/<decomposition id>/ vessel for this decomposition, committed with the work
- academic-field survey text, shown in the response

### Updates
- packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md
- packages/review-service/prompts/261012-ready-for-deep-diver.md
- app/api/chronicle/resolve (miadi-review kind)
- packages/reference-ui (conditional: miadi-review kind, version bump, publish)

### Communications
- commits referencing jgwill/Miadi#713, jgwill/Miadi#775 and jgwill/Miadi#769
- response to Guillaume with both revised prompts ready to paste into v0, the survey, and held decisions
- comment on jgwill/Miadi#713 recording the miadi-review address kind (only if reference-ui changes)

## Action Stack

- [ ] Read Episode 340 and Episode 552 in the chronicle to learn what each expects from these prompts and from an extended miadi-review
- [ ] Read the 2026-10-06 review-service code in packages/review-service/app (review page, lib/db.ts, portal auth, package.json, pnpm-workspace.yaml) that both prompts edit
- [ ] Inventory @miadi/reference-ui 0.2.2 exports, address kinds and /api/chronicle/open behaviour against the 261002 prompt
- [ ] Compare lib/factory-review-ready.ts and POST /api/factory/review-ready with the 261012 prompt field by field: body, headers, signature, states, name rule, sent_at window
- [ ] Trace why /api/chronicle/resolve refuses miadi-review:<uuid> and list the 7 plain-text occurrences in live review markdown
- [ ] Map the path from a review-service prompt to v0, to the deployed service, to the Miadi receivers and back into an episode's reviews, and name what app/ lacks (depends on: Trace why /api/chronicle/resolve refuses miadi-review:<uuid> and list the 7 plain-text occurrences in live review markdown)
- [ ] Make miadi-review:<uuid> resolvable in Miadi, answering the review title and the episodes whose reviews: list holds it (depends on: Map the path from a review-service prompt to v0, to the deployed service, to the Miadi receivers and back into an episode's reviews, and name what app/ lacks)
- [ ] Add the miadi-review kind to @miadi/reference-ui if its kind list is closed, publish with pnpm, and run scripts/ops/miadi-delivery.sh (depends on: Make miadi-review:<uuid> resolvable in Miadi, answering the review title and the episodes whose reviews: list holds it)
- [ ] Revise packages/review-service/prompts/261002-support-for-resource-addressing-and-web-hypermedia.md for the current @miadi/reference-ui version, its new chip kinds and miadi-review addresses (depends on: Add the miadi-review kind to @miadi/reference-ui if its kind list is closed, publish with pnpm, and run scripts/ops/miadi-delivery.sh)
- [ ] Revise packages/review-service/prompts/261012-ready-for-deep-diver.md so every requirement matches the factory receiver (depends on: Compare lib/factory-review-ready.ts and POST /api/factory/review-ready with the 261012 prompt field by field: body, headers, signature, states, name rule, sent_at window)
- [ ] Rebuild and restart :3335, then verify miadi-review:<uuid>, the 261002 acceptance addresses and a signed test event against the live endpoints (depends on: Revise packages/review-service/prompts/261012-ready-for-deep-diver.md so every requirement matches the factory receiver)
- [ ] Write the academic-field survey from the upgraded prompts and map each field to an existing foundations packet or a named missing one (depends on: Revise packages/review-service/prompts/261012-ready-for-deep-diver.md so every requirement matches the factory receiver)
- [ ] Write the .pde vessel and commit the prompts, resolver, package and vessel with path-limited commits referencing jgwill/Miadi#713, jgwill/Miadi#775 and jgwill/Miadi#769, then push (depends on: Rebuild and restart :3335, then verify miadi-review:<uuid>, the 261002 acceptance addresses and a signed test event against the live endpoints)
- [ ] Show Guillaume the revised prompts ready to paste into v0, the survey, and the held decisions including the foundations packet (depends on: Write the .pde vessel and commit the prompts, resolver, package and vessel with path-limited commits referencing jgwill/Miadi#713, jgwill/Miadi#775 and jgwill/Miadi#769, then push)

## Ambiguity Flags

- **""sending these agents these prompts": the receiving agent may be v0 (pasted by Guillaume), v0 reached through its API from Miadi, or Miadi agents such as the Deep Diver owner"**
  - Suggestion: Treat v0 as the receiver of both prompts and Guillaume as the sender, as packages/review-service/AGENTS.md states. List a Miadi-side send door (v0 API or miadi-run) as a held proposal, not built
- **""review and revise the architecture and @app/": scope may be the review-service to Miadi boundary or app/ as a whole"**
  - Suggestion: Limit the scope to the routes these two prompts touch: /api/chronicle/resolve, /api/chronicle/open, /api/factory/review-ready, and the episode reviews relation
- **""extending the 'miadi-review'": may mean the service, the miadi-review skill, or the miadi-review address scheme"**
  - Suggestion: Act on the address scheme, which has a verified defect (refused by the resolver, 7 plain-text occurrences). Leave the skill unchanged unless a revised prompt changes its API
- **"Address form: Guillaume writes miadi-review://<uuid> while review markdown carries miadi-review:<uuid>"**
  - Suggestion: Resolve both forms, the way miadi-chronicle:550 and miadi-chronicle://550 both resolve
- **""and more" episodes beyond 340 and 552"**
  - Suggestion: Find other episodes whose reviews: list holds a review and name them in the read-back
- **"Survey format is not specified"**
  - Suggestion: Follow the miadi-review-academic-fields convention: each field under 55 words, at most two subfields, checked with a word-count script
- **""stored as practices in software architecture / prompt engineering (or whatever it is named in @foundations/) when the time is right": no packet carries that name, and the timing is deferred"**
  - Suggestion: Name the closest existing packets (bounded-contexts-and-integration-contracts, multi-agent-systems-and-software-orchestration, delegation-and-adjustable-autonomy, resource-addressing-and-terminal-hypermedia) and hold the new packet until Guillaume names it
- **"Whether @miadi/reference-ui needs a code change for miadi-review depends on whether its kind list is closed"**
  - Suggestion: Read its resolver and link code before deciding. If a change is needed, record the issue on jgwill/Miadi#713 before publishing
- **"Open decisions D6, D8 and D9 from the Deep Diver work (#775) may affect the 261012 prompt"**
  - Suggestion: Read them before revising and list any that the prompt depends on as held
