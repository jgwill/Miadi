# Prompt and provenance contract — proposed Ekolune migration

**Status:** technical guidance / not provider registration.
**References:** `jgwill/Miadi#808:G01`, `jgwill/Miadi#808:G02`, `jgwill/Miadi#809`; `miadi-chronicle://120` is a prior related episode; `miadiWrite://screenwalk-2610180720` is an unverified source locator, **not** an assigned Chronicle episode.

## Four different things
1. **Generator instructions** — a reusable, versioned provider text prompt for converting source-grounded writing options into community inquiry proposals.
2. **Publication candidate text** — one content snapshot from a generation. It may be stored as a versioned provider text resource if supported, but never as an authorization or as a launched mission.
3. **Talking Circle proposal revision** — exact Page, audience, media, text, version and facilitator witness; the Circle remains the approval authority.
4. **Published post** — external Facebook permalink and evidence after an authorized publish/read-back. No permalink is invented.

## Proposed prompt identities (unregistered names)
- `miadi/social-inquiry/propose` — generator instruction prompt; experiment versions change prompt wording or evaluation conditions.
- `miadi/social-inquiry/guillaume-coder/repository-mapping-poll` — draft post-text candidate, text-only and public-safe. The provider version may track content revisions only if that provider's actual text-prompt contract supports it.
- `miadiRun-<yyMMddHHmm>-<tmuxName>-<missionName>` remains the **execution-mission** convention in `jgwill/miadi-orchestration-kit:skills/miadi-run/SKILL.md`, not the mandatory name of every prompt or public artifact.

Do not assume the logical names above are compatible with the provider before resolving its actual naming/namespace contract. Resolve duplicates, provider domain, existing versions and labels before registering. A substantive revision is a new version, not an overwrite.

## Minimal generation inputs
- `author_request_ref`: exact user instruction or approved text.
- `writing_options_ref`: immutable source with available alternatives, or `UNKNOWN`.
- `research_observations`: refs plus observation class `observed|reported|inferred|unknown`.
- `target_page`, `voice_mode`, `source_visibility`.
- `poll_capability`: `verified|unverified|unavailable`; live Page inspection required to mark verified.
- `episode_ref`: nullable; never infer from a timestamp.

## Minimal outputs
- `proposal_text`: public-safe content only, without private appendices.
- `poll_question`, `options`, `numbered_post_fallback`.
- `private_provenance_ref`: not a public payload; sources, source access, doubts, author-vs-agent contributions.
- `state`: draft / needs-author-review / blocked.
- `provider_generation_id`, `provider_prompt_name`, `provider_version`, `trace_id`: real identifiers only or `null`.
- `circle_approval_turn`, `approved_version`, `published_permalink`: null until those actions are observed.

## Proposed generator instructions (for later provider registration)
Preserve authorial choices and keep reported events distinct from observations. Generate one readable public inquiry and a small number of options from the source's actual choices. Keep a restricted evidence ledger outside the public prompt. Distinguish a poll from a numbered-response fallback. Never infer Page capabilities, exact repository totals, source permissions, author approvals or provider versions. Call any missing prerequisite UNKNOWN and ask the smallest necessary follow-up. A community vote indicates research preference; it authorizes no write or agent launch.

## Provider write protocol — when writer actually exists
1. Check relevant source IDs and visibility; obtain explicit authorization to create/update provider prompts.
2. Fetch provider versions and traces using authenticated connector. Record target domain/project and versions. Never infer IDs from GitHub references.
3. Register or update each prompt **as a separate versioned resource**, using its native text-prompt API and actual returned ID/version. Associate with source observation IDs and generated-candidate IDs.
4. For generation experiments, store source prompt version, model identifier, provider run ID, actual output and evaluation observations. If a model merely pasted text into chat, mark external run reported rather than simulated provider instrumentation.
5. Route an exact candidate through existing Talking Circle policy. Do not use `miadi-run launch` to publish a Facebook post.
6. On failure: return a BLOCKED receipt with reasons and the intended provider operation. Do not substitute a private ZIP or an invented trace.

## Potential experiments
Compare source preservation and readability of two prompt versions; measure ungrounded factual additions, loss of uncertainty, leakage of restricted locators, loss of approval gates, and clarity of questions. Count votes only after publication is verified; interpret them as community input, not protocol permission.

## Current facts
Connected ChatGPT tool inventory checked 2026-10-18. This session has GitHub write operations and Plugin Creator operations, but **no callable LangFuse prompt/trace writer**. Neither G02 nor G03 is a registered LangFuse resource in this session. Source and design are recorded in private GitHub issues instead; provider registration awaits an authorized connector or runtime.
