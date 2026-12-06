# Synthesis

Question: are the engineer / ceremony / story "universes" perspectives on one event, with "universe"
belonging to the creator and what the creator makes? (avadisabelle/coaia-narrative#56)

## Rulings — William, 2026-09-22

| code | ruling |
|---|---|
| D1 | yes: the three readings of one event are perspectives, not universes |
| D3 | finish the move to `domain` |
| R1 | the ceremony perspective does not need K'é or Hózhó; take them out of generated ceremony code |
| episode | 350, "A Perspective Is Not a Universe" |
| renames | William's go, 2026-09-22: W1 plain guard word, W2 bare values, W5 technical docs only, W9 delete the multiverse stubs, W10 portfolio O1, W11 the order in `cross-repo/README.md`; W3, W4, W6, W7 per each repo file; W8 applied after Mia's review. Status: `cross-repo/README.md` |

## F1 — the first half holds in every field

Three independent fields name several readings of one event with a perspective term and never with
"universe":

- narratology: perspective, point of view, multiple internal focalization, multiperspectivity
  (Genette, Niederhoff, Hartner, Nünning) — `lanes/narratology.md`
- systems engineering: stakeholder perspective, viewpoint, view (ISO/IEC/IEEE 42010, Kruchten, Zachman,
  Finkelstein) — `lanes/systems-and-naming.md`
- relational epistemology: "the gift of multiple perspective" (Elder Albert Marshall, Mi'kmaw), *Diné
  Perspectives* (Lee, Diné authors), situated "views from somewhere" (Haraway) — `lanes/relational-epistemology.md`

The traditions that do say "worlds" agree on this case by their own criteria. Ryan's private worlds orbit
one textual actual world. Possible worlds are alternative states of affairs, and here there is one actual
webhook. de la Cadena and Blaser keep "worlds" for cases where the object itself differs.

## F2 — the second half holds, with an owner problem

Narratology reserves "storyworld", "Secondary World" and "universe" for the made thing (Tolkien, Wolf,
Genette's diegesis; Marvel's universe is "created by Marvel Studios"). Engineering shows the same creator
sense in Roblox's universe, the game a creator makes. Two limits apply:

- readers co-construct storyworlds (Herman, Ryan and Thon), and shared worlds have many authors (Wolf);
- the Indigenous-authored sources name a Creator but describe creation as ongoing and relational. William's
  claim about "universe" is his own position and is recorded that way, not attributed to any nation.

## F3 — the repo already knew

- The seed text of 2025-12-01 said each world reads the event "through its unique lens"
  (`lanes/local-lineage.md`).
- William wrote on 2025-12-13, twice, that these are not universes but "abstract class types", and held
  the question open under Fritz's delaying-resolution principle (`stories/multiverse_3act_2512012121/CLAUDE.md:15`,
  `README.md:4`).
- The code types each universe as a `UniversePerspective`, and the live-story-monitor spec has a
  "Perspective" column (`inventory.md`).
- The terminal runtime already renamed its own "universe" to `domain` and reserved the word.

## F4 — the defect is a homonym

One word carries four concepts in this repo: the three readings (A, B, C), a terminal grouping (D), a
created world (E1) and Dramatica's class (E2). Naming research calls one name for several concepts a
homonym and finds that it slows and misleads readers (Deissenboeck and Pizka). The metaphor also carries
entailments: complete, separate, self-contained, own laws. Those hide what the model needs, that the three
readings share one event and are worth comparing (`lanes/terms.md`).

## D1 — proposed term: `perspective`

All three external lanes rank it first, and the code already uses it.

| today | proposed |
|---|---|
| `Universe`, `UniverseType`, `CrossAttentionUniverse` | `PerspectiveType`, `CrossAttentionPerspective` (N1) |
| `UniversePerspective` | `PerspectiveReading` (the per-event result), since the type already holds one perspective's reading |
| `ThreeUniverseState`, `ThreeUniverseAnalysis` | `ThreePerspectiveState`, `ThreePerspectiveAnalysis` |
| `leadUniverse`, `lead_universe`, `activeUniverse` | `leadPerspective`, `lead_perspective`, `activePerspective` |
| "three-universe analysis" | "three-perspective analysis" |

The values `engineer`, `ceremony`, `story_engine` stay. The names are proposals, and William and Guillaume
decide them.

**N1 — no bare `perspective` key in shared records.** The cross-repository survey found three existing
meanings of the bare word: avalangstack already exports a different `Perspective` type (a story-schema
type); `@medicine-wheel/storage-provider` uses `perspective: 1` as a schema-version key on
`PlanPerspectiveRecord`; NCP uses `perspectives` for Dramatica's four throughlines. So types use
`PerspectiveType`, fields use `lead_perspective` / `leadPerspective`, and stored lists use
`perspective_types`. A bare `perspective` or `perspectives` key is never written into a shared record.
Where a `cross-repo/` file proposes a bare key, N1 overrides it.

Alternatives considered: `viewpoint` fits the enum but not the per-event result; `view` clashes with UI
and SQL views; `lens` implies write-back in functional programming; `account` and `reading` are plain
English with little grounding; `world` and `standpoint` were rejected by the lanes.

## D2 — where "universe" stays

- **E1, the creator's worlds.** The multiverse story series, the TV-series article, and the stories William
  named in 2025 as the concrete instances: "Tushell's Journey", "Miadi Chronicles", "Project Chimera". In his
  sense the Miadi Chronicle is a universe, one a creator makes.
- **E2, Dramatica's Universe class** in `@miadi/ncp-story-studio`. It is an external standard vocabulary.
- **F, dated records.** `.pde/`, `.mia/`, `archives/`, issue mirrors. They are history.
- **What `story_engine` produces.** A story told from an event can be its own created universe (Genette's
  metadiegesis). The reading is a perspective, and its product may be a universe. They get separate names.

## D3 — the terminal sense

Code already moved it to `domain`. The systems lane notes that once the three readings leave "universe",
the homonym is gone, and `domain` brings its own clashes (DDD, DNS). The leftover aliases and the
`universe-context-state` schema can close jgwill/Miadi#337, or William can keep `universe` for the
terminal grouping of his own projects, which fits his creator sense (`rispecs/tide-runtime/00-tide-runtime-v1.spec.md:12`:
"William develops in parallel across multiple 'universes'"). **Ruled 2026-09-22: finish the move to `domain`.**

## R1 — relational cautions for the ceremony perspective

- Do not name the three perspectives Two-Eyed Seeing, Three-Eyed Seeing or Etuaptmumk.
- A ceremony perspective generated by code must not claim to enact K'é or Hózhó (coaia-narrative handlers
  invoke them). This is outside #56 but the same revision touches it.

## Migration order

1. Specs, docs and agent guidance (B, C, llms-txt, `llms-tushell.md`): new term, old term named once as
   historical.
2. Types with deprecated aliases (A): `/** @deprecated */ type UniverseType = PerspectiveType`.
3. HTTP and MCP: accept `universe` and `perspective`, emit `perspective`.
4. Persisted keys (`lead_universe`, `universes`, `threeUniverseAnalysis`): readers accept both, writers emit
   the new key, with a dated transition period.
5. Published packages: `@miadi/code` deprecates in a minor release and removes in a major. The terminal
   field `universe_id` in `@miadi/hooks-core` follows D3.
6. The public URL `/docs/kids/three-universes` gets a redirect.

## Predictions, scored

Held in `PREDICTIONS.md` (commit `46512959`) before the lanes returned.

| | prediction | outcome |
|---|---|---|
| P1 | narratology supports both halves, Uspensky closest | right, with the co-construction limit I did not expect |
| P2 | systems engineering supports; "universe of discourse" fits the terminal rename | right; the lane went further: the terminal rename is optional once the homonym is gone |
| P3 | relational mixed, perspective adequate, a warning on ocular bias | right on the verdict and the Jay critique; missed the Creator reframing and the K'é/Hózhó caution |
| P4 | entered through coaia-narrative, late 2025 | wrong on the route: Miadi came first (2025-12-04), coaia-narrative followed (2025-12-13) |
| — | a lane proposes another term | partly: "account", "lens", "relation" were argued, none ranked above "perspective" |
| — | story content keeps "universe" | right, and William's own 2025 note names the stories as the universes |

## Extended 2026-11-30

`universes-domains-and-the-engineer.md` extends this synthesis at Guillaume's request. It changes none of
the rulings above.

- **What it adds.** His words in the dance of 2026-11-29: whatever universe a creator makes, an engineer
  is needed, and the domain of ceremonial technology (GW4, GW5). The factory's three domains, Creative,
  Ceremonial and Engineering, beside the three perspectives (EF3 to EF5). The state of the Story Architect
  (EF12 to EF17).
- **What it finds.** `domain` now carries several senses in this repository, among them the terminal
  grouping D3 ruled on and the factory's three domains, and a sibling packet reads D3 as covering both
  (EF6, EF7). That is the defect F4 names, on another word.
- **What it reads, as readings.** A universe varies and holds creations. A domain is a kind of work every
  universe needs. A perspective is a reading of one event. A perspective and a domain match by name and
  are different kinds (RM3, RM4).
- **What stays open.** What the engineer does (OQ1), and five more questions (OQ2 to OQ6). Q-D stays open.
