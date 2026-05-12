# Issue Drafts

## Parent PDE Lineage Issue

Repository: `jgwill/Miadi`
Created: `jgwill/Miadi#296`

Title:

```text
IronSilk PDE lineage for AGENTS mission contract
```

Body:

```markdown
## Context

Guillaume asked for the IronSilk `AGENTS.md` mission work to begin with a parent
PDE and child PDE tree, preserving the original input rather than reducing it to
a cleaned-up plan.

This issue anchors the PDE lineage before content edits begin. Each future edit
step should be committed with this issue reference so the evolution can later be
studied as an orchestration-kit / LangChain / LangGraph decomposition example.

## Desired State

IronSilk has a traceable instruction-evolution workflow:

- original prompt preserved as parent PDE
- child PDEs created for each major aspect
- QMD evidence and ambiguity resolution captured before edits
- each content-edit step committed as a reconstructable study unit
- parent issue comments record the evolution path

## Initial PDE Artifacts

- Parent PDE: `0f14dbde-7621-4dc5-92c1-e67a4ff428b3`
- Local path: `.pde/2605041038--0f14dbde-7621-4dc5-92c1-e67a4ff428b3/`
- Child PDE count: 12
- Experiment dossier: `.mia/ironsilk-pde-orchestration-archaeology/`

## Related

- `jgwill/Miadi#250` - Hermes Agent Runtime boundary
- `jgwill/Miadi#252` - `rispecs::miadi-agent`
- `jgwill/Miadi#288` - Hermes Navigator / QMD discoverability
- `jgwill/Miadi#239` - milestone-aware chart routing and PDE chain orchestration
- `jgwill/Miadi#261` - MiaClaw cross-instance collaboration
- `jgwill/Miadi#262` - self-referential loops survey
- `miadisabelle/workspace#37` - `qmd://` Terminator handler
- `miadisabelle/workspace#38` - `qmd://` system handler

## Action Steps

- [ ] Commit the initial parent and child PDE artifacts.
- [ ] Commit the `.mia` archaeology dossier.
- [ ] Run the next QMD pass against open ambiguities.
- [ ] Evolve parent/child PDEs only after evidence is recorded.
- [ ] Commit each content-edit step with this issue reference.
- [ ] Promote accepted outcomes into `AGENTS.md`, RISE specs, or runtime docs.

## Structural Tension

Current reality: complex intent is usually flattened into a plan, losing the
implicit desires and discarded material.

Desired state: the decomposition process itself becomes inspectable, versioned,
and reusable as a future orchestration pattern.
```

## `.mia` Experiment Issue Candidate

Repository: `jgwill/Miadi`

Title:

```text
Document IronSilk PDE archaeology dossier as orchestration-kit seed
```

Intent:

Open this only if the `.mia/ironsilk-pde-orchestration-archaeology/` folder
becomes a separate workstream from the parent PDE issue.

## `miaco` Bug Candidate

Repository: `jgwill/mia-code`
Created: `jgwill/mia-code#50`

Title:

```text
miaco decompose list crashes on legacy PDE entries without id
```

Observed:

`miaco decompose list` printed several entries, then crashed:

```text
TypeError: Cannot read properties of undefined (reading 'substring')
```

The crash occurred in `dist/commands/decompose.js` while calling
`item.id.substring(0, 8)`.

Expected:

`miaco decompose list` should skip malformed/legacy entries, display a fallback
identifier, or print a warning without aborting the full list.

Reproduction context:

- Working directory: `/usr/local/src/ironsilk`
- Command: `miaco decompose list`
- Environment: Node.js `v22.21.1`
- Local `.pde/` contains a mix of folder-based records and older flat JSON/MD
  records.
- Related lineage: `jgwill/Miadi#296`
