# Wampum Narrative Engine — STATUS

**Date:** 2026-09-20 (was 2026-06-15)
**Phase:** first implementation slice shipped — the belt as a view
**Issue lanes:** foundations `jgwill/Miadi#437`; NCP bridge `jgwill/Miadi#438`; package surface `jgwill/Miadi#439`

## What exists now (current reality)

- **Origin artifact (external):** `/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606`
  — a working Gemini-backed Android app. Complete belt data model in `WampumModels.kt`
  (`CustomBelt`, `CommitmentLog`, `RelationalPerspective`, `NarrativeAnchor`, `WampumPreset`,
  4 seed belts: Kaswentha, Hiawatha, Dish with One Spoon, Covenant Chain). No schema contract, no NCP
  bridge, no presence in this repo.
- **In this repo:** `packages/ncp-story-studio` is spec-only and already *names* the Wampum foundation
  (`AGENTS.md` line 10) without grounding it.
- **Foundation (new, this session):** `foundations/wampum-narrative-engine/` — full packet (README,
  context-layer, intent-understanding, synthesis, 4 field files, source-ledger). live-web-verified +
  local-source-verified.
- **Specs (new, 2026-06-15):** this folder — master, perspective-prompt-layering, ncp-wampum-schema-bridge.
- **Specs (new, 2026-06-16, episode-057 enrichment):** `android-presentation-app.spec.md` (on-the-land,
  place-anchored access), `two-eyed-perspective-engine.spec.md` (Mia/Miette as registered reading
  positions — exploratory).
- **Beacon package (new, 2026-06-16):** `packages/foundations-wampum-narrative-engine/` — an installable,
  offline, zero-dependency carrier of this foundation (manifest + bundled prose + governance) so any
  consumer (incl. the Android app) reads it without depending on the studio team. `pnpm sync` re-bundles
  it from this packet as the work advances. Type-checks clean.

## Central finding

The Wampum Narrative Engine is the structural answer to the four Western/Dramatica assumptions NCP
inherits (linear sequence, individual protagonist, conflict-as-engine, subtext/storytelling split). It
is NCP's second eye, not its replacement. See `foundations/.../synthesis.md` §3.

## Not yet done (desired state, next progression)

- [x] **Implement belt types + `Storyform`↔belt bridge.** Shipped 2026-09-20, but **not** as
      `@miadi/ncp-story-studio/wampum` as this line originally specified. Two packages instead:
      `@miadi/wampum-narrative-engine` (the belt model, zero dependencies, asserted by test to
      import nothing but itself) and `@miadi/ncp-wampum-bridge` (`projectNarrative`, `readBelt`,
      `CrossingReport`, `beltLayout`; both engines as peer deps). A subpath would have placed the
      belt inside a package carrying React, a Neon peer and a generated Dramatica vocabulary, and
      "peer engine" would have been a directory name rather than a property a tool can check.
      An adversarial review endorsed the split and is recorded in `.mia/belt-mvp-260920/`.
- [ ] Implement the four-layer perspective prompt assembler + L4 consent gate.
- [ ] Decide on the `two-eyed-perspective-engine` exploration (register Mia/Miette; L4 sacred-register
      boundary). Adopt or defer after review.
- [ ] Build the Android presentation app (`android-presentation-app.spec.md`) consuming the beacon.
- [~] Add a Belt view to the Story Viewer (reuse `GraphView`). The reuse works and is shipped:
      `@miadi/ncp-story-studio@0.8.0` takes three additive props (`layout`, `spine`, `windowed`,
      plus `regionLabel`) so `beltLayout` draws through the studio's own renderer with every mark,
      ring and tone panel unchanged. The `app/ncp` view that consumes it is the remaining half.
- [ ] Carry custodianship/consent metadata through the boundary; wire to `ocap_compliance_checker` /
      `mw_consent_grant`.
- [ ] Revise affected specs (see master spec "Affected existing specifications") to reference this set.
- [ ] QMD federation of packet + specs.

## Cultural-protocol note

Seed belts are public, community-taught records, reproduced as cited. Any extension toward
community-specific knowledge requires consent per OCAP/CARE. Build the loom; let the keepers weave.
</content>
