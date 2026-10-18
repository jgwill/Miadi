---
name: ekolune-public-inquiry-proposal
description: Prepare an evidence-linked, privately staged public inquiry or poll proposal from writing options, an episode, a screenwalk or research observations; route the exact candidate through the existing Talking Circle. Never publish or create a LangFuse version implicitly.
version: 0.1.0-draft
metadata:
  kind: proposal-only
  steward: Ekolune
  parent_issue: jgwill/Miadi#809
  source_observation: jgwill/Miadi#808:G02
---

# Ekolune — Public Inquiry Proposal (DRAFT)

## Outcome
Given author-selected writing options and traceable research observations, create a **reviewable proposal** (not a published post). Preserve authorship, uncertainty, source permissions, the distinction between prompt versions and publication revisions, and the community's right to respond without authorizing implementation.

**Use when:** the author asks for community questions, a Facebook Page inquiry/poll, multiple chapter directions, or a revised publication proposal grounded in a screenwalk.

**Not this skill:** actual Facebook browser publication, managing credentials, installing plugins, closing agent sessions, writing public GitHub profile repositories, or launching a MiadiRun. Dispatch those to already reviewed tools/skills only on explicit authorization.

## Read before acting
1. This skill and the companion bootstrap: `skills/ekolune-bootstrap/SKILL.md`.
2. The source observation (typically `jgwill/Miadi#808:G02`) and exact author-provided writing choices. Never fabricate missing intervening prompts.
3. The existing Miadi Page-post Circle contract (`jgwill/Miadi:packages/community/PAGE-POST-CIRCLE.md`) and parser (`jgwill/Miadi:lib/page-post.ts`).
4. `jgwill/dotagents:skills/miadi/social-media/miadi-facebook-page-stewardship/SKILL.md` and its Page voice guide. Use its publishing skill only after explicit authority and live composer inspection.
5. `jgwill/miadi-orchestration-kit:skills/miadi-run/SKILL.md` for distinguishing prompt registration, preparation, manual `given` and authorized launch.
6. `references/prompt-and-provenance.md` for the provider handoff and type boundaries.

## Workflow
1. **Resolve sources.** Record exact source IDs, actual available version/commit, author identity, topic, Page, episode if verified, visibility, and whether each claim is observed, reported, inferred, or unknown. `miadiWrite://screenwalk-2610180720` is a proposed reference until independently resolved.
2. **Preserve choices.** Keep the original author options unchanged in a restricted provenance record. An external model's interpretations and academic dialogue are separate sources. Record omissions and corrections in a new observation, not by altering the original.
3. **Shape the invitation.** Propose at most one default inquiry and optional alternate questions, with 2–5 grounded choices when appropriate. Give each choice an internal action/observation reference; remove internal codes from the outward-facing wording where they confuse readers.
4. **Produce two surfaces.** A public-safe concise post/poll candidate, and a **private** source ledger showing origin, uncertainty, scope/permissions and unresolved questions. Never leak a private repo name, recording, editor URL, raw trace, copyrighted text, or agent credential into the public projection without explicit authorization.
5. **Verify platform capabilities.** If the Facebook browser is unavailable, mark native polls and character limits UNVERIFIED. Supply a numbered-text fallback; never call a fallback a real poll.
6. **Propose versions.** If a connected LangFuse writer exists and the author has authorized provider writes, resolve exact project/domain, generate versioned provider records, and return provider-issued identifiers. Otherwise write `PROMPT_REGISTRATION_BLOCKED: writer unavailable` and keep a durable GitHub research reference. Do not invent versions, hashes or traces.
7. **Prepare Talking Circle.** Build an exact post proposal for the known target Page as a candidate turn; do not witness/approve for the facilitator. Proposed changes yield a new revision and need the author to review that exact version.
8. **Stop before publication.** Publishing must use the existing Page stewardship/publishing contract, live identity/audience preview, facilitator witness on the current proposal turn (subject to verified current policy), and a read-back receipt with permalink. A vote cannot authorize a GitHub or agent action.
9. **Return observations.** Record what was drafted, what was actually published (if anything), version linkage, failures and community inquiry responses as evidence for future research, not automatically as instructions.

## Output contract
- status: `draft | needs-author-review | blocked | approved | published-unverified | published-verified` (only observed states)
- author/source refs, exact target Page, proposed text, poll alternatives, private evidence ledger ref, outstanding decisions, and actual provider version and post permalink if present
- separate IDs for **generator prompt**, **publication candidate**, **Circle ceremony/turn**, **author witness**, **provider trace**, **Facebook post**; null/UNKNOWN when absent
- handoff to next cycle; never claim a completed action because an external model proposed it

## Boundary cases
- Different repository counts (114 connected vs 107 local clones) remain different reported datasets, not a resolved quantity.
- A generated draft saying no prototype definition exists must be corrected against `@miadi/episodic-memory-schema`.
- A speculative implicature resolver is not implementation evidence.
- A 55-word feature description cap is not a model-theoretic implicature stopping rule.
- An old Facebook Page publication exception never constitutes ongoing permission for later posts.

## Acceptance
A reviewer can identify whose words are preserved, which observations generated the draft, which source material is restricted, which prompt/candidate version is real, exactly what would be posted, and which action still needs their word.
