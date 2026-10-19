# @miadi/relational-repository-mapper

A repository as Miadi sees it: the rows its owner's hub holds, beside the agent sessions
that worked in it.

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

## Configuration

| variable | default | |
|---|---|---|
| `MIADI_REPOSITORY_MAPPING_HUB` | none | a hub clone (`…/jgwill/jgwill`) or its mapping folder |
| `MIADI_SESSION_INVENTORY_DIR` | `~/workspace/.mino/session-inventory` | the inventory records |

## CLI

```bash
miadi-repomap list [--hub <path>] [--inventory <dir>] [--json]
miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--json]
```

Exit codes: 0 done, 1 the repository is in no hub and no record, 2 usage error.

## Library

```ts
import { repositoryListing, repositoryDetail, sessionsByRepository, repositoryView } from "@miadi/relational-repository-mapper"
```

`sessionsByRepository`, `repositoryView` and `listRepositories` are pure;
`repositoryListing` and `repositoryDetail` read the hub and the inventory.

In the Miadi app: `GET /api/repositories`, `GET /api/repositories/{owner}/{name}` (write
access, as session missions are), and the pages `/repositories` and
`/repositories/{owner}/{name}`.
