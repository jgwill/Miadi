# RISE Spec: Composition → Chronicle Episode

Companion specs (the neighbouring lanterns of this workstream):
- `@miadi/inquiry-weave:rispecs/medicine-wheel-registration.spec.md` — the relation-registration side
- `packages/passages/rispecs/mkepisode.spec.md` — the episode-authoring side

Status: **implemented in v0.1** — `musical-composition-to-episode weave` (bin renamed
from `composition` under the 2026-08-09 three-roles ruling,
`rispecs/capture/capture-vocabulary.spec.md` §3.1) creates the vessel via
inquiry-weave, relates both sides, and overlays provenance onto `episode.yaml`.

## Reverse Engineering (current reality)

- A composition is a **directory** on an Android/Termux device, under
  `$HOME/compositions<workspace-suffix>/`. `composition.json` materializes lazily
  on the first edit; a folder with no manifest is a valid composition.
- The sole writer is `gmtermux/web/pixel-recorder.js`, a single-file Express +
  socket.io server on port 8768. It writes with `fs.writeFileSync`, 2-space
  indent, no atomic rename, no lock, and **no schema version field**.
- The manifest carries two layers. The **songwriting layer** — `chords`,
  `sections`, `rhythm`, `bpm`, `bpmDetected`, `key`, `capo` — is the app's
  original purpose. The **intake layer** — `clips`, `texts`, `images`, `midi` —
  is what episode work actually uses. In the observed corpus every musical field
  sits at its default: the composition has been repurposed as an episode intake
  vessel while its musical scaffolding remains structurally present.
- `texts[].content` inlines the full transcript, duplicating a sidecar `.txt`
  with no reconciliation. `texts[].source` is a soft foreign key into
  `clips[].filename`, enforced on the recorder write path and not on the manual
  one.
- Slugs are non-uniform (`ep097-…`, `111-…`) and carry an unparsed folk
  relational grammar: `mut4epNNN` ("mutation of"), `rel2epNNN` ("relates to"),
  alongside the hand-written `branchOf` and `relatedEpisodes` fields.
- Nothing in gmtermux code speaks weave, chronicle, or passages. The `.weave.yaml`
  files present in three composition folders were written by the external
  `inquiry-weave` CLI. `passages` appears in the repository exactly once, inside
  an ABC-notation comment.
- `@miadi/episodic-memory-schema@0.2.0` observed `composition.json` already, but
  swept all seven musical fields into `unmappedFields` and had no `midi` or
  `video` artifact kind — `.mid` and `.mp4` clips were labelled `audio`.
- Episode 097 shows the crossing performed **by hand**: its `episode.yaml` carries
  `source_composition{path, role, manifest, source_manifest_sha256}`, a `lineage`
  block, `issue_anchors`, and a `projection` block under contract
  `miadi.artifact-ref.v1`. No package modelled any of it.

## Intent

A recording made on a phone and an episode in the chronicle become **the same
work seen from two sides**, without either side rewriting the other. The
musician keeps the composition; the chronicle gains its provenance. What was
done by hand for Episode 097 becomes a contract any composition can travel.

The crossing is a projection, not a promotion. It proposes; the chronicle rules.

## Specifications (desired state)

- `readComposition(dir)` loads a composition folder and observes it. It is the
  only place in the package that touches a composition, and it only reads.
  `relativePath` is always `<slug>/composition.json`, so the same composition
  read from a phone and from a workstation observes identically.
- `classifyComposition(source)` returns one of `current-ui-ready`,
  `compatible-legacy`, `repairable`, `unsafe-or-ambiguous`, with reasons, and
  `mutated: false` stated rather than implied.
- `projectEpisodeOverlay(...)` maps the observation onto episode provenance:
  `relations[branch-of]` → `lineage.branch_of`, `relations[related-to]` →
  `lineage.relates_to`, `artifacts[]` → `artifacts`, manifest hash →
  `source_composition.source_manifest_sha256`. Output is always
  `projection.canonical: false`.
- `suggestedEpisodeNumber(source)` is separate from the overlay so that using a
  slug-derived number is always a caller's explicit act.
- `weaveComposition(...)` resolves or scaffolds the episode **via inquiry-weave**,
  relates both sides **via `relate()`**, then overlays provenance onto
  `episode.yaml`. `--dry-run` computes everything and writes nothing.
- The overlay replaces only `source_composition`, `projection`, and
  `composition_musical`. `lineage` is written only when absent. Every other key
  in `episode.yaml` is left exactly as found.
- `@miadi/episodic-memory-schema@0.3.0` adds, purely additively: `midi` and
  `video` artifact kinds, `EpisodeObservation.musical`, and the export of the
  shared path/identity helpers so this package does not fork a second copy of
  the traversal validator.

## Structural Tension

**Current reality:** the composition folder and the episode vessel are two
records of one act of work, joined only by hand-written YAML and a convention
about folder names.

**Desired outcome:** the join is a contract — readable, classifiable,
reversible, and honest about being derived.

The tension resolves through delegation rather than duplication: every episode
filesystem primitive stays in inquiry-weave, every observation stays in the
schema package, and this package holds only what neither will own — the loader,
the classifier, and the decision to project.

## Exportation

Invariants this package carries outward:

1. Reading a composition never modifies it.
2. Creating or relating an episode never creates or modifies composition content.
3. `weave: 1` is never bumped; provenance travels in `episode.yaml`.
4. An episode number is never derived from a slug without explicit confirmation.
5. A composition-derived episode remains resolvable by plain `inquiry-weave
   status`, with no composition-specific marker required.
6. The dependency direction is one-way: composition may import inquiry-weave and
   the schema; neither may import composition.

## Deferred

- **Projection to authored `EpisodicMemory`.** The schema requires `sessionId`,
  `openedAt`, `charter.purpose`, and consent decisions. A composition supplies
  none. Authoring them is a decision that needs a human in the circle.
- **Syncing composition media into the episode.** `syncArtefact` already exists
  in inquiry-weave; wiring it here is a separate consent question, since it
  copies a musician's recordings into a shared ledger.
- **Parsing the `mut4epNNN` / `rel2epNNN` folk grammar** into typed lineage.
  The vocabulary is real and in use, but formalizing it should be a decision
  made with its author, not inferred from three folder names.
