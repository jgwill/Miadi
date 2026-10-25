# @miadi/relational-git-repository-mapper

A git repository as Miadi sees it: the rows its owner's hub holds, beside the agent
sessions that worked in it.

**"Repository" in this package always means a git repository**: a project such as
`jgwill/Miadi`, cloned, committed to, pushed. It never means a database repository: not
the DDD Repository pattern, not a Data Mapper, not a persistence layer. Nothing here
stores records in a database. The name leaves out GitHub on purpose: today the owners
and names are GitHub's, and the mapping is meant to hold other git hosts too.

Formerly `@miadi/relational-repository-mapper` (0.1.x, deprecated on npm in favour of this
package). The CLI keeps its name, `miadi-repomap`.

- **The rows** come from a repository mapping hub, read with
  [`@medicine-wheel/developer-repository-mapping`](https://www.npmjs.com/package/@medicine-wheel/developer-repository-mapping):
  `<owner>/<owner>/.miadi/repository-mapping/`, and for a meta hub (`jgwill/jgwill`) every hub
  it registers. Lifecycle, purpose, git drift, features, relations.
- **The sessions** come from the witness team's session inventory, read with
  `@miadi/hooks-interpreter` (`readInventoryRecords`): one record per Claude session.
- **The join**: a record's `repo` (`owner/name`), case-folded, matched to
  `repository:<owner>/<name>`. Records without a `repo` are counted, not shown.

Per session it carries `session_id`, `tmux_session_name`, `status`, the team
(`team_fit.team.id`, else `team`), `mission`, `date` (as YYYY-MM-DD), the titles of `work_completed`, the
ending (`disposition.proposed`, `disposition.decided`) and `links.evidence` refs. The
keeper's descriptions and file lists stay in the record.

When no hub is configured, or the hub clone holds no mapping folder yet, every repository
reads "no mapping yet" and still lists its sessions.

## Lineage: which git repository learned from which

A lineage is not a dependency. `learned-from` says that one repository took what another
explored and carries it on its own, sometimes with another way of knowing, without
importing it. Dependencies (`consumes`) stay in the owner hubs.

```bash
miadi-repomap lineage jgwill/medicine-wheel   # what did the medicine wheel learn from?
miadi-repomap lineage                          # every lineage, the whole forest
```

The rows this package ships come from William's word in Episode 297
(screenwalk 2610221013, 10:03–11:21): `jgwill/coaiajs` learned from
`avadisabelle/coaia-narrative`, and `jgwill/medicine-wheel` learned from both. None
depends on another. Every row is `pending` until William reads it. A host adds or corrects
rows with a JSONL file (`--lineage <file>` or `MIADI_REPOSITORY_LINEAGE`), read first: the
first file to name a pair speaks for it. Each row carries the attribution of
`@medicine-wheel/capabilities`, a `description` of at most 55 words, and
`"type": "learned-from"`.

In the app: `GET /api/repositories/lineage[?repository=owner/name]`, and the `lineage`
field of `GET /api/repositories/{owner}/{name}`, shown as a Lineage card on its page.

## Configuration

| variable | default | |
|---|---|---|
| `MIADI_REPOSITORY_MAPPING_HUB` | none | a hub clone (`…/jgwill/jgwill`) or its mapping folder |
| `MIADI_SESSION_INVENTORY_DIR` | `~/workspace/.mino/session-inventory` | the inventory records |
| `MIADI_REPOSITORY_LINEAGE` | none | a lineage JSONL read before the shipped rows |

## CLI

```bash
miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]
```

Exit codes: 0 done, 1 `show`: the repository is in no hub, no record and no lineage, 2 usage error.

## Library

```ts
import { repositoryListing, repositoryDetail, sessionsByRepository, repositoryView } from "@miadi/relational-git-repository-mapper"
```

`sessionsByRepository`, `repositoryView` and `listRepositories` are pure;
`repositoryListing` and `repositoryDetail` read the hub and the inventory.

In the Miadi app: `GET /api/repositories`, `GET /api/repositories/{owner}/{name}` (write
access, as session missions are), and the pages `/repositories` and
`/repositories/{owner}/{name}`.
