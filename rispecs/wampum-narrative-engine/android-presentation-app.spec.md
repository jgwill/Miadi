# Android Presentation App — RISE Specification

**Status:** discovery → specification (2026-06-16)
**Parent:** `00-wampum-narrative-engine-master.spec.md`
**Consumes:** `@miadi/foundations-wampum-narrative-engine` (the beacon package)
**Extends in spirit:** the origin artifact — the Wampum Narrative Engine Android/Gemini prototype at
`/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606`
**Foundation:** `foundations/wampum-narrative-engine/`

> The scene the user named: *"you're on the land, you access a location, and you start having access to
> the academic field foundations that were created."* This spec defines that app — a place-anchored
> reader that lights up the foundation where you stand, without depending on the studio team.

---

## Desired Outcome Definition

**What we are creating:** An Android application that, when a person is **on the land at a place**, gives
them **access to the academic field foundations** of the Wampum Narrative Engine — the four grounded
fields, their cited sources, the belts, and the perspective readings — sourced from the installed
**beacon package** so the device holds the knowledge locally and offline.

**How we will know it is achieved:**
- Standing at a registered location, the app surfaces the foundation **anchored to that place** (a belt,
  a field, a reading) — "you access a location, you access the foundation."
- The four fields and their sources are readable **on-device, offline**, straight from the bundled
  beacon (`manifest/fields.json` + `foundations/*.md`).
- A belt renders as a **woven 2D surface** with tappable anchors; each anchor opens its perspective
  readings in **parallel** (the Two Row pattern), with a switcher to focus one.
- The **cultural-protocol notice travels** — it is shown, not buried; the app cannot present belt
  meanings without carrying the governance block.
- The app **does not depend on the studio team** to stay current: it reads whatever beacon version is
  installed, and a beacon update refreshes the foundation.

**Why it is valuable:** It turns the foundation from a repo artifact into a **lived encounter on the
land**. The academic grounding becomes accessible at the place it concerns — a portable, offline,
governance-respecting field-station for the Wampum Narrative Engine.

## Natural Language Functional Description

The app is a **thin presenter over the beacon**. It owns *place → foundation* binding, rendering, and the
governance gate; it owns **no belt authority** — meanings come from the beacon, cited.

### Place-anchored access (the "on the land" core)

A **PlaceAnchor** binds a location to a slice of the foundation:

```
PlaceAnchor := { id, label, geo:{lat,lng,radius_m}|qr|nfc|manual, binds: FoundationRef }
FoundationRef := belt:<id> | field:<id> | source:<id> | reading:{belt,anchor,perspective}
```

- **Access modes:** geofence (you walk into a radius), QR/NFC tag placed at a site, or manual pick — so
  the experience works on the land *and* off it. No network required: anchors and foundation ship with
  the app/beacon.
- **Arriving at a place** opens the bound FoundationRef: the field reader, the belt view, or a specific
  perspective reading — "access a location → access the foundation."
- Place data is **app-owned**, never the beacon's. The beacon stays a pure knowledge carrier.

### Reading the foundation (from the beacon, offline)

- **Field reader.** The four MECE fields from `listFields()` — discipline, summary, primary anchor,
  engine constructs — each opening the full `foundations/<id>.md` and its cited sources via
  `getSourcesFor(id)`. Source links open the citation (or a stored copy when offline).
- **Belt view.** Render `notation` as a woven `W`/`P` surface; `NarrativeAnchor`s are tappable nodes.
  Reuse the studio's node/link vocabulary (Haas's nodes-and-links *is* the belt). Tapping an anchor
  opens its readings.
- **Perspective switcher.** A first-class control, **not a filter** — switching re-presents the anchor
  through ELDER / HOST / GUEST / OBSERVER (open set), shown in parallel and co-valid. (If the
  `two-eyed-perspective-engine` exploration is adopted, Mia/Miette appear as **labelled AI-craft
  readings, after** the relational positions — never in a sacred register.)
- **Living agreement.** Show `CommitmentLog` status (Active / Renewed / Under Review) as renewable state.

### Generation (optional, gated)

The origin artifact uses Gemini for `generateOralHistory(belt, notation, perspective)`. If kept:
- Generation is **L4-gated** by the beacon's governance block: the app declines to fabricate sacred
  content it has no authority to render, and records the refusal.
- Default the device to **read the bundled, cited readings**; treat live generation as an explicit,
  consent-aware extra — never the path that puts words in a keeper's mouth.

## Structural Tension Dynamics

**Current reality:** The foundation is a repo packet + a beacon package. The only app is the origin
Gemini/Android prototype — standalone, with no schema contract, no foundation grounding, no place
anchoring, and no governance gate in the presentation layer. There is no way to *stand somewhere and read
the foundation*.

**Desired outcome:** A place-anchored Android reader that lights up the foundation on the land, offline,
from the installed beacon, with perspective readings in parallel and the cultural-protocol notice
carried, depending on no one to stay current.

**Natural progression:** Consume the beacon as the data layer → render fields/sources/belts offline →
bind places to foundation refs (geo/QR/NFC/manual) → add the parallel perspective switcher → wire the L4
governance gate into both display and any generation → ship a beacon-update path so the device refreshes
as the foundation advances. Each step advances the encounter without ever transferring belt authority to
the app — the loom is presented; the keepers keep the weave.

## Creative Advancement Scenarios

1. **On the land.** A person walks to a riverbank tagged as a Two Row site; the geofence opens the
   Kaswentha belt with the canoe anchor pre-selected, ELDER and HOST readings side by side, the cited
   sources one tap away, the governance notice on screen. No signal needed.
2. **A seminar walk.** A teacher places NFC tags along a path, each bound to a field; learners tap
   through material rhetoric → treaty → perspective → data sovereignty as they walk.
3. **Off the land.** At home, the same person opens the app, picks the Covenant Chain manually, and reads
   the same foundation — the "polish the chain" maintenance reading included.
4. **The beacon brightens.** The studio republishes `@miadi/foundations-wampum-narrative-engine` with an
   advanced field; the next app/beacon update surfaces it — the person's device stays current without the
   studio reaching into it.

## Technical Requirements (supporting infrastructure, not implementation)

- **Data layer = the beacon.** Bundle `@miadi/foundations-wampum-narrative-engine`; read
  `manifest/fields.json` (JSON, no JS runtime needed) and the `foundations/*.md` prose. The app's
  foundation truth is the installed beacon version.
- **Place layer (app-owned):** a `PlaceAnchor` store (geo/QR/NFC/manual), fully offline, never written
  back into the beacon.
- **Belt renderer:** a woven `W`/`P` surface with tappable anchors; reuse studio node/link primitives.
- **Perspective presenter:** parallel-by-default with a focus switcher; co-valid, non-hierarchical.
- **Governance gate:** the beacon `governance` block is shown on any belt-meaning surface; any generation
  path is L4-gated and can decline. Wire to `ocap_compliance_checker` semantics.
- **Offline-first:** foundation, anchors, and cited-source copies available with no network.
- **Beacon-update path:** a clear in-app mechanism to refresh the bundled beacon and re-light the
  foundation.

## Affected / related artifacts

| Artifact | Relationship |
|---|---|
| `@miadi/foundations-wampum-narrative-engine` | The app's data layer / beacon it installs and reads. |
| `ncp-wampum-schema-bridge.spec.md` | Belt/anchor/perspective types the belt view renders. |
| `perspective-prompt-layering.spec.md` | The four-layer reading contract the perspective switcher presents. |
| `two-eyed-perspective-engine.spec.md` | If adopted, adds labelled Mia/Miette AI-craft readings. |
| Origin artifact (`pto-wampum-belt-sequencing-...`) | Reference implementation for belt model + Gemini generation; re-validate against the schema bridge before reuse. |

## Cultural-protocol caution

The app **presents** cited public belt meanings; it never authors, "corrects", or claims authority over
them, and it labels any AI reading as craft, not testimony. Place anchoring must not encode
community-specific or sacred-site knowledge without consent and custodianship review per OCAP/CARE. The
governance notice from the beacon travels into every belt-meaning surface. Build the loom; let the keepers
weave.

## Quality Criteria

- ✅ Creating focus (a place-anchored encounter, not a feature patch)
- ✅ On-the-land access realized (location → foundation), offline-first
- ✅ Beacon-sourced; no dependency on the studio team to stay current
- ✅ Perspectives co-valid and parallel (the Two Row pattern)
- ✅ Governance load-bearing and carried into presentation
- ✅ App owns place + rendering, never belt authority
