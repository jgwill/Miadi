# @miadi/relational-git-repository-mapper agent notes

`README.md` ships to npm and holds behaviour and configuration. This file holds the
repository-specific provenance (`packages/AGENTS.md`, jgwill/Miadi#685).

## Relations

### Repository mapping and sessions

- The owner hub example is `jgwill/jgwill`, a meta hub that registers other hubs.
  With clones kept together, `…/repos/jgwill/jgwill` sits beside `…/repos/jgwill/<name>`.
  `jgwill/Miadi` is the original repository-name example and `jgwill/episodes` the
  example of a name whose hosting must be checked.
- jgwill/Miadi#993 relates the session join, episodes in inventory records,
  `capabilitiesOfCommit` and the sessions listed against a capability. Its
  inventory evidence and capability-registry work belong to Episode 568
  (`miadi-chronicle://568`).

### Capability and feature addresses

- William decided the `miadi-capability://<owner>/<repo>/<kind>/<name>` address in
  Episode 568 (`miadi-chronicle://568`) on 2026-11-01. The example is
  `miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check`.
- The feature address section cites jgwill/medicine-wheel#195 for the relation
  between a repository feature, the platform capability it realizes and the
  episode meant to develop it. Example
  `miadi-feature://jgwill/dotagents/musical-composition-review`.

### Code readers and capability kinds

- The first `CODE_READERS` entry was for `jgwill/medicine-wheel`, `cli/skills.ts`,
  whose 13 skills `mw skill install` writes out as `SKILL.md` files.
- jgwill/Miadi#1030 grounds the decision kind and the code reader for the Factory's
  choice of model for a mission, in `packages/connector/src/claude-models.ts`.
  Its address is `miadi-capability://jgwill/Miadi/decision/miadi.claude_model_routing`.

### Shipped lineage

The shipped rows (`src/shipped-lineage.ts`) come from William's word in Episode 297
(`miadi-chronicle://297`, screenwalk 2610221013, 10:03–11:21).

- `jgwill/coaiajs` learned from `avadisabelle/coaia-narrative`.
- `jgwill/medicine-wheel` learned from `avadisabelle/coaia-narrative`.
- `jgwill/medicine-wheel` learned from `jgwill/coaiajs`.

None depends on another. Each row is `pending` until William reads it.

### Reading clones, capability rows and prototypes

- jgwill/Miadi#1148 (mapper 0.9.0) grounds reading a repository's committed
  `.miadi/capabilities.jsonl` from a local clone, the clone search order,
  and the distinction between its own file and the capability-map format
  accepted by `--capabilities`. It also grounds the non-zero exit on a read failure.
- jgwill/medicine-wheel#188 (`@medicine-wheel/developer-repository-mapping` 0.27.20,
  format version 5) grounds the CLI command relations (`carries`, the owning CLI,
  and `read by`) and the visibility of capabilities under construction when
  their stage is grounded in an issue, pull request or branch.
- jgwill/medicine-wheel#177 (`@medicine-wheel/developer-repository-mapping` 0.27.16,
  format version 3) grounds `app`, `hosting` and `episodes` in the capability rows.
- jgwill/Miadi#1059 grounds the first `app`, Miadi's review service
  (`miadi-capability://jgwill/Miadi/app/miadi-review-service`). At stage `prototype`,
  its row says that the copy in `packages/review-service/app` is replaced at the
  next import and a change is a v0 prompt. See `packages/review-service/AGENTS.md`.

### Shipped capability, package and host readings

The package ships scans of `jgwill/Miadi` and the three repositories in the lineage
(`avadisabelle/coaia-narrative`, `jgwill/coaiajs`, `jgwill/medicine-wheel`). Regenerate
the shipped readings from this package's folder with

```bash
node scripts/ship-capabilities.mjs <scan.jsonl> <scan.log> <packages.jsonl>
node scripts/ship-hosts.mjs <hosts.jsonl>
```
