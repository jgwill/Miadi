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
- **The join**: a record's `repo` (`owner/name`) and the repository of each commit its
  `links.trace` names (`owner/name@sha`), case-folded, matched to `repository:<owner>/<name>`.
  A session that committed to two repositories appears under both, with the commits it made
  in each (`commits`). Records that name no repository are counted, not shown.

Per session it carries `session_id`, `tmux_session_name`, `status`, the team
(`team_fit.team.id`, else `team`), `mission`, `date` (as YYYY-MM-DD), the titles of `work_completed`, the
ending (`disposition.proposed`, `disposition.decided`) and `links.evidence` refs. The
keeper's descriptions and file lists stay in the record.

When no hub is configured, or the hub clone holds no mapping folder yet, every repository
reads "no mapping yet" and still lists its sessions.

## The address of a capability

Each capability has an address that an episode, an issue, an inquiry, a ceremony
diary entry or a circle turn cites it by (Episode 568, decided by William on
2026-11-01): `miadi-capability://<owner>/<repo>/<kind>/<name>`, for example
`miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check`. `capabilities`
prints it under each row, `capabilityAddress()` makes it, and `findCapability()`
reads the row an address names. In the app it opens
`/capabilities/<owner>/<repo>/<kind>/<name>`; the grammar is
`@miadi/inquiry-weave/references` (`parseCapabilityUri`).

## The address of a feature

A feature is one thing a repository has that serves one platform capability, and an
episode is meant to develop one (jgwill/medicine-wheel#195). Its address is
`miadi-feature://<owner>/<repo>/<slug>`, for example
`miadi-feature://jgwill/dotagents/musical-composition-review`, and it names the row
`feature:<owner>/<repo>#<slug>` of the owner hub's `features.jsonl`.
`findFeature(parts, { hub })` reads that row from the hub (`MIADI_REPOSITORY_MAPPING_HUB`
when `hub` is not given), with the platform capability it realizes, and says in `hub`
whether a hub was read: `no-hub` means this host configures none. `featureAddress()`
makes the address from a row's node id. In the app it opens
`/features/<owner>/<repo>/<slug>`; the grammar is `@miadi/inquiry-weave/references`
(`parseFeatureUri`).

## Capabilities defined in code

A repository that defines capabilities in code, not in files of their own, is read
by a reader written for that file (`CODE_READERS`), never guessed. The first is the
medicine wheel's `cli/skills.ts`, whose 13 skills `mw skill install` writes out as
SKILL.md files.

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

## Capabilities: what a git repository provides

Each repository's packages, CLIs and skills are `capability` nodes of
`@medicine-wheel/capabilities` (`capability:package-…`, `capability:cli-…`,
`capability:skill-…`), and the repository `provides` each one.

```bash
miadi-repomap capabilities jgwill/medicine-wheel   # what does the medicine wheel provide?
miadi-repomap capabilities jgwill/mia-code --clone /src/mia-code   # read it from a clone a person names
miadi-repomap capabilities                          # every capability, and who provides it
miadi-repomap capabilities --stage specified        # what is written down and not built yet
miadi-repomap scan <clone>... --by "<who>"          # read a clone's default branch, print JSONL rows
```

**A repository is read from its clone on this host when there is one** (0.9.0,
jgwill/Miadi#1148). A repository that committed its own `.miadi/capabilities.jsonl` is
shown as that file says, with no intermediate file: `capabilities <owner/name>` and
`show <owner/name>` read the clone named with `--clone`, else the one found under
`MIADI_REPOSITORY_CLONES`, else beside the hub clone (`…/repos/jgwill/jgwill` sits beside
`…/repos/jgwill/<name>`). A folder is the repository's clone only when its `origin`
names it. The clone is read at its default branch as last fetched (`git fetch` first for
today's), its own file first, merged with what the commit's files say, and its rows
replace the shipped rows of that repository. The first line on stderr says which clone,
which commit and whether it holds a file. With no clone the answer is the map's.

Since `@medicine-wheel/developer-repository-mapping` 0.27.20 (format version 5,
jgwill/medicine-wheel#188) a row also says which commands a CLI carries (`carries`),
which CLI a command belongs to, and what reads a capability where no `package.json`
says so (`read by`). A capability still being built is read at `prototype` or
`implementation` when its stage names an issue, a pull request or a branch.

A capability says what it is (its `statement`, read from its files). Since
`@medicine-wheel/capabilities` 0.27.15 it can also say what it achieves for someone
(`achieves`, at most 55 words, signed), where it stands (`stage`: `specified`, `prototype`,
`implementation`, `released` or `retired`, signed and grounded), where its specifications are
(`specifications`, `rise://` addresses) and which issues track it (`issues`, `owner/repo#n`).
A person or an agent states them in the repository's own file with
`mw-repomap capabilities state <kind>/<name> --achieves … --stage … --specification … --issue … --by <who>`;
the scan carries them, `capabilities` and `show` print them, and `--stage <stage>` (or
`unstated`) lists the capabilities at one stage. A capability at stage `specified` is read
even before any code provides it.

Since `@medicine-wheel/developer-repository-mapping` 0.27.16 (format version 3,
jgwill/medicine-wheel#177) a repository also provides applications (kind `app`), and a
capability says where it is hosted (`hosting`: where it runs, who deploys it, where its code
is written when not in this repository, how a change reaches it) and which episodes hold it
(`episodes`). An app is never guessed: a person names its folder with
`mw-repomap capabilities state app/<name> --path <folder> …`, and the scan reads the
`package.json` there. The first is Miadi's review service,
`miadi-capability://jgwill/Miadi/app/miadi-review-service`, a v0 prototype: an agent
reads in its row that the copy in `packages/review-service/app` is replaced at the next
import and that a change is a v0 prompt (jgwill/Miadi#1059).

```bash
miadi-repomap capabilities jgwill/Miadi --stage prototype   # the prototypes, where each runs and how a change reaches it
```

`scan` takes a repository's own `.miadi/capabilities.jsonl` first when the commit holds one,
merged with what the commit's files say. Anyone writes that file with
`npx @medicine-wheel/developer-repository-mapping capabilities scan --write`, which is where the
scan now lives, so it runs without the Factory. `scan` reads a repository's default branch
(`origin/HEAD`) from git objects, never its
working tree, so a clone on another branch or with edits of its own reads the same. It reads
the packages the repository declares (`workspaces`, or `pnpm-workspace.yaml`), each
package's `bin`, every `SKILL.md` outside `node_modules` and archives, and what a file is
read for by a reader written for it: the medicine wheel's skills in `cli/skills.ts`, and the
decision of which model a mission runs on in Miadi's `packages/connector/src/claude-models.ts`
(`miadi-capability://jgwill/Miadi/decision/miadi.claude_model_routing`, kind `decision`,
jgwill/Miadi#1030). A statement is the
file's own description, kept only within 55 words; longer, the row is `needs-resolution`
without one. Every row names the commit it was read at and stays `pending` until a person
reads it.

The package ships a scan of `jgwill/Miadi` and the three lineages (`avadisabelle/coaia-narrative`,
`jgwill/coaiajs`, `jgwill/medicine-wheel`), regenerated with
`node scripts/ship-capabilities.mjs <scan.jsonl> <scan.log> <packages.jsonl>` (and the host readings with `node scripts/ship-hosts.mjs <hosts.jsonl>`). A host's capability map
(`--capabilities` or `MIADI_REPOSITORY_CAPABILITIES`) is read first; the first source to name
a capability speaks for it.

`--capabilities` and `MIADI_REPOSITORY_CAPABILITIES` take a **capability map**: one row per
capability and provider, with `nodeId`, `name`, `providedBy` and its attribution. This
command writes one:

```bash
mw-repomap capabilities map <clone>... --out map.jsonl      # or --root <folder of clones>
miadi-repomap capabilities <owner/name> --capabilities map.jsonl
```

A repository's own `.miadi/capabilities.jsonl` is not a map: its rows hold `kind`, `name`
and `address`, and are read with the commit they sit in. Given that file, the command says
so in one line and exits 1. Any file or clone that could not be read ends `capabilities`
with exit 1.

In the app: `GET /api/repositories/capabilities[?repository=owner/name]` answers with the
capabilities and their `provides` edges, `GET /api/repositories/{owner}/{name}` carries them,
and the repository page's Lineage card lists them by kind.

## Which capabilities a commit changed

```ts
import { capabilitiesOfCommit } from "@miadi/relational-git-repository-mapper";
capabilitiesOfCommit("jgwill/Miadi@b746c9a4", "/a/src/Miadi").capabilities.map((c) => c.address);
// → miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave, miadi-capability://jgwill/Miadi/package/miadi-project
```

Given `owner/name@sha` and a local clone whose `origin` is that repository (GitHub, or a
host's own git server), it reads the commit against its first parent and answers the
registry's rows whose defining files changed: for a package or an app any file in its folder
(a file counts for the deepest package or app folder that holds it), for a CLI its `bin` entry point (and
for a `dist/<x>.js` entry its `src/<x>` source), for a skill its `SKILL.md`. A lockfile, and
a `package.json` whose version or dependency ranges alone moved, define nothing, so a commit
that changes only those answers `skipped: "versions-only"`. Each answer carries an
attribution of `@medicine-wheel/capabilities` with revision `pending`, grounded in the commit
and its files. It never fetches: a clone that does not hold the commit, or whose origin names
another repository, is refused (`CommitReadError`). `changedCapabilities` is the pure half.

A record's `capabilities[]` is read back: `capabilitySessions(address, records)` lists the
sessions whose record names a capability, each with every entry its record holds for it
(`entries`: relation, version, evidence, in the record's order), and `findCapability(parts, { sessions: true })`
carries them. The app's `/api/repositories/capability` answers them to the write tier only.

## Where a repository lives

A name like `jgwill/episodes` does not say where the repository is. `miadi-repomap where`
checks each repository the mapper names: on GitHub (with a token from `GH_TOKEN`,
`GITHUB_TOKEN` or `gh auth token`, so a private one is seen), else as a bare repository on
this host (`/srv/git`, or `MIADI_HOST_GIT_ROOTS`). Each reading says `github`, `host-git`,
`missing` (a 404 a token could have seen, and no bare repository) or `unchecked`. Only a
GitHub repository gets a GitHub link. `list` and the `/repositories` page set the missing
ones apart: a session record named a repository that does not exist, and the record is what
needs correcting. The package ships the readings of its last check; a host's own
(`where --write <file>`, read through `--hosts` or `MIADI_REPOSITORY_HOSTS`) come first.

## What a version bump touches

```bash
miadi-repomap impact @miadi/hooks-interpreter --bump minor
```

The scan reads each package's version and the ranges it declares on other packages it
read, across repositories. `impact` answers what a package consumes (upstream), who
consumes it, directly and through others (downstream), and with `--bump`, what each direct
consumer needs: nothing (its range already reaches the new version), a wider range, or a
new release because `workspace:*` and `workspace:^` publish the version current at the
time. In the app: `GET /api/repositories/impact?package=…&bump=…`.

## Episodes

A repository's view lists the episodes its sessions worked in, as their inventory records
name them (`miadi-chronicle://<number>`), linked to the chronicle page.

## Configuration

| variable | default | |
|---|---|---|
| `MIADI_REPOSITORY_MAPPING_HUB` | none | a hub clone (`…/jgwill/jgwill`) or its mapping folder |
| `MIADI_SESSION_INVENTORY_DIR` | `~/workspace/.mino/session-inventory` | the inventory records |
| `MIADI_REPOSITORY_LINEAGE` | none | a lineage JSONL read before the shipped rows |
| `MIADI_REPOSITORY_CAPABILITIES` | none | a capability map (`mw-repomap capabilities map --out`) read before the shipped rows |
| `MIADI_REPOSITORY_CLONES` | the folders around the hub clone | where a repository's clone is looked for, colon-separated: each holds `<owner>/<name>` or `<name>` |
| `MIADI_REPOSITORY_HOSTS` | none | a where JSONL (`where --write`) read before the shipped readings |
| `MIADI_REPOSITORY_PACKAGES` | none | a package readings JSONL (`mw-repomap capabilities map --packages`) read before the shipped ones |
| `MIADI_HOST_GIT_ROOTS` | `/srv/git` | where `where` looks for bare repositories, colon-separated |

## CLI

```bash
miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--clone <path>] [--json]
miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]
miadi-repomap capabilities [<owner/name>] [--stage <stage>] [--capabilities <file>] [--clone <path>] [--json]
miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>] [--packages <file>]
miadi-repomap where [<owner/name>...] [--write <file>] [--json]
miadi-repomap impact <package> [--bump major|minor|patch] [--json]
```

Exit codes: 0 done, 1 `show`: the repository is in no hub, no record and no lineage; `capabilities`: a file or a clone could not be read, 2 usage error.

## Library

```ts
import { repositoryListing, repositoryDetail, sessionsByRepository, repositoryView } from "@miadi/relational-git-repository-mapper"
```

`sessionsByRepository`, `repositoryView` and `listRepositories` are pure;
`repositoryListing` and `repositoryDetail` read the hub and the inventory.

In the Miadi app: `GET /api/repositories`, `GET /api/repositories/{owner}/{name}` (write
access, as session missions are), and the pages `/repositories` and
`/repositories/{owner}/{name}`.
