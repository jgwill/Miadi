Title: The companion seat is one capability that any page embeds, any component calls, and an outside factory installs

Proposed as a sub-issue of jgwill/Miadi#714, related to jgwill/Miadi#591.

## Context

Opening a companion seat for an episode works from `/tide` since db00273c: type a number,
press Enter, read the plan, press the gold button. It is built as page code.

- `components/tide/companion-opener.tsx` takes no props and hard-codes `/api/tide/companion`.
- Two callers exist: that opener and `@miadi/chronicle-tui` 0.8.0 (`packages/chronicle-tui/src/tide.ts:63`).
  The plan type is copied three times (opener, chronicle-tui, tide's `companion.py`).
- `@miadi/tide` 0.6.1 on npm has no `openCompanion`, so only this checkout can serve the route.
- The launcher chain (`miacompanionyolo` → `claudeyolo`) lives in a private repo. The presence file
  `<folder>.listening.json` is shared by the kit's `mia-listen.mjs` and tide's `companion.py` with no schema.
- Nothing publishes seat transitions, so the opener polls. ep548 holds broker reviews and no choice.
- annotate, episode, attention, capture and voice already split into core, client or contract, UI with an
  injected transport, and service. The companion does not.
- The `miadi-server` unit sets `TIDE_ALLOW_NON_INTERACTIVE_RUN=1` for every tide call, not only companion runs.

Reflection with sources: `.mia/companion-opener-261006/REFLECTION.md` and `GROUNDING.md` (commit to be cited).

## Desired State

- **Embedded:** `<CompanionOpener episode seat transport onOpened />` mounts on `/tide` and on
  `/chronicle/[episode]`, and later on ceremony, circle and voice-card surfaces.
- **Callable:** one versioned `companion` contract in `@miadi/tide-contract` (plan, open, states,
  refusals, exit-to-status map). The route, the opener and chronicle-tui use types generated from it.
- **Installable:** published packages plus a seat declaration (launcher, plugin dirs, listener,
  session pattern) written as config, and a schema for the presence file. No step needs a private repo.
- **Observable:** tide appends `seat.planned`, `seat.opened`, `seat.rearmed`, `seat.archived` and
  `seat.refused` events in a CloudEvents envelope, each naming the person who asked. A broker chosen
  in ep548 subscribes as one more adapter.
- **Grounded:** a foundations packet `reusable-capabilities-components-services-and-events`
  crosswalked to bounded-contexts-and-integration-contracts and to ep339's companion-seat-opening.

## Action Steps

- [ ] Publish `@miadi/tide` with `openCompanion` and verify the registry tarball contains it.
- [ ] Add the `companion` contract to `@miadi/tide-contract` and replace the three plan-type copies.
- [ ] Give the opener props (`episode`, `seat`, `transport`, `onOpened`) and mount it on `/chronicle/[episode]` for writers.
- [ ] First real open from the UI on an episode Guillaume chooses, with the steps and timings recorded here.
- [ ] Extract `@miadi/companion-ui` once the third caller runs, with an HTTP transport under a subpath.
- [ ] Move the seat declaration out of shell aliases into config tide reads, and publish the presence-file schema in the kit.
- [ ] Define the seat event types and envelope, and have tide append them to a log.
- [ ] Scope `TIDE_ALLOW_NON_INTERACTIVE_RUN` to the calls that need it, after checking which tide calls rely on the unit-wide flag.
- [ ] Author the foundations packet and release `@miadi/foundations`.

## Structural Tension

The seat already opens from one page, but its contract, its launcher and its events exist only as
code comments, private aliases and polling. That holds it at one page on one host, while the factory
wants it embedded, called and installed elsewhere.

## Related

- jgwill/Miadi#714 (companion seat feature, parent)
- jgwill/Miadi#591 (relational software factory inquiry, Reciprocal Tools section)
- miadi-chronicle://548 (event broker choice)
- miadi-chronicle://339 `foundations/companion-seat-opening/`
- `foundations/bounded-contexts-and-integration-contracts/`
- jgwill/miadi-orchestration-kit `claude/mia-episode-companion/`
