# RISE: `mkepisode` Chronicle Episode Vessel

> **Status: promoted to implementation (JavaScript surface) — 2026-07-15, Ref: jgwill/Miadi#483.**
>
> The `mkepisode` bin now ships in the `passages` npm package
> (`js/mkepisode.js` → `js/lib/mkepisode.js`), consuming `scaffoldEpisode` /
> `resolveEpisode` / `resolveEnv` from `@miadi/inquiry-weave` as the single
> canonical scaffold. Per §5's one-canonical-implementation rule the Python
> distribution does not expose `mkepisode` yet. Publication remains a separate
> decision (`publish.sh`).

## Reverse Engineering

### Current reality

`packages/passages` describes itself as the narrative formulation engine for
the Miadi Chronicle: a future bridge from chronological episodes and branch-map
data into narrative forms such as Twine/Twee. The package is still explicitly
an early-stage placeholder.

Its two published surfaces currently mirror that placeholder:

- The JavaScript package is `passages@0.1.2`. Its `passages` bin runs
  `js/index.js`, which only prints a platform-wrapper message. It exports no
  episode-creation library API and has no working test suite.
- The Python package is `passages==0.1.2`. Its `passages` console script calls
  `passages.__main__:main`, which prints the same placeholder message. It has no
  dependencies and exports only `__version__`.
- The root, JavaScript, and Python READMEs present the same narrative purpose,
  installation commands, and placeholder status.
- `publish.sh` keeps the READMEs aligned and publishes both distributions, but
  there is no shared runtime contract ensuring behavior parity between them.

The Miadi Chronicle already stores heterogeneous episode directories under
`/srv/miadi/episodes/miadi-chronicle`. Recent manifests establish the durable
identity pattern:

```text
<YYYY-MM-DD>-episode-<number>-<slug>/episode.yaml
```

Existing `episode.yaml` files commonly carry `episode`, `title`, `slug`, `date`,
`series`, `status`, `type`, lineage, issue anchors, source references, and
artifact declarations. There is no `mkepisode` command in Passages today and no
single package-owned contract for creating a minimal episode vessel with a goal
and references.

The planned `@miadi/inquiry-weave` boundary is adjacent but different. Its
exported `scaffoldEpisode` function is the composition seam for a standard
episode directory, while inquiry-weave owns relation metadata and inquiry
synchronization. It must continue to accept pre-existing Chronicle episodes
regardless of which tool created them.

### Structural tension

Passages is named for Chronicle formulation but cannot yet create the episode
vessel from which narration begins. Inquiry-weave needs a standard scaffold for
its own `--new-episode` flow, but must not become the owner of episode meaning,
narration, or authoring policy. A shared scaffold seam can preserve both
responsibilities without duplicating Chronicle path and collision rules.

## Intent

Create a future `mkepisode` command belonging to `packages/passages` that turns
an explicit episode number, title, goal, and set of references into a minimal,
valid Chronicle episode vessel.

For example:

```bash
mkepisode \
  -n 133 \
  -t honcho-eval-adequate-memories \
  -g "goal text" \
  -r "reference url"
```

On 2026-07-15, this invocation would create:

```text
/srv/miadi/episodes/miadi-chronicle/
  2026-07-15-episode-133-honcho-eval-adequate-memories/
    episode.yaml
```

The desired ownership split is:

| Concern | Owner |
|---|---|
| User-facing `mkepisode` command and authoring policy | `packages/passages` |
| Goal, references, and future narrative formulation | `packages/passages` |
| Standard directory and manifest scaffold seam | `@miadi/inquiry-weave` via `scaffoldEpisode` |
| Relating episodes to inquiry artefacts and issues | `@miadi/inquiry-weave` |
| Synchronizing inquiry material into episodes | `@miadi/inquiry-weave` |

The result is a composable boundary: Passages creates and narrates; inquiry-weave
relates and syncs.

## Specifications

### 1. Command contract

The consideration-stage command is:

```text
mkepisode -n <number> -t <title> -g <goal> -r <reference>
```

| Flag | Long form | Contract |
|---|---|---|
| `-n` | `--number` | Required positive integer episode identity. |
| `-t` | `--title` | Required non-empty title input. Kebab-case input is preserved as the slug; other input is normalized to a filesystem-safe kebab-case slug. |
| `-g` | `--goal` | Required non-empty statement of the desired result the episode advances. |
| `-r` | `--reference` | Required and repeatable. Each occurrence records one URL, issue reference, repository path, or other provenance locator without interpretation. |

Multiple references use repeated flags:

```bash
mkepisode -n 133 -t honcho-eval-adequate-memories \
  -g "Establish adequate memories for the honcho evaluation." \
  -r "https://example.test/reference-one" \
  -r "jgwill/Miadi#133"
```

The default Chronicle root is
`/srv/miadi/episodes/miadi-chronicle`. Any future root override must be explicit
and must not change the manifest contract.

### 1b. A chapter or an episode (2026-12-23, jgwill/Miadi#1347)

The rule, its cases and the chapter's record are in
`rispecs/episode-addressing/episode-addressing.spec.md`. This package adds two doors:

- `mkepisode --nearest` prints the rule and the nearest episodes, exits 0 and creates
  nothing. `--opened-as <branch> --of <episode> --because <why>` records the answer in
  the manifest and in the lineage edge. A call without them behaves as it did, with the
  rule on stderr. `--opened-as chapter` is refused and names `mkchapter`.
- `mkchapter` opens a chapter in an existing episode, through `openEpisodeChapter` of
  `@miadi/inquiry-weave`, or records one that exists with `--existing`.

### 2. Directory identity

The episode directory name is:

```text
<UTC-date>-episode-<number>-<slug>
```

For the mission example:

```text
2026-07-15-episode-133-honcho-eval-adequate-memories
```

Creation must fail without modifying the Chronicle when:

- the requested episode number already resolves to one or more directories;
- the exact destination directory already exists;
- any required flag is absent or invalid; or
- the manifest cannot be written completely.

The command must never overwrite, merge into, rename, or repair an existing
episode. A successful invocation creates one directory and one `episode.yaml`;
narrative content and relations remain later operations.

### 3. `episode.yaml` vessel

The minimal manifest produced by the example is:

```yaml
episode: 133
title: honcho-eval-adequate-memories
slug: honcho-eval-adequate-memories
date: '2026-07-15'
series: miadi-chronicle
status: vessel
audience: community
type: chronicle-episode
goal: goal text
references:
  - reference url
```

Field requirements:

| Field | Requirement |
|---|---|
| `episode` | Integer copied from `--number`. |
| `title` | Exact trimmed `--title` value. |
| `slug` | Deterministic filesystem-safe normalization of `title`. |
| `date` | UTC creation date in `YYYY-MM-DD` form. |
| `series` | Literal `miadi-chronicle`. |
| `status` | Literal `vessel`, meaning created but not yet narrated. |
| `audience` | `community` (people signed in to Miadi), or `public` (everyone) when `--audience public` is given. Any other value is refused. |
| `type` | Literal `chronicle-episode`. |
| `goal` | Exact trimmed `--goal` value. |
| `references` | Ordered, non-empty list preserving repeated `--reference` values. |

The manifest is intentionally minimal. `mkepisode` must not invent lineage,
issue anchors, inquiry relations, artifacts, completion state, or narrative
content.

### 4. Composition contract with `@miadi/inquiry-weave`

Passages depends on the public package name `@miadi/inquiry-weave` and consumes
its exported `scaffoldEpisode` function rather than implementing a second
Chronicle directory allocator.

The seam must preserve these rules:

1. Passages owns validation and interpretation of the `mkepisode` authoring
   request, including `goal`, `references`, title, and narrative semantics.
2. Passages supplies `scaffoldEpisode` with the resolved Chronicle root,
   episode identity, date, slug, and complete initial manifest.
3. `scaffoldEpisode` owns neutral filesystem concerns: destination resolution,
   duplicate detection, directory creation, and complete manifest placement.
4. `scaffoldEpisode` returns the created episode path and normalized identity;
   it does not create inquiry artefacts, issues, weave metadata, or synced
   content.
5. Inquiry-weave relation and sync commands resolve the resulting episode as a
   normal pre-existing Chronicle episode. They must not require a
   Passages-specific marker.
6. The dependency direction is one-way: Passages may import inquiry-weave;
   inquiry-weave must not import Passages.

This makes `scaffoldEpisode` a mechanical seam, not an ownership transfer.
Passages remains responsible for creation as a Chronicle and narrative act;
inquiry-weave remains responsible for relation and synchronization.

### 5. JavaScript and Python surfaces

The command contract is language-neutral. If both current distributions expose
`mkepisode`, their flags, validation, output path, YAML shape, errors, and exit
status must be equivalent.

Filesystem creation must have one canonical implementation. The second runtime
may delegate to it, but the JavaScript and Python packages must not evolve
independent scaffold algorithms.

The existing `passages` entry points remain distinct from `mkepisode`; this
consideration does not rename or remove them.

## Exportation

### Consideration artifact

This file is the only export of the present work. It records the desired state
for human review and remains outside the active implementation priority.

### Future promotion gate

If this consideration is promoted, the public export would include:

- a `mkepisode` executable owned by `packages/passages`;
- a Passages library surface representing the validated creation request;
- consumption of `scaffoldEpisode` from `@miadi/inquiry-weave`;
- matching command documentation for the JavaScript and Python distributions;
- tests proving collision safety, manifest shape, repeated references, and
  interoperability with inquiry-weave relation and sync flows.

Promotion must preserve three invariants:

1. creating an episode never creates or modifies inquiry content;
2. relating or syncing an episode never becomes Passages behavior; and
3. a Chronicle episode remains consumable regardless of whether it was created
   manually, by Passages, or through another caller of `scaffoldEpisode`.

Until promotion is explicitly chosen, no implementation, package dependency,
CLI registration, publication, or write beneath
`/srv/miadi/episodes/miadi-chronicle` is implied.
