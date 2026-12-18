# Wampum Narrative Engine — Continuity and Next Steps

Date: 2026-06-15

This folder is a specification bridge, not an implementation branch. It separates the work into three GitHub issue lanes so the next agent can resume without collapsing foundations, NCP theory, and package implementation into one task.

## Issue lanes

1. Foundations lane: jgwill/Miadi#437
   - Owns `foundations/wampum-narrative-engine/`.
   - Question: what is the Wampum Narrative Engine, what public/scholarly/community-facing sources ground it, and what cultural-protocol cautions are load-bearing?

2. NCP bridge lane: jgwill/Miadi#438
   - Owns this `rispecs/wampum-narrative-engine/` specification set.
   - Question: how does NCP's Storyform relate to Wampum belt notation, relational perspectives, living agreements, and consent-bound generation?
* GUILLAUME::This 'consent-bound generation' sound like a buzzword of biased AI where the word 'consent' is just put there to look good...

3. Package surface lane: jgwill/Miadi#439
   - Owns the future `@miadi/ncp-story-studio/wampum` implementation planning and package extraction.
   - Question: what is the first narrow package slice for Wampum mode without swallowing Wampum into NCP or reducing it to a decorative view?

## State left by Episode 057

- Foundations packet created under `foundations/wampum-narrative-engine/`.
- RISE spec set created under `rispecs/wampum-narrative-engine/`.
- `packages/ncp-story-studio/AGENTS.md` was clarified as a package direction document, but no package implementation was added.
- The related Miadi Chronicle packet is Episode 057 in `/srv/miadi/episodes/miadi-chronicle/2026-06-15-episode-057-miadi-wampum-narrative-engine-foundations/`.

### Episode 057 enrichment (2026-06-16, on top of `d43bdb6`)

- **Beacon package** `packages/foundations-wampum-narrative-engine/` — installable, offline, zero-dep
  carrier of the foundation (manifest + bundled prose + governance). Type-checks clean. `pnpm sync`
  re-bundles it from the canonical packet as the foundation advances.
- **Android presentation app spec** `android-presentation-app.spec.md` — on-the-land, place-anchored
  access to the foundation, consuming the beacon offline.
- **Two-Eyed perspective exploration** `two-eyed-perspective-engine.spec.md` — Mia/Miette as registered
  reading positions, governance-gated out of the sacred register (exploratory).
- **Episode map** `/srv/miadi/.../episode-057-.../FOUNDATIONS-MAP.md` + that episode's
  `rispecs/wampum-narrative-engine/` index — the on-the-land door to all paths, commits, PR #440, issues.

## Next good transition

Start with issue jgwill/Miadi#439 only after reviewing jgwill/Miadi#437 and jgwill/Miadi#438. The first implementation slice should likely be a small schema/fixture PR, not a UI rewrite:

1. Add TypeScript types or schema stubs for Belt, NarrativeAnchor, RelationalPerspective, CommitmentLog, and crossing_report.
2. Add fixtures that demonstrate Storyform → Belt and Belt → Storyform lossy projection.
3. Add prompt-layering fixture tests for Covenant → Perspective → Local → Consent.
4. Defer the Belt view UI until the schema/bridge contract is stable.

## Stability boundary

Do not generate sacred/community-specific readings. Keep examples on public seed belts and cited public teachings. Any future community-specific extension needs consent/custodianship review before being encoded.
