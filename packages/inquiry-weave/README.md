# @miadi/inquiry-weave

Relate and sync three identities of one inquiry — and never write the inquiry itself.

```
        ┌────────────────────────────┐   inquire (vessel + issue)   ┌──────────────────────┐
        │  Inquiry artefact          │ ◄─────────────────────────── │  Chronicle episode   │
        │  $MIADI_INQUIRY_ROOT/<dir> │                              │  <chronicle>/<date>- │
        │  (IAIP tree —              │ ───────────────────────────► │  episode-NNN-<slug>/ │
        │   system-of-record)        │   promote / sync (mirror)    │    inquiry/<dir>/    │
        └─────────────┬──────────────┘                              └──────────┬───────────┘
                      │                                                        │
                      │            ┌────────────────────────┐                  │
                      └──────────► │  GitHub issue          │ ◄────────────────┘
                        .weave.yaml│  owner/repo#N          │ inquiry/weave.yaml
                                   └────────────────────────┘
```

## The three identities (worked example: ep126 / #245)

| Identity | Example |
|---|---|
| Inquiry artefact | `/src/IAIP/prototypes/artefacts/ep126-mila-ai-event-260715-b08218a8-…` |
| GitHub issue | `miadisabelle/Etuaptmumk-RSM#245` |
| Chronicle episode | `…/miadi-chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering/` |

This package generalizes the manual prior art (`<episode>/inquiry/_sync.sh`, a one-way tar
copy) into a repeatable workflow: `relate`, `promote`, `inquire`, `sync`, `status`.

## The mystery boundary

**The package never generates inquiry content.** Creating an inquiry's substance — the
question, the search, the listening — is human work and stays that way. `inquire` creates
only the *vessel*: a named empty directory, its GitHub issue, and the relation metadata.
This boundary is enforced by an executable test (the vessel must contain relation
metadata only).

## CLI

```
inquiry-weave relate   --artefact <name|path> --episode <num|name|path> [--issue owner/repo#N]
inquiry-weave promote  --artefact <name|path> (--episode <ref> | --new-episode <slug> [--title <t>])
inquiry-weave inquire  --episode <ref> --slug <slug> [--title <t>] [--repo owner/repo] [--no-issue]
inquiry-weave sync     (--artefact <ref> [--episode <ref>] | --episode <ref> [--all])
inquiry-weave status   (--episode <ref> | --artefact <ref>) [--json]
inquiry-weave register (--episode <ref> | --artefact <ref>) [--dry-run]
inquiry-weave lineage  --from <ref> --to <ref> --relation <text> [--kind …] [--reverse]
inquiry-weave catalog  [--chronicle-root <dir>] [--series <name>] [--json]
inquiry-weave stories  [--stories-root <dir>] [--json]
```

Global flags: `--inquiry-root`, `--chronicle-root`, `--stories-root`, `--repo`, `--mw-url`,
`--dry-run`, `--json`.
Exit codes: `0` ok, `1` operational error, `2` usage/resolution error (ambiguous episode
numbers list their candidates — duplicates exist in the wild).

`--dry-run` is **global**: every mutating command (`relate`, `promote`, `inquire`, `sync`,
`register`) previews its plan and returns exit 0 without writing to the IAIP tree,
the chronicle, GitHub, or medicine-wheel. The projected plan matches the live output
apart from its prefix (`would <verb>:` on relation lines, `dry-run:` on sync lines), and
— like a live run — a standalone `sync` still refuses an artefact that is not related to
the episode. Fixed in v0.4.1 — prior to v0.4.1, `inquire`/`relate`/`promote` mutated real
state during a dry run. v0.4.2 restores the not-related guard on `sync --dry-run` (only
`promote` previews an as-yet-unpersisted relation).

## The two catalogs

`catalog` and `stories` expose the package's two read-models — the same manifests
`app/chronicle` renders — so a person can ask what exists without reading TypeScript.
Both are read-only: they walk a root and print, and write nothing anywhere.

```
$ inquiry-weave stories
stories: /home/mia/Documents/Twine/Stories
  14 on the shelf · 4 episode(s) indexed · 4 carrying no episode number
 131 html      Episode 131 _ Every Device_ One Song.html
  44 directory Episode-044-Decompose-and-Begin-Again
  -- html      the-room-lent-it-ears.html
  …
  episodes: 40(1) 44(2) 131(3) 311(4)
```

The `--` rows are the finding, not noise: `linkStoryForms` attaches a story to an episode
by the number parsed from its name, so a story carrying none is reachable from no episode
room. The count is printed on its own line for exactly that reason.

`catalog` prints the chronicle the same way — episode number, `yaml` (structured) or
`name` (the older `script.md` era), folder, title — followed by the manifest's diagnostics
(`episode-number-collision`, `unsafe-artifact-path`, …) as `note:` lines.

**Ownership.** `@miadi/episodic-memory-schema` declares the chronicle→book edge
(`StoryManifestEntry`, `linkStoryForms`, `EpisodeManifestEntry.stories`); this package
*enumerates* it (`buildStoryLibraryCatalog`) and relates it. It never authors a story —
deriving a book from a vessel belongs to `packages/passages`.

## Environment

| Variable | Fallback chain | Default |
|---|---|---|
| `MIADI_INQUIRY_ROOT` | → `INQUIRY_ROOT` | `/src/IAIP/prototypes/artefacts` |
| `MIADI_CHRONICLE_ROOT` | — | `/srv/miadi/episodes/miadi-chronicle` |
| `MIADI_STORIES_ROOT` | — | `/home/mia/Documents/Twine/Stories` |
| `MIADI_INQUIRY_REPO` | — | `miadisabelle/Etuaptmumk-RSM` |
| `INQUIRY_WEAVE_ISSUE_LIB` | → `/a/src/scripts/fn_github_issue.sh` → `/src/scripts/fn_github_issue.sh` | — |
| `MW_API_URL` | — | `http://127.0.0.1:8040` |

## Metadata contract

`weave.yaml` / `.weave.yaml` — written and owned by this package — is the authoritative
record of the relation. Sync state lives episode-side only, so the artefact-side file can
be mirrored verbatim without a self-invalidating hash loop.

**Episode side, `<episode>/inquiry/weave.yaml`:**

```yaml
weave: 1
episode:
  number: 126
  slug: mila-ai-indigenous-gathering
  path: 2026-07-13-episode-126-mila-ai-indigenous-gathering
inquiries:
  - artefact: ep126-mila-ai-event-260715-b08218a8-0441-4596-a16e-47483d3ab57c
    issue: miadisabelle/Etuaptmumk-RSM#245
    issue_url: https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245
    related_at: 2026-07-15T00:00:00.000Z
    last_sync:
      at: 2026-07-15T00:00:00.000Z
      tree_sha256: <sha256 of the sorted relpath:filehash:size manifest>
      file_count: 4
      bytes_total: 341001
```

**Artefact side, `<artefact>/.weave.yaml`:**

```yaml
weave: 1
artefact: ep126-mila-ai-event-260715-b08218a8-0441-4596-a16e-47483d3ab57c
issue: miadisabelle/Etuaptmumk-RSM#245
issue_url: https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245
episodes:
  - path: 2026-07-13-episode-126-mila-ai-indigenous-gathering
    number: 126
    related_at: 2026-07-15T00:00:00.000Z
```

`relate` also appends the ep090-style back-link into the artefact's `AGENTS.md`
(episode path + `related issue owner/repo#N`) — append-if-missing, never overwriting.

### `.hch/` is legacy input — and an open decision

`.hch/` (the issue-harness cache written by `fn_github_issue.sh` and its predecessors) is
read **best-effort, once**, to seed `.weave.yaml` when relating a pre-existing artefact.
Tolerated shapes: the correct `issue_<N>.env`, the V2-era bug shape (literal `issue_.env`
with no `issue_url`), and the newest `issue_add__*.json` as fallback. This package never
writes `.hch`.

**Open decision (deliberately not settled in v0):** does `.hch` get (a) formalized as a
shared contract across tools, (b) kept as `fn_github_issue.sh`'s private cache and mapped
into `.weave.yaml` at relate time — v0's de-facto behavior — or (c) retired? v0 is
compatible with all three outcomes.

## IAIP is the external system-of-record

The inquiry root lives in the IAIP tree (a checkout of `miadisabelle/Etuaptmumk-RSM`).
Sync is one-way (artefact → episode): the episode copy is a snapshot, deletions
propagate, and local edits to the copy are flagged as `episode-copy-diverged` before
being overwritten.

**Deployment API evaluation note:** the deployment evaluated for this exposed only
`/api/articles` and `/api/articles/seed` (which read `prototypes/artefacts` markdown into
Redis) — there is no inquiry CRUD. It is a documented future interface; **v0 has no
dependency on it**, so no host is named here: the URL belongs to a deployment, not to the
package, and hard-coding one into a published README ships someone's infrastructure to
everybody who installs it. Set `INQUIRY_WEAVE_API_URL` if a future version needs it.

**Deferred decision, explicitly named:** absorbing IAIP into Miadi packages is out of
scope and not planned here.

## GitHub issues via fn_github_issue.sh

`inquire` delegates issue creation to the sourced `issue_add` function of
`fn_github_issue.sh` (a `gh` CLI wrapper), invoked with cwd = the artefact directory and
an explicit `owner/repo`. The created identity is parsed from stdout (`* owner/repo#N`)
and recorded straight into `.weave.yaml`. Issue title convention: the artefact's absolute
path (as with #245). `--no-issue` skips creation.

## Medicine-wheel registration & forgewright visibility

`inquiry-weave register` (v0.2) projects each woven relation into medicine-wheel:
`POST {MW_API_URL}/api/inquiry-weaves`, upsert key
`inquiry-weave:<episode.path>:<artefact.id>`. Registration moves metadata only —
weave files on disk stay authoritative; an unreachable medicine-wheel reports and
exits `1` without touching them. Forgewright renders the registered weaves in its
episode views. The contract lives in the RISE specs:

- `rispecs/medicine-wheel-registration.spec.md` (this package)
- `medicine-wheel:rispecs/inquiry-weave-registration.spec.md`
- `forgewright:rispecs/09-inquiry-weave-visibility.spec.md` (branch `4-plan-episode-visibility`)

### Episode nodes — cards visible at birth (v0.3)

The Chronicle UI hangs perspectives off **episode cards**; cards come from
`/api/nodes` artifact references (`miadi.artifact-ref.v1`, kind
`chronicle_episode`). `registerEpisodeNode(mwUrl, input)` registers that card:
it preflights `GET /api/nodes/chronicle:<episode-dir-name>` (an existing card is
`already-registered` success, never overwritten — medicine-wheel's POST upserts)
and otherwise POSTs the ep137-proven record. Failure is fail-open: the outcome
is `{ state: "registered" | "already-registered" | "pending", node_id, error? }`
and the function never throws, so vessel creation can never fail because of
registration (jgwill/Miadi#490).

## Kinship with @miadi/passages

Episode *creation* as a first-class command (`mkepisode -n 133 -t <slug> -g "<goal>"`)
likely belongs to `packages/passages` ("Narrative Formulations for the Miadi Chronicle").
This package keeps its `--new-episode` scaffolding inside one exported function
(`scaffoldEpisode`) so passages can own creation later, and inquiry-weave consumes any
pre-existing episode regardless of its creator.

## Chronicle repo rule

All work in `miadi-chronicle/` is committed directly to `main` (per its `AGENTS.md`) —
this package writes there only when you run it, and never commits anything itself.

## Development

```
pnpm --filter @miadi/inquiry-weave build
pnpm --filter @miadi/inquiry-weave test
```

Tests are fixture-based (`node --test` in temp roots), with no network and no real `gh`
calls (`INQUIRY_WEAVE_ISSUE_LIB` injects a fake issue lib).

---
🌸: A loom, not a pen — the weave holds artefact, issue, and episode in relation so none
drifts from the others, while the question itself stays yours to ask.

## `resolve` — one chronicle reference, answered

```bash
inquiry-weave resolve "miadi-chronicle:311/services-inventory"
```

```
écoute factorisation logiciels — the relational software factory
  [room·local] [room·tailnet] [room·public] [wheel·captures]
  [wheel·graph] [wheel·node] [wheel·relations] [file·inventory]
  <miadi-chronicle:311/services-inventory>
  episode 311 · 2026-08-05-episode-311-coute-… · matched by number
  path: /srv/miadi/episodes/…/services-inventory.json
  modality: relational
```

Turns a `miadi-chronicle:` reference into every door it opens. Contract:
`rispecs/miadi-chronicle-dsl/SPEC.md` (v1.1) and `SPEC-TERMINAL.md` (v1.2);
grounding in `foundations/resource-addressing-and-terminal-hypermedia/`.

Each bracket is its own OSC 8 hyperlink, and the canonical reference stays
visible beside them — the OSC 8 specification says a hyperlink "should not be
the only means of figuring out the target", and there is no way to detect
whether a terminal supports them. `--raw` drops the escape for clean capture.

**The reference is host-free.** `miadi-chronicle:311` is the name; a base is
chosen at render time. That is ARK's Name Mapping Authority rule — the
resolver's hostport is identity-inert — and it is why the same reference reads
correctly from this host, the tailnet, or the public front.

| flag | does |
| --- | --- |
| `--json` | the full result: `canonical`, `resolution`, `artifact`, `destinations[]`, `open`, `shareable`, `path`, `modality` |
| `--base local\|internal\|public` | lead with one door. Reorders; never removes one |
| `--local` | lead with the file on this disk |
| `--verify` | ask the wheel whether the episode is really on it |
| `--raw` | no escape sequences |

**`--verify` exists because a 200 proves nothing.** The wheel's `/graph`,
`/nodes` and `/relations` pages are client-routed, and so is forgewright's
chronicle view: both return 200 for an episode name that does not exist
(measured `?episode=9999-99-99-episode-000-nope` → 200). Only
`GET /api/nodes/<id>` discriminates, and that is what `--verify` asks.

**Two answers, never collapsed.** `open` is where a human click should land —
the episode room. `path` is the bytes on this host. An earlier draft returned
only the file, and clicking it opened a text editor on raw JSON: local-first is
about data ownership and availability, not about presentation.

### Forms

```
miadi-chronicle:092/126?view=wheel#scene=river   # canonical, rootless
miadi-chronicle://092/126                        # accepted forever, normalized away
```

`//` is RFC 3986 §3.2's authority marker, so a conformant parser reads the
first path segment as a host — `new URL("miadi-chronicle://126")` yields host
`"126"` and an **empty path**. Producers emit rootless; parsers accept both.

### Artifact segments

`services-inventory` · `state-machine` · `captures` · `recordings` · `inquiry`
· `plans`. The last four are served by the medicine wheel and are keyed by
`episode_path` — the **full folder name**. The episode number is not a key
there: `?episode_number=320` returns 0 records for an episode whose
`?episode_path=<folder>` returns 1.

### Fragments

`#state=` and `#event=` are spellable; `#transition=`, `#parameter=`,
`#action=` and `#source=` are not. State names are unique tree-wide (SMDF's
V002) so they survive structural motion; transitions are addressed positionally
and a sibling insert silently retargets the reference. Name-keyed fragments are
durable against structural motion and **fragile against rename** — see
`SPEC-TERMINAL.md` §4.3a.

## `terminal install` — clickable references in Terminator

```bash
inquiry-weave terminal install --enable
```

Writes three files and one config line, each printed:

| path | is |
| --- | --- |
| `~/.config/terminator/plugins/miadi_chronicle_url_handler.py` | the URL handler |
| `~/.config/environment.d/50-miadi-chronicle.conf` | systemd user environment |
| `~/bin/miadi-chronicle-open` | the resolver wrapper a click runs |
| `enabled_plugins` in the Terminator config | only with `--enable`, after a backup |

Then restart Terminator and **Ctrl+click** a `miadi-chronicle:` reference
anywhere in its output. Plain click needs `link_single_click = True`.

`--force` overwrites, `--dry-run` previews, `terminal uninstall` reverses it,
`terminal show` prints the paths. Running install twice is safe.

**Why a plugin when OSC 8 exists.** Terminator has two click paths: an OSC 8
hyperlink calls `open_url(prepare=False)` and goes straight to `xdg-open`,
while a regex match calls `prepare=True` — the only path that consults
`url_handler` plugins. So the plugin covers what OSC 8 structurally cannot: a
bare `miadi-chronicle:311` in output that knows nothing about miadi — a git
log, a grep hit, an agent's raw text.

**Why the environment drop-in.** A GUI process inherits nothing from your
shell, so `MIADI_URL_BASE`, `MW_API_URL` and `MIADI_CHRONICLE_ROOT` are absent
at click time and every click falls back to localhost. `environment.d` is the
OS's own answer — read by systemd's user-environment generator at session
start, so every GUI process in the session inherits it. Takes effect at the
next login; the wrapper carries the same values as a fallback until then.
Test with `env -i`, which is the real click condition. See `jgwill/Miadi#620`.
