# Medicine Wheel × Miadi — Full Integration (v0.2 lockstep)

> Miadi speaks Medicine Wheel natively — every package consumed, every surface ceremonial.

This milestone closes when all 15 `medicine-wheel-*` packages (pinned at `^0.2.0` lockstep) are first-class citizens of the Miadi web app, not just installed dependencies. "Totally integrated" means the app's visual language, type system, data layer, and ceremonial flows all route through the published packages — no local shadow implementations, no drift.

## Scope

### Visual layer
- `medicine-wheel-ui-components/tokens.css` imported from Miadi's root CSS; Stereohead webfont served from `public/fonts/`.
- All direction/node/semantic colors, typography scale, and motion tokens consumed via CSS custom properties (no hard-coded hex in app code).
- `DirectionCard`, `BeatTimeline`, `NodeInspector`, `OcapBadge`, `WilsonMeter` rendered on Miadi surfaces wherever the concepts surface.

### Ontology + types
- `medicine-wheel-ontology-core` is the sole source for `DirectionName`, `NodeType`, `CeremonyType`, `RelationalNode`, `RelationalEdge`, `CeremonyLog`, `NarrativeBeat`, `MedicineWheelCycle`. No parallel type declarations in Miadi.

### Engines
- `medicine-wheel-ceremony-protocol` governs phase transitions and OCAP® gating on ceremony-bearing routes.
- `medicine-wheel-narrative-engine` powers beat sequencing + Wilson-alignment scoring wherever narrative/story arcs are displayed.
- `medicine-wheel-prompt-decomposition` replaces any local PDE/Four-Directions decomposition logic.
- `medicine-wheel-relational-query` drives ceremony-bounded graph traversal.
- `medicine-wheel-graph-viz` renders any four-direction circular layout in the app.

### Data + accountability
- `medicine-wheel-data-store` is the persistence layer (Redis adapter) for ceremony/beat/node records.
- `medicine-wheel-session-reader` feeds session chronicles into Miadi's companion flows.
- `medicine-wheel-fire-keeper`, `importance-unit`, `relational-index`, `transformation-tracker`, `community-review`, `consent-lifecycle` each own a concrete surface (an endpoint, a view, or a guard) — no package sits idle.

## Acceptance criteria

- [ ] `grep -r "medicine-wheel-" /src/Miadi/{app,components,lib}` shows consumption in ≥10 files.
- [ ] Zero local re-declarations of types exported by `ontology-core` (verified by codemod or lint rule).
- [ ] `tokens.css` present in the Next.js CSS graph; all new Miadi UI reads from `--mw-*` vars.
- [ ] All four-direction rendering paths go through `graph-viz` / `ui-components` — no bespoke SVG quadrants.
- [ ] Ceremony / narrative / node routes in Miadi persist through `data-store`, not ad-hoc storage.
- [ ] `pnpm install` resolves all 15 packages at the same `0.2.x` version (lockstep preserved).
- [ ] CI job: `ensure-lockstep` fails the build if medicine-wheel versions drift.
- [ ] CHANGELOG entry + demo page (`/ceremony-demo` or equivalent) showing the integrated stack end-to-end.

## Out of scope (for this milestone)

- `0.3.0` feature work (queued for the next milestone).
- Publishing Miadi itself to npm.
- Back-porting older Miadi routes that are slated for deprecation.

## Definition of done

A new contributor can open Miadi, see the Medicine Wheel visual language, and — from any ceremonial route — trace the rendered behavior back to a specific `medicine-wheel-*` package in one hop. The bundle is strong because every twig is bound.
