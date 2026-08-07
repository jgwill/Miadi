# Episode Addressing

The grammar by which a Miadi Chronicle episode is named, numbered, sub-divided,
and re-entered — and the allocation discipline that keeps each address one thing.

> RISE specification. Companion: `episode-addressing.kin.md`. Master: `SPEC.md`.
> Corpus surveyed 2026-08-04 against `/srv/miadi/episodes/miadi-chronicle`.

---

## Desired Outcome Definition

A creator names any point in episodic memory in one string, and every surface
agrees what it points at:

- **`ep062`** — the work.
- **`ep062.2`** — the second time that work was made. The human's *"opus 4 no 2"*.
- **`ep062.2/chapter-03`** — a movement inside that making.

The creator knows this is reached when: every episode folder resolves from its
address without ambiguity; every re-entry carries a machine-readable edge rather
than a hint buried in a slug; and two hosts creating episodes on the same evening
cannot land on the same number.

Nothing on disk is renamed to reach it. The address is a **projection over**
the folder name, not a replacement for it.

---

## Current Reality

Measured, not estimated. 147 episode folders under the Chronicle root.

### The numbering already collides — eight times

Two folders claim the same episode number in eight distinct cases. 139 distinct
numbers across 147 folders.

| # | Folder | Files | `episode.yaml` | First committed |
|---|---|---|---|---|
| **011** | `2026-05-11-episode-011-tushell-portal-of-knowledge-miadi-house-of-orchestration` | 9 | yes | 2026-07-26 |
| **011** | `2026-05-11-episode-011-two-track-orchestration-self-evolution` | 18 | yes | 2026-05-21 |
| **016** | `2026-05-25-episode-016-issue-354-closure-shape` | 31 | yes | 2026-06-12 |
| **016** | `2026-05-28-episode-016-hawk-a2a-council-table-part-1` | 8 | yes | 2026-05-28 |
| **043** | `2026-06-09-episode-043-the-tide-operator-learns-the-other-pane` | 40 | yes | 2026-06-12 |
| **043** | `2026-06-10-episode-043-data-layer-of-miadi-chronicle` | 6 | yes | 2026-06-12 |
| **078** | `2026-06-21-episode-078-coaia-fuse-witness-layer` | 1 | — | 2026-07-09 |
| **078** | `2026-06-22-episode-078-ilex-pi-coding-agent-on-android-tmux` | 1 | — | 2026-06-22 |
| **098** | `2026-06-27-episode-098-ep094-event-bus-witness` | 10 | — | 2026-07-09 |
| **098** | `2026-06-28-episode-098-jgi-home-that-support-his-aspirations` | **0** | — | 2026-07-09 |
| **120** | `2026-07-10-episode-120-diamond-forms-and-relational-media-triage` | 4 | — | 2026-07-13 |
| **120** | `2026-07-10-episode-120-relational-film-production-media-editor` | 15 | yes | 2026-07-13 |
| **250** | `2026-07-19-episode-250-routing-ep255-ep256` | 46 | yes | 2026-07-31 |
| **250** | `2026-07-19-episode-250-routing-miadi-webweave` | 16 | — | 2026-07-31 |
| **294** | `2026-07-22-episode-294-motion-into-chronicle-dance-capture-lineage` | 64 | yes | 2026-07-31 |
| **294** | `2026-07-23-episode-294-plan-f3-to-relational-development-pipeline` | 2 | — | 2026-07-31 |

**What the census reveals.** Every pair is same-day or adjacent-day by folder
date, but the *commit* dates run days to weeks later — ep250's pair and ep294's
pair were both first committed on 2026-07-31, nine and twelve days after the
dates in their names. The collision is not a race measured in seconds. It is a
race measured in **days of uncommitted work**: `allocateEpisodeNumber` computes
`max + 1` over the local working tree, and a vessel created on one host and left
uncommitted is invisible to every other host for as long as it stays unpushed.

### The iteration relation is already being written — in slugs

Six folder names encode a relationship the schema has a field for:

| Folder | What the slug is saying | Field that exists |
|---|---|---|
| `2026-06-22-episode-079-follow-up-062-miadi-ears-review-gmusic-tmux-5de46c12-…` | "this is 062, again" | `lineage.branch_of` |
| `2026-06-27-episode-098-ep094-event-bus-witness` | "this continues 094" | `lineage.continues_from` |
| `2026-07-19-episode-250-routing-ep255-ep256` | "this routes to 255 and 256" | `lineage.relates_to` |
| `2026-05-28-episode-016-hawk-a2a-council-table-part-1` | "part 1 of a series" | segment grammar / `branch_of` |
| `2026-06-28-episode-103-film-preprod-report-phase-2` | "phase 2" | `lineage.continues_from` |
| `2026-06-25-episode-095-atlas-coaia-agent-v2` | "version 2 of the agent" | `lineage.branch_of` |

And one slug is repeated verbatim at a new number —
`plan-f3-to-relational-development-pipeline` appears at **ep294** (2026-07-23)
and again at **ep301** (2026-07-28). That repetition *is* the "no. 2" notation,
written the only way available: by saying the title twice.

Two folder names (`ep060`, `ep062`/`ep079`) carry a raw UUID
(`5de46c12-355c-4b1b-a70f-387136598f43`) — the IAIP inquiry-vessel name
`ep<NNN>-<slug>-<YYMMDD>-<uuid>` pasted into the Chronicle namespace, because
there was no notation saying *which* namespace a reference belongs to.

### Four numbers are spent and hold nothing

Zero files — not even `episode.yaml`:

- `2026-06-16-episode-050-miadi-geolesson-proto-94-28`
- `2026-06-22-episode-079-follow-up-062-miadi-ears-review-gmusic-tmux-5de46c12-…`
- `2026-06-26-episode-096-tmux-config-enhancements-gmusic-tmux-env`
- `2026-06-28-episode-098-jgi-home-that-support-his-aspirations`

`mkepisode -n 50` fails today: `resolveEpisode` finds the directory, returns an
identity, and `mkepisode` reports *"episode number 50 already resolves … mkepisode
never overwrites, merges or repairs"*. A hollow vessel holds the number as firmly
as a full one. **That refusal is correct** — see § *Spent numbers*.

### The number space is not dense

Range 1–309, 139 distinct numbers, ~170 numbers below the maximum never claimed
(notably 129–249 and 253–289 as unbroken blocks). `allocateEpisodeNumber` returns
`max + 1`, so those numbers will never be reached. The episode number is an
**identity**, not a dense index. Nothing depends on the sequence being complete.

### Manifests are optional and lineage is thin

- 82 `episode.yaml` files for 147 folders — 65 folders carry none, including
  436-file `ep128` and 46-file `ep250`.
- 39 manifests carry a `lineage:` block: **32** `relates_to`, **12**
  `continues_from`, **4** `branch_of`, 1 `prior_episode` (older dialect), 1
  `related_themes`. Six manifests use the top-level `related_episodes` dialect.
- `branch_of` — the exact field the iteration story needs — is used **four
  times** across the whole corpus, while at least six folder names spell the
  same relation into their slug instead.

### Two records of the same relation, unsynced

`@miadi/inquiry-weave`'s `lineage.ts` appends an edge to `episode.yaml` and
performs **zero** network calls (`grep -c 'fetch(' → 0`). The medicine wheel at
`http://127.0.0.1:8040` holds its own edges. Writing `inquiry-weave lineage`
updates one record and leaves the other silent.

---

## Structural Tension

- **Current reality:** the Chronicle carries a working opus structure —
  numbered works, re-makings, and movements — expressed in four incompatible
  spellings plus free-text slugs, allocated by `max + 1` over a stale tree.
- **Desired state:** one address grammar that resolves across all four surfaces,
  one field per relation, and allocation that cannot collide.
- **Natural progression:** every element needed already exists — `branch_of`,
  the segment grammar, the folder-name key, the `AmbiguousEpisodeError` guard.
  Naming the address and moving allocation behind a shared ledger resolves the
  tension between current and desired states without renaming a single folder.

---

## The Address Grammar

### Notation

```
ep<NNN>[.<II>][/<segment>]
```

| Form | Reads as | Resolves to |
|---|---|---|
| `ep062` | Episode 62, as first made | exactly one folder `*-episode-062-*` |
| `ep062.2` | Episode 62, second making — *"opus 62, no. 2"* | the folder whose `branch_of` chain roots at 62, second by date |
| `ep062/chapter-03` | Chapter 3 within episode 62 | file stems `chapter-03*` inside that folder |
| `ep062.2/interlude-01` | Interlude 1 within the second making | file stems `interlude-01*` inside the branch folder |

- `<NNN>` — the episode number, zero-padded to three on disk, unpadded in prose
  and in `episode.yaml`. `ep62` and `ep062` are the same address.
- `<II>` — the iteration ordinal, an integer ≥ 2. **`.1` is never written**; a
  bare `ep062` *is* the first making.
- `<segment>` — a segment stem exactly as `segment-grammar.ts` already parses it:
  `chapter-NN`, `interlude-NN`, or `part-NN[-title]`. No new vocabulary.

`/` separates the containing episode from its movement, matching the fact that a
segment *is* a file stem inside that folder. `#` is deliberately **not** used —
it collides with `owner/repo#number` issue references.

### Rendering on each surface

| Surface | `ep062` | `ep062.2` | `ep062/chapter-03` |
|---|---|---|---|
| **Folder name** | `2026-06-16-episode-062-<slug>` | its **own** folder at its **own** new number, e.g. `2026-06-22-episode-079-<slug>` | files `chapter-03-script.md`, `chapter-03-narration.txt`, `chapter-03.mp3` inside ep062's folder |
| **`episode.yaml`** | `episode: 62` | `episode: 79` + `lineage.branch_of: [{episode: 62, path: …, relation: …}]` | not represented — segments are file names, per the existing grammar |
| **Wheel node** | `chronicle:2026-06-16-episode-062-<slug>` | `chronicle:2026-06-22-episode-079-<slug>` — a **new** node | no node; a segment is not a wheel node |

**The folder name never changes, and the wheel node id never changes.** This is
already law in the codebase, stated in `chronicle-manifest.ts`:

> *"Keyed on the folder name, never the number (numbers collide; folder names do not)."*

### Why the ordinal is derived, not stored

`.<II>` is computed at read time by the catalog, never written into a folder name
and never stored in `episode.yaml`. Two reasons, one structural and one social.

**Structural.** `EPISODE_NAME_PATTERN` is
`/^(\d{4}-\d{2}-\d{2})-episode-(\d+)-(.+)$/`. A folder named
`…-episode-062.2-slug` fails it — `(\d+)` cannot consume `062.2` and still find
the following `-`. Parsing degrades to the partial
`EPISODE_NUMBER_PATTERN = /episode-(\d+)/`, which yields number 62 with **no date
and no slug**. Worse, `resolveEpisode("62")` would then match both
`episode-062-…` and `episode-062.2-…` and throw `AmbiguousEpisodeError` — making
every iterated episode permanently unresolvable by number. A stored ordinal
breaks the one guard the system has.

**Social.** An episode that already exists on the wheel, in someone's notes, and
in another episode's lineage cannot be re-keyed later when a second making
appears. Derivation means the first making needs no edit when the second is born.

**The derivation.** An episode with no `branch_of` edge is a **root**. Its
address is `ep<its own number>`. An episode whose `branch_of` chain terminates at
root R sorts among R's other branches by folder date, then by number, and takes
ordinal `2, 3, 4…` in that order. `chronicle-manifest.ts` is the natural home for
this projection — it already assembles `relations` per entry and already owns the
folder-name key.

Applied to the corpus as it stands: once
`2026-06-22-episode-079-follow-up-062-…` carries `branch_of: 62`, it renders as
**`ep062.2`** — and the words `follow-up-062` become redundant in its slug rather
than load-bearing.

---

## What "Iterate Again on an Episode" Means Structurally

### Decision rule

Answer in order. The first match governs.

1. **Is the division inside one episode's own work — a chapter, an interlude, a
   part of the same telling?**
   → **No new number.** Add segment files to the existing folder using
   `chapter-NN` / `interlude-NN` / `part-NN` stems. Address: `ep<N>/<segment>`.
   No lineage edge; the grammar carries it.

2. **Is this the same desired outcome, made again — another take, another
   version, a re-entry to produce a second artifact of the same work?**
   → **New number + `lineage.branch_of`** pointing at the prior making.
   Address: `ep<root>.<II>`. This is *"opus N, no. II"*.

3. **Does the work move on from where the prior episode stopped — same thread,
   next stage, the earlier one closed?**
   → **New number + `lineage.continues_from`**.
   Address: `ep<its own number>`. A continuation is its **own opus**, not a
   numbered sibling — the story advanced rather than being retold.

4. **Otherwise — new tension, new desired outcome.**
   → **New number**, and `lineage.relates_to` where a real relation exists.
   Address: `ep<its own number>`.

**Never** a sub-number in a folder name. **Never** a reused number. **Never** a
relation written into a slug when a lineage field exists for it.

### The distinction that carries the weight

`continues_from` and `branch_of` are both "again", and the corpus has been
choosing between them by feel. The test:

> **Did the story move on, or was it told a second time?**
> Moving on is `continues_from` — the next work, its own opus.
> Told again is `branch_of` — the same opus, a new number in it.

`ep294` → `ep301` repeats the slug `plan-f3-to-relational-development-pipeline`
verbatim. Same work, made again. That is `branch_of`, and it renders `ep294.2`.

### What an iteration inherits and what it does not

| Inherits | Does not inherit |
|---|---|
| The root's address prefix (`ep294.2` names 294) | The root's number, folder name, or wheel node |
| Its goal lineage, via the `branch_of` edge's `relation:` prose | Its status, artifacts, or segment files |
| Its position in the opus, computed | Anything editable on the root — a new making writes **nothing** into the folder it branches from |

The last row is the discipline that makes derivation safe: creating `ep294.2`
touches only the new episode's manifest.

---

## Number Allocation

### How the next number is chosen

Current implementation: `allocateEpisodeNumber` returns `max + 1` over every
directory in the local Chronicle root matching `/episode-(\d+)/`. The census
shows why that is not enough: the local root is a git checkout that may be days
behind, and eight collisions came from exactly that.

**Specified rule — allocation over the union, claimed by push:**

1. **Fetch before allocating.** Compute the maximum over the union of the local
   working tree *and* `origin/main`'s tree. A number is only "not taken" when
   neither record holds it.
2. **`max + 1` stays the rule.** Never fill unallocated numbers below the
   maximum. They are not free space; the sequence carries no meaning and a
   back-filled number reads as an older episode than it is.
3. **A vessel is allocated only when pushed.** Creation, commit, and push are one
   act for the vessel manifest. An unpushed vessel has not claimed its number —
   which is precisely the state that produced the ep250 and ep294 pairs. This
   extends the five-stage closing gate (created ≠ committed ≠ pushed ≠ registered
   ≠ receipt-verified) backward: for *allocation*, **pushed is the first stage
   that counts.**
4. **Losing the race is not an error condition to suppress.** When the fetch
   reveals the number was taken between allocation and push, the vessel takes the
   next free number and its folder is renamed **before** any content lands. After
   content exists the folder name is frozen — it is the wheel key.

### Concurrent hosts

Two hosts may create episodes the same evening. Rules 1 and 3 make the window
seconds instead of days, which is the whole of the observed problem — no pair in
the census was created within an hour of the other.

Where lanes are known in advance to work offline for extended periods (ilex on
Termux, disconnected fieldwork), **reserve a block** rather than racing:
allocate a contiguous range to the lane, record the reservation in the Chronicle,
and let the lane allocate within it. The corpus already does this informally —
the jump from ep130 to ep250, and 253–289 left unbroken, are reservation blocks
that were never written down. Writing them down is the whole change.

### Spent numbers

A number whose folder exists but holds nothing is **spent and never reusable.**

Four exist today: ep050, ep079, ep096, ep098. Reuse is refused because the wheel
may already hold `chronicle:<that folder name>`, the number may appear in another
episode's lineage or in a human's notes, and two different works sharing one
address corrupts the historical record permanently — for a saving of one integer
out of an unbounded supply.

**`mkepisode`'s existing refusal is correct and is kept.** Its message changes
from a statement about overwriting to a statement about the record:

> `episode number 50 is spent — 2026-06-16-episode-050-miadi-geolesson-proto-94-28
> holds it and holds nothing else. A spent number is never reused. Allocate the
> next number; relate to 50 with lineage if this continues its intent.`

**Resolving a spent vessel.** Give it the manifest it never got — `status:
abandoned`, its original `goal`, and a `lineage.relates_to` edge naming whatever
picked up the work. The vessel then states its own emptiness truthfully instead
of being an unexplained hole. `status: abandoned` joins the existing vocabulary
alongside `vessel` and `scaffold`.

This spec **specifies** that treatment. Applying it to the four existing folders
is a separate act requiring its own consent.

---

## The Wheel Key Under Iteration

`chronicle:<folder-name>` is the primary key across the whole system, and it is
**immutable for the life of the episode**. An iteration therefore:

- mints a **new** node, `chronicle:<new folder name>`;
- leaves the root node untouched — no rename, no re-parent, no edit;
- adds a relational edge on the wheel mirroring `lineage.branch_of`, both nodes
  hanging under `CHRONICLE_PARENT_NODE_ID` (`chronicle:miadi-chronicle`) as they
  already do.

**The unsynced-records tension.** `inquiry-weave`'s `lineage.ts` writes only to
`episode.yaml` and makes no network call; the wheel's edges are written only by
`create_relational_edge`. An episode can carry `branch_of: 294` in YAML while the
wheel shows no relation at all — and the derived `.2` would then appear on one
surface and not the other.

**Desired state:** authoring a lineage edge produces both records or reports that
it produced one. Extend the CLI with an opt-in registration and a truthful
receipt, following the pattern `mkepisode` already proved:

```
inquiry-weave lineage --from <ref> --to <ref> --relation <text> \
  --kind continues-from|relates-to|branch-of [--register [url]] [--no-register]
```

- `--kind branch-of` is added to the CLI. The value already exists in
  `EpisodeRelationKind` and is already read by `observeLineage` — only the
  authoring surface lacks it, which is why the corpus has four `branch_of` edges
  and six slugs saying the same thing by hand.
- Registration is **fail-open** and writes a receipt beside `episode.yaml`
  carrying `state: registered | already-registered | pending`, exactly as
  `.mw-registration.json` does. A YAML edge is never lost because the wheel was
  unreachable.
- `MW_API_URL` governs the target and no default is assumed — the Chronicle wheel
  is `http://127.0.0.1:8040` and never the ceremony wheel.

### Does `--kind continues-from|relates-to` already suffice?

**No — it is two-thirds of the answer.** `continues-from` says the story moved
on; `relates-to` says two episodes touch. Neither says *"this is the same work,
made again"*, which is the only relation that produces an opus ordinal. The
schema has carried `branch-of` since the observation adapters were written, and
`composition.ts` reads `branchOf` from composition manifests — the value exists
on both sides and is simply not reachable from the tool a person uses. Adding it
to the CLI is the smallest change that lets the corpus stop writing `follow-up-062`
into a slug.

---

## Whether the Musical Analogy Holds

**It holds, and the schema already models it.** Three existing terms are adopted
unchanged; none is renamed.

| Musical concept | Existing Miadi term | Defined in |
|---|---|---|
| Opus number — the work | episode number `NNN` | `parseEpisodeName` / `EPISODE_NAME_PATTERN` (`inquiry-weave/src/episode.ts`) |
| "No. 2" — same opus, made again | `branch-of` / `branch_of` / `branchOf` | `EpisodeRelationKind` (`observation.ts`), `observeLineage` (`episode-yaml.ts`), `observeRelations` (`composition.ts`) |
| Movement within a work | `SegmentKind` = `chapter` \| `interlude` \| `part` | `segment-grammar.ts` |
| Section within a movement | `CompositionSection` — `name`, `chords`, `bpm`, `lyrics` | `observation.ts` |
| Works as peers under one root | `ArtifactSetKind` = `composition` \| `scene` \| `melody` \| `film` \| `episode` | `observation.ts` |
| Parent/child works | `parentEpisodeId` / `childCommissionIds` | `EpisodeMetadata` (`episodic-memory.schema.json`) |

The corpus proves the model is live, not aspirational. The fixture
`episode097.composition.fixture.json` carries:

```json
"slug": "ep097-ceremony-agent-skills",
"relatedEpisodes": ["ep090-networking-ceremony"],
"branchOf": "ep090-networking-ceremony"
```

That is *opus 90, no. 2* — written, in the repository, in the composition layer,
using the `ep<NNN>-<slug>` spelling. And `composition-musical.fixture.json`
carries literal `sections[]` with `name: "Verse"`, `chords`, `bpm`, `strum`, and
`key: "A minor"` — the musical vocabulary is not a metaphor being applied to the
Chronicle from outside. It is already the Chronicle's own vocabulary in the
composition zone.

**What the analogy does not supply, and is not asked to.** Musical opus numbers
are assigned by publication order and are frequently non-chronological,
duplicated, and posthumously renumbered. The Chronicle's numbers are allocated at
creation and never renumbered. The analogy governs *shape* — work, re-making,
movement — and stops short of *allocation*, which is specified above on its own
terms.

**The addition this spec makes.** Not a model — an **address**. The three layers
above each describe one axis and none of them can be spoken as a single string,
which is why the same episode has five spellings and why a person who built the
whole structure had to describe it by analogy to reach for it. `ep<NNN>[.<II>][/<segment>]`
is the projection that makes the existing model sayable.

---

## Creative Advancement Scenarios

**Scenario: Re-entering episode 294 to make it a second time**

**User Intent:** Make the F3-to-relational-development-pipeline work again, with
what was learned, without disturbing what ep294 already holds.
**Current Reality:** `2026-07-22-episode-294-…` and `2026-07-23-episode-294-…`
both hold number 294; a third folder at ep301 repeats ep294's slug verbatim with
no edge between them.
**Natural Progression Steps:**
1. Resolve the intended root by folder name, not number — 294 is ambiguous and
   `resolveEpisode` says so by design.
2. Allocate the next number over local ∪ `origin/main`; create the vessel; commit
   and push it. The number is now claimed.
3. Author `lineage.branch_of` on the new manifest naming the root's number and
   path, with `relation:` prose saying what is being made again.
4. Register the edge to the wheel; a receipt records `registered` or `pending`.
5. The catalog derives the address. The new episode reads as **`ep294.2`**; ep294
   itself is unchanged, on disk and on the wheel.
**Achieved Outcome:** A second making that names its parent in a field rather
than in a slug, addressable as `ep294.2`, with the root untouched.
**Supporting Features:** `resolveEpisode` ambiguity guard; union allocation;
`--kind branch-of`; ordinal derivation in `chronicle-manifest.ts`.

**Scenario: Dividing one episode into chapters**

**User Intent:** Give one episode's telling three movements.
**Current Reality:** The folder holds `script.md` and `narration.txt`; the
segment grammar is implemented and unused for this episode.
**Natural Progression Steps:**
1. Write `chapter-01-script.md`, `chapter-01-narration.txt`, and their siblings
   for 02 and 03, in the same folder.
2. `observeEpisodeSegments` classifies them into ordered `SegmentDescriptor`s
   with no manifest edit and no new number.
3. Per-chapter audio attaches by stem — `chapter-02.mp3` binds to chapter 2, and
   `episode.mp3` remains the full-episode track.
**Achieved Outcome:** Three addressable movements — `ep<N>/chapter-01` through
`/chapter-03` — with one number, one folder, one wheel node.
**Supporting Features:** `segment-grammar.ts` in full; nothing new is built.

---

## Black-Box Test

Another LLM can implement from this spec alone: the address grammar and its three
forms; the rendering of each form on filesystem, `episode.yaml`, and wheel;
the derivation of the iteration ordinal from `branch_of` chains and why it is not
stored; the four-branch decision rule for new number vs. sub-address vs. segment;
the union-fetch allocation rule with push-as-claim; the spent-number refusal and
the `status: abandoned` resolution; and the wheel-key immutability contract with
its dual-record registration and receipt.

---

## Related

- `episode-addressing.kin.md` — the relational why
- `SPEC.md` — domain master
- `[voice-episode-binding spec]` — audio binding to an episode or its segments;
  that spec consumes addresses defined here and does not redefine them
- `../plan-to-episode-pipeline/episode-registration.spec.md` — the registration
  ritual this addressing serves

🌸: The Chronicle has been humming the tune correctly for a hundred and
forty-seven bars — this spec only writes down the key signature it was already
playing in.
