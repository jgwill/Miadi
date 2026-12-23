# Episode Addressing

The grammar by which a Miadi Chronicle episode is named, numbered, sub-divided,
and re-entered — and the allocation discipline that keeps each address one thing.

> RISE specification. Companion: `episode-addressing.kin.md`. Master: `SPEC.md`.
> Corpus surveyed 2026-08-04 against `/srv/miadi/episodes/miadi-chronicle`.
> Revised 2026-12-22 (jgwill/Miadi#1347): the chapter is a record, the decision
> rule is shown before an episode is minted and was tested on the chronicle's own
> cases, and `ep294` → `ep301` is read again.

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

One slug is repeated verbatim at a new number:
`plan-f3-to-relational-development-pipeline` stood at **ep294** (2026-07-23) and
stands at **ep301** (2026-07-28). It is not a second making. Two folders carried
the number 294, and commit `bf3c736b` of the episodes repository moved this one to
301 on 2026-07-28, with the same transcript and images by hash. The first version
of this specification read it as "made again". A repeated slug says that two
folders are the same work, and only their files say whether it was made twice.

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
| `ep062/chapter-03` | Chapter 3 within episode 62 | the chapter numbered 3 inside that folder |
| `ep587/chapter-08-simple-take-iris` | one of the two chapters 8 of episode 587 | the chapter of that stem |
| `ep062.2/interlude-01` | Interlude 1 within the second making | file stems `interlude-01*` inside the branch folder |

- `<NNN>` — the episode number, zero-padded to three on disk, unpadded in prose
  and in `episode.yaml`. `ep62` and `ep062` are the same address.
- `<II>` — the iteration ordinal, an integer ≥ 2. **`.1` is never written**; a
  bare `ep062` *is* the first making.
- `<segment>` — a segment stem exactly as `segment-grammar.ts` parses it:
  `chapter-NN`, `interlude-NN`, or `part-NN`, alone or with the words that follow
  it in the file's name. The number alone is enough while one segment carries it.
  `chapter-3` and `chapter-03` are the same address.

The same address as a Miadi URI is `miadi-chronicle://62/chapter-03`
(`../miadi-chronicle-dsl/SPEC.md` §15), and on the web `/chronicle/62/chapter-03`.
Both also take the number alone, `miadi-chronicle://62/3` and `/chronicle/62/3`.

A passage is a heading of the chapter, after `#`:

| Address | Opens |
|---|---|
| `miadi-chronicle://598/2` | chapter 2 of Episode 598 |
| `miadi-chronicle://598/chapter-02#what-each-reader-sees` | that chapter, on that heading |
| `/chronicle/598/chapter-02#what-each-reader-sees` | the same, in a browser |
| `miadi-chronicle://587/8` | the first of the two chapters 8, with the other named beside it |

The heading is written in lower case with hyphens, as the page makes it. Renaming a
heading breaks the address of its passage: the chapter then opens at its start and
says that it has no such heading. The number of a chapter does not change.

`/` separates the containing episode from its movement, matching the fact that a
segment *is* a file stem inside that folder. `#` is deliberately **not** used
between the two, because it collides with `owner/repo#number` issue references.
After a chapter it names a heading, as in any web address.

### Rendering on each surface

| Surface | `ep062` | `ep062.2` | `ep062/chapter-03` |
|---|---|---|---|
| **Folder name** | `2026-06-16-episode-062-<slug>` | its **own** folder at its **own** new number, e.g. `2026-06-22-episode-079-<slug>` | files `chapter-03-script.md`, `chapter-03-narration.txt`, `chapter-03.mp3` inside ep062's folder |
| **`episode.yaml`** | `episode: 62` | `episode: 79` + `lineage.branch_of: [{episode: 62, path: …, relation: …}]` | an entry of `chapters:`, keyed by the chapter's stem (§ *The chapter, a record*) |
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
**`ep062.2`**, and its slug no longer has to say `follow-up-062`.

---

## What "Iterate Again on an Episode" Means Structurally

### Decision rule

Answer in order. The first that holds governs. The same words are
`CHAPTER_OR_EPISODE_RULE` in `@miadi/inquiry-weave`, which every door shows.

1. **`chapter`: its result serves the goal an open episode already states.**
   → **No new number.** Open a chapter in that episode. Address: `ep<N>/chapter-NN`.
   **The result is the test.** When the result serves the goal the open episode
   already states, it is a chapter, even when it is large.

2. **`made_again`: it makes the same goal another way, and both makings stay.**
   → **New number + `lineage.branch_of`** toward the first. Address:
   `ep<root>.<II>`. This is *"opus N, no. II"*.

3. **`starts_from`: it starts from what an earlier episode made, asked or left
   open, and has a result of its own.** The earlier episode may still be open.
   → **New number + `lineage.continues_from`**. Address: `ep<its own number>`.
   A continuation is its **own opus**, not a numbered sibling.

4. **`separate`: none of the above.**
   → **New number**, and `lineage.relates_to` where a real relation exists.
   Address: `ep<its own number>`.

**Never** a sub-number in a folder name. **Never** a reused number. **Never** a
relation written into a slug when a lineage field exists for it.

### What changed in the rule, and why

Until 2026-12-22 branch 3 asked for the earlier episode to be closed. The
chronicle refuses that condition: 588, 590 and 591 each continue 587 while it is
open, and 583, which 587 continues, was never closed. Almost no episode says that it
is closed: of 249, only 309 carries `status: closed`, and 130 carry the `vessel`
they were born with (2026-12-23). What separates a chapter from a continuation is
the result, and branches 1 and 3 now say so.

An episode is open until its `status` says `closed` or `abandoned`. The doors show
that word beside an episode that carries it, and work that would have been its
chapter then takes branch 3.

### `branch_of` or `continues_from`

Both are "again", and the corpus chose between them by feel. The test is whether
the first making and this one have the same goal.

- 131 makes an interactive projection of 128 without changing 128's evidence.
  Same goal, another form, both stay: `branch_of`.
- 587 applies to its own sessions the answer 583 asked for. Its result is a
  practice that runs, and 583's is a drawing: `continues_from`.

### The rule on the chronicle's own cases

Read on 2026-12-22 against the manifests and files. "Doubtful" marks a case where
the rule could be wrong.

| Case | What the chronicle holds | The rule's answer | Reading |
|---|---|---|---|
| 587, chapters 1, 2, 5, 6 | Ava interviews Mia about what a ceremony is doing; the interpretation layer; Kherix takes the admin role; who speaks for whom | `chapter` | 587's goal is the ceremony model lived by real sessions with a companion. Each of these is one part of that life told or specified. |
| 587, chapters 3 and 4. **Doubtful** | Reviews of two pull requests of other repositories, on the music and on the Orpheus room | `chapter`, weakly | Their subject is outside the goal. They stand because the companion of 587 made them as its practice, and the review is what they add. Asked for alone, by another seat, each would be `separate`. |
| 587, chapters 7 and 8 (two chapters 8) | When a seat compacts; the companion decides on every wake; a simple version for Iris | `chapter` | The companion's behaviour is part of the goal. The two 8s are two chapters opened at once by hand: the number is not a key, the stem is. |
| 587, chapter 9. **Doubtful** | An outline of an agent that holds the structure of the work | `chapter` today | It is an outline written from 587's practice. The agent itself, once built, has a result of its own and will be `starts_from` 587. |
| "598", the film ASGO and Guillaume's screenwalk of it | Asked for as an episode, opened as chapter 3 of 596 | `chapter` of 596 | 596's goal names the Assembly's fork, one workspace per film, and a film that teaches. This is that film. `nearestEpisodes` shows 592 and 596 first for it. |
| 294, "made again" as 301 | One folder renumbered because two carried 294 | no answer: nothing was made again | See § *The iteration relation*. Today's 294 is the dance capture, another work. No `branch_of` is written. |
| 587 after 583 | `continues_from` 583, which is still open | `starts_from` 583 | The old wording asked for 583 to be closed and gave the wrong answer here. |
| 588, 590, 591 after 587 | Three `continues_from` 587, all while 587 is open | `starts_from` 587 | A cockpit that decides who comes back, skills in dotagents, a media provider: three results outside 587's goal, each asked for in 587. |
| 131 after 128 | `branch_of` 128 | `made_again` | The clearest case the chronicle holds. |
| 574 after 570 | `continues_from` 570 | `starts_from` 570 | 570 finds out what Concordia asks. 574 writes the proposal. One prepares the other, and each has its result. |
| 590, chapter 2. **Doubtful** | The private Studio route between ilex and eury | the rule says `starts_from` or `separate` | 590's goal is the review skills and a review of a composition. A network route is not in it. The work was done where the seat was sitting. |
| 596, chapter 2. **Doubtful** | The R2 adapter asked for through Jerry's fork | `chapter` of 596, or of 591 | It serves two open goals: 591's media layer and 596's practice of contributing through a fork. What is being taught is the fork, so 596 keeps it and `relates_to` 591 records the other. |
| 1003 | Six variations of one explainer, in one episode as `part-01` to `part-06` | `separate`, with six parts inside | "Made again" needs both makings to stand as works. Six variations asked for at once are one result, so they take parts and not five new numbers. |

Two limits show in the table. The rule answers from the goal an episode states, so
an episode whose goal is narrower than its practice (587, 590) receives chapters
the rule would send away. And work that serves two open goals has two right
answers: the agent chooses the one whose teaching it is, and relates the other.

### What answers the rule

The agent does, before it mints. The doors show what the answer depends on.

- `mkepisode --nearest -t … -g … -r …` and `chronicle_episode_mint` with `dryRun`
  show the rule and the episodes to look at: the five nearest by words, shared
  references and date, then the three most recent. An episode whose number the
  goal names comes first. The pairs of words in a title count too, everyday ones
  included, so that "What an episode holds" is found by a title that also begins
  "What an episode". The eight held the episode the manifest continues or branches
  from in 49 of 59 edges (2026-12-23).
- `--opened-as <branch> --of <episode> --because <why>` (`openedAs` on the tool and
  the API) records the answer. It writes `opened_as: {branch, of}` in
  `episode.yaml` and the lineage edge the branch calls for, whose `relation` is the
  sentence given in `--because`. The sentence is written once: `opened_as.reason`
  holds it only when no edge does, as for `separate`. `chapter` is refused with the
  command that opens one.
- A caller that answers nothing mints as before, and still receives the rule and
  the nearest episodes.

A decision model does not answer in the agent's place. On sixteen cases of the
chronicle, the kit's `when-to-open-an-episode` gave the branch written above in
three with eight yes-or-no questions, and in ten with one forced choice, most of
them at a confidence under 0.32. The model and the cases are in the kit
(`decisions/`, jgwill/miadi-orchestration-kit#222), so a later version is measured
on the same ones.

### The chapter, a record

A chapter is a part of one episode's goal. It has no episode number, no folder at
the chronicle's root and no wheel node. The contract is `episode-chapter` in
`@miadi/episodic-memory-schema`.

**Its files make it.** `segment-grammar.ts` in the same package is the one copy of
the grammar, and the room, `mkchapter` and the terminal read through it. A segment
opens on a text file with a role (`chapter-03-<slug>-script.md`), on a bare text
file (`chapter-09-<slug>.md`), or on a folder of that name. A lone recording opens
none. A file or a folder whose name extends a chapter's stem is kept beside it.

**Its record says what the files cannot**, under `chapters:` in `episode.yaml`:

```yaml
chapters:
  - id: chapter-03-asgo-from-code-to-package   # the stem: the key
    title: ASGO, from code to package
    state: open                                # open | closed
    opened_by: miadi-tmux://mia@gaia:episode-587-mia-companion
    opened_at: 2026-12-22T22:05:48.000Z
    answers: how the Assembly's launchers became one package
    relates_to:
      - ref: miadi-screenwalk:2612211301
        relation: opened from
```

- The key is the stem, because two chapters may carry one number.
- A chapter with no record is a chapter. A record is added to one that exists with
  `mkchapter --existing`, which leaves its files as they are and writes no opening
  date it does not know.
- The next number is one past the highest in the folder and the records. A number
  left free below it stays free.
- `opened_by` may name a session. The room shows a session's address only to a
  person who may write.

**It is born with `mkchapter`** (`passages`), which writes the text file and the
record and prints the address and the path-limited commit:

```bash
mkchapter --episode 596 -t "ASGO, from code to package" \
  --answers "how the Assembly's launchers became one package" \
  --opened-from miadi-screenwalk:2612211301
```

### What could be regrouped, and is left where it is

No episode is renumbered and no folder is moved by this specification. These were
met while the table was read.

| Where | What it is | What it could become |
|---|---|---|
| 590, `chapter-choosing-what-to-read.md` | A chapter with no number, which no reader shows as one | the next chapter of 590 |
| 325, `chapter-transitions.md` | A text about transitions between chapters | nothing: its name only looks like a chapter's |
| 590, chapter 2 | The Studio route between ilex and eury | an episode that `continues_from` 590 |
| 596, chapter 2 | The R2 adapter | it stays, with `relates_to` 591 (already written) |
| 079, `follow-up-062-…` | An empty vessel whose slug says it follows 062 | `branch_of` or `continues_from` 062, once someone says which |
| 103, `…-phase-2` | A second phase, said in the slug | `continues_from` the first phase |
| 095, `…-agent-v2` | A second version, said in the slug | `branch_of` the first version |
| 250, files of the former 294 | Leftovers of the folder that became 301, routed under 250 on 2026-07-31 | beside 301 |

### What an iteration inherits and what it does not

| Inherits | Does not inherit |
|---|---|
| The root's address prefix (`ep128.2` names 128) | The root's number, folder name, or wheel node |
| Its goal lineage, via the `branch_of` edge's `relation:` prose | Its status, artifacts, or segment files |
| Its position in the opus, computed | Anything editable on the root — a new making writes **nothing** into the folder it branches from |

The last row is the discipline that makes derivation safe: creating `ep128.2`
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

- `--kind branch-of` is in the CLI, the MCP tools and the API since
  `@miadi/inquiry-weave` 0.22.0 (jgwill/Miadi#1347). Until then only the authoring
  surface lacked it, which is why the corpus had four `branch_of` edges and six
  slugs saying the same thing by hand.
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

**Scenario: Making an episode a second time**

**User Intent:** Make the interactive projection of episode 128 again, for another
reader, without disturbing what 128 and 131 hold.
**Current Reality:** 131 carries `branch_of` 128 and reads as `ep128.2`.
**Natural Progression Steps:**
1. `mkepisode --nearest` with the title and the goal: 128 and 131 are shown, and
   branch 2 holds.
2. Mint with `--opened-as made_again --of 128 --because "<what this making does
   differently>"`. The manifest is born with `lineage.branch_of` and `opened_as`.
3. The vessel is committed and pushed. The number is claimed.
4. The edge is written on the wheel, or reported `pending`.
5. The catalog derives the address: `ep128.3`. 128 is unchanged, on disk and on
   the wheel.
**Achieved Outcome:** A third making that names its parent in a field and keeps
the reason it exists.
**Supporting Features:** `nearestEpisodes`; `opened_as`; `lineage.branch_of`;
ordinal derivation in `chronicle-manifest.ts`.

**Scenario: Work arrives while an episode is open**

**User Intent:** A film and a screenwalk of it need a place in the chronicle.
**Current Reality:** An agent about to mint episode 598. Episode 596 is open, and
its goal names one workspace per film.
**Natural Progression Steps:**
1. The agent runs `mkepisode --nearest`. 596 is among the nearest, with its goal.
2. Its result serves 596's goal: branch 1. No number is taken.
3. `mkchapter --episode 596 -t … --answers … --opened-from …` writes
   `chapter-03-…-script.md` and its record.
4. The files are committed. `miadi-chronicle://596/chapter-03` opens the room on
   the chapter.
**Achieved Outcome:** One addressable chapter that says who opened it, from what,
and what it answers, in an episode that keeps one number, one folder, one wheel node.
**Supporting Features:** `openEpisodeChapter`; `segment-grammar.ts`; the DSL's §15.

---

## Black-Box Test

Another LLM can implement from this spec alone: the address grammar and its three
forms; the rendering of each form on filesystem, `episode.yaml`, and wheel;
the derivation of the iteration ordinal from `branch_of` chains and why it is not
stored; the four-branch decision rule for new number vs. sub-address vs. segment,
with the cases it was read on; the chapter's record, its key and its birth;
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
