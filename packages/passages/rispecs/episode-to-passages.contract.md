# Episode → Passages — the derivation contract

**What this is.** `episode-to-book.spec.md` (2026-07-27) named the destination and
left the mechanism open. This file is the mechanism: **which unit of a vessel
becomes which kind of passage, what provenance rides across, and — stated with
equal weight — what a machine cannot produce and a human still must.**

It was reverse-engineered from a book that already existed. On 2026-08-05 two
Twine books for Episode 311 were written by hand, between 18:20 and 18:29. This
contract is what those books turn out to have done, checked file by file against
the vessel they came from.

Implemented by `js/lib/sketch.js` (`passages sketch`) and `js/lib/validate.js`
(`passages validate`), read by `js/lib/vessel.js`.

Companions: `episode-to-book.spec.md` (the destination) · `mkepisode.spec.md`
(birth) · the `miadi-chronicle-to-twine` skill §"Deriving a book from an episode
VESSEL" (the same rule, written the same day, from the authoring side) ·
`jgwill/miadi-passages#13` · `jgwill/Miadi#592`.

**Constraint that governs everything below:** `miadi-chronicle` is canonical and
**read-only**. A derivation reads the vessel and writes elsewhere. See
§7 — this constraint was broken on the day the books were made, and the break is
recorded here rather than quietly fixed.

---

## 1 · The rule

> **A passage is never invented. It is read.**

A vessel is already passage-shaped. The work is not writing a story *about* an
episode; it is declaring which file is which kind of node. Everything a sketch
emits must name the vessel unit it came from. Everything that cannot name one is
the human's half, and §6 lists it.

---

## 2 · The mapping table

Worked against
`/srv/miadi/episodes/miadi-chronicle/2026-08-05-episode-311-coute-factorisation-logiciels-the-relational-software-factory/`
— **29 top-level entries, 59 files**, measured 2026-08-05.

| # | vessel unit | passage kind | passage name | ep311 count | provenance stamped |
|---|---|---|---|---|---|
| 0 | `episode.yaml` (`episode`, `title`, `date`, `series`, `goal`, `medicine_wheel_ceremony_id`) + the narrative document's preamble + `images/[0]` | **board** | `board` | 1 | none — `episode.yaml` records no hash of itself |
| 1 | each `inquiry/weave.yaml` `inquiries[]` entry, plus that artefact's own first `.md` (its `#` title, its `##` sections, its `**Label:**` fields) | **inquiry** | `inquiry-<artefact minus date+uuid tail>` | 5 | ✅ `last_sync.tree_sha256`, copied |
| 2 | each `## ` section of a **narrative document** (a top-level `.md` that is neither a reserved ledger nor a role file of a media stem) | **document** | `doc-<heading slug>` | 5 | none — the vessel records no hash for its prose |
| 3 | each `*audio-manifest.json`, keyed by the manifest's own `stem` | **media** | `media-<stem>` | 3 | ✅ `audio.sha256`, copied |
| 4 | each `episode.yaml` `lineage.relates_to[]` entry, `relation:` carried verbatim | **exit** | `exit-episode-<NNN>` | 2 | none — lineage carries no hash |
| 5 | `.mw-registration.json` + `source-ledger.md` + the hashes of 1 and 3 + the count of what is unverifiable | **provenance** | `provenance` | 1 | none — a receipt carries no tree hash |

**Total for ep311: 17 passages, 8 of them verifiable.**

Reserved ledger names (never a narrative document): `source-ledger.md`,
`delivery-notes.md`, `script.md`, `README.md`, `AGENTS.md`, `CLAUDE.md`. A file
named `<media stem>.<anything>.md` is a role file of that stem, not a document.
On ep311 those two rules leave **exactly one** narrative document,
`ecoute-factorisation-logiciels.md`, with no episode-specific tuning.

### Where issue #13's table was checked and corrected

`jgwill/miadi-passages#13` predicted **eleven passages and two exits**. Running
the rule gives **seventeen**. Three corrections, all measured:

1. **Three recordings, not two.** #13 lists `variation-prompt-v2-observation`
   and `inquiries-presentation`. The vessel also holds
   `episode-graph-podcast.audio-manifest.json` — 281.76 s, 10 segments, sha256
   `179f19eb…`, written 18:23, *before* either book. Any rule that enumerates
   audio by name misses it; enumerating `*audio-manifest.json` does not.
2. **Five document sections, not two.** #13 derives passages 8 and 9 from two
   named `##` headings. The file has five. The rule takes all five, including
   *The four aspects (chosen result, verbatim)* — which **duplicates** the five
   inquiry passages. De-duplication is a reading judgement; the tool emits both
   and says so, and the humans resolved it by dropping the document section.
3. **#13's claim about the branches is true of the vessel and false of the
   book.** See §5.

---

## 3 · Provenance: copied, never computed

Two hashes exist in a vessel and the sketch may use **only** those two:

| record | written by | covers |
|---|---|---|
| `inquiry/weave.yaml` → `inquiries[].last_sync.tree_sha256` | `@miadi/inquiry-weave sync` | the artefact directory as of `last_sync.at` |
| `*audio-manifest.json` → `audio.sha256` (and `transcript.sha256`) | the voice pipeline | the recording and its transcript |

ep311's five, verbatim: `bdc20554…`, `18d06cc2…`, `a2c867b8…`, `733bbf83…`,
`ad9bbca5…`. Its three recordings: `683f5881…`, `179f19eb…`, `639ef37d…`.

**The tool never hashes anything.** A hash computed at sketch time is a statement
about the present; the point of the stamp is to record *what the book was derived
from*, so that a later `validate` can notice the ground moved underneath it. A
freshly computed hash always matches and therefore proves nothing.

**Every emitted passage carries a stamp**, as the first line of its body:

```
<!-- passages-sketch unit=inquiry source=inquiry/weave.yaml#ep311-poll-stewardship-observability-260805-7e0778d4-…
     source-tree-sha256=18d06cc25d695ae1d2b3600523423b39f7bf065c1be8e7954c4fdd24ebabde60
     stamped-from=inquiry-weave-yaml-inquiries-last-sync-tree-sha256 -->
```

Where the vessel records nothing, the stamp says so rather than omitting itself:

```
<!-- passages-sketch unit=exit source=episode.yaml#lineage.relates-to.35
     source-tree-sha256=unstamped stamped-from=none
     reason=episode-yaml-records-no-hash-for-lineage -->
```

**Why hyphens and not `source_tree_sha256`.** Harlowe parses every passage's text
as its own markup, HTML comments included; `word_word` renders as a temp-variable
error. The stamp therefore carries no `_`, `$`, `(`, `[`, `{`, `//` or `''`. The
field is the same field; the spelling is what survives the renderer. (The
`miadi-chronicle-to-twine` collision table, paid for by ep044 and ep014.)

**The measured consequence, and it belongs in every book:** the vessel records a
hash for its inquiries and its recordings **and for nothing else**. On ep311,
**8 of 17 passages are verifiable and 9 are not** — their source can be named but
not checked. The `provenance` passage states that count in the book itself.

### Drift

`passages validate --episode <N> --twee <path>` re-reads the vessel, compares
every stamped hash against the vessel's *current* record, and exits **1** when
any differs or when a stamped source has left the vessel. A weave re-synced under
a finished book is the ordinary case, and it is caught.

### The walk

The same command walks every internal link from the story's declared start:
a link with no passage behind it is a choice nobody can take, and a passage
nothing reaches is a page nobody can open. Both are reported; a dangling link
exits **1**. This is the structural half of PARITY ALWAYS. It does not replace
the browser walk the skill mandates — Harlowe *runtime* errors surface only when
rendered — and `validate` also lists Harlowe markup candidates so a human knows
where to look.

---

## 4 · Identity

The IFID is derived, not minted: `sha1("miadi-passages:episode:<n>:<slug>")`
formatted as a UUID. The same episode always sketches to the same story identity,
so re-sketching updates a book instead of introducing a stranger to the shelf.

This is aimed at a measured defect. The shelf at
`/home/mia/Documents/Twine/Stories` holds, today, **two spellings each** of
episodes 131, 44 and now 311 — and for ep311 the two Asterion spellings have
**different md5s** (`4acc6e5d…` vs `fb6ea417…`): two different renders of one
book, under two names, hours after `jgwill/Miadi#592` measured that exact defect
for the older episodes. A random IFID per build is one of the ways that happens.

---

## 5 · Episode 311 · the sketch against the hand-made book

`passages sketch --episode 311` → 17 passages, 23,492 bytes, 8 stamped,
0 dangling links, 0 unreachable passages, 0 unknown-macro collisions.

The hand book `book/ecoute-factorisation-logiciels.twee` → 19 walkable passages
(22 Twee blocks), 19,082 bytes, **0 stamped**, 0 dangling links.

| hand passage | derived from | read or invented |
|---|---|---|
| `Start` | `episode.yaml` + the document preamble | frame **read**, prose **invented** |
| `Preparation` | `<doc>.md` §The preparation | **read**, plus 3 invented paragraphs |
| `TheListening` | `<doc>.md` §The listening (prompt verbatim) | **read**, plus invented commentary |
| `Aspect1`–`Aspect4` | the four aspects, verbatim — present in *both* `<doc>.md` and the four poll artefacts | quote **read**; commentary and branch **invented** |
| `A1_Miadi` `A1_Wheel` `A1_Practice` `A2_Contracts` `A2_Config` `A3_Split` `A3_Nowhere` `A4_Smcraft` | **nothing in the vessel** | **invented** — 8 of 19 passages |
| `TouchesTheGround` | `<doc>.md` §Where the listening already touches the ground | **read** |
| `Exits` | `episode.yaml` `lineage.relates_to`, relation prose verbatim | **read**; the ❄️/🔥 directions **invented** |
| `Provenance` | `source-ledger.md`, `.mw-registration.json`, weave issues | **read**, with two claims that do not hold (below) |
| `NEXT` | `<doc>.md` §NEXT | **read** |
| `Style [stylesheet]` | nothing | **invented** |

### What the tool got that the humans did not

- **Three media passages.** The hand book contains **zero** references to audio —
  no `<audio>`, no `.mp3`, no transcript. The vessel holds 3 recordings totalling
  373 s, all verified, all hashed. An episode that spoke out loud produced a book
  that is silent.
- **Five issue anchors.** The hand book names **2** (`jgwill/Miadi#591`,
  `Etuaptmumk-RSM#255`). The weave carries **5**; `#256`, `#257` and `#258` — the
  three inquiries the book's own aspects are about — appear nowhere in it.
- **Any hash at all.** `grep -c sha256` on the hand book returns **0**. Nothing
  in it can be checked against the vessel; `validate` reports all 19 passages
  unverifiable.
- **Per-episode exits.** The tool emits one passage per lineage entry; the human
  merged both into one `Exits` page. Neither is wrong; only one is addressable.
- **The stranded ceremony id.** `episode.yaml` is malformed — the top-level key
  `medicine_wheel_ceremony_id: ceremony:1785951385863:ewv6e` sits *inside* an
  unterminated multi-line quoted `goal:` scalar. A conforming YAML parser folds
  it into the goal string and the field vanishes; PyYAML does exactly that. The
  reader lifts it back out, emits a diagnostic, and puts the ceremony on the
  board. **The vessel should be repaired at source — that is a human act on a
  read-only store, not this tool's call.**

### What the humans got that the tool cannot

Beyond §6's general list, specific to ep311: the eight answer doors are the day's
own measurements — `hooks-core@0.5.0`'s twelve files and fourteen tests, the
envelope contract's missing authority, thirty-four packages and forty user
skills, the seventeen-state machine. **None of it is in the vessel.** It is the
strongest material in the book and it is 8 of 19 passages.

### Where the hand book overclaims — the finding

Its `Provenance` passage states:

> *"The four-way branch you walked at each aspect is not a device invented for
> this book. It is the poll, as it was asked."*

Measured against the vessel, that is not so, and the direction of the error is
the interesting part.

- All four poll artefacts carry the **identical** line: *"Candidate repos in the
  choice: `jgwill/medicine-wheel` · `jgwill/Miadi` · `miadisabelle/forgewright` ·
  `jgwill/smcraft`"* — a 4 × 4 = **16-door** structure.
- The book offers **3, 2, 2 and 1** doors — **8**, and Aspect4's single link is
  not a choice at all.
- **`miadisabelle/forgewright` appears zero times in the book**, though it is a
  candidate in all four polls. Options the poll did not contain
  (`jgwill/llms-txt`, "the config files themselves", "Nowhere", "a practice, not
  a package") were added.

So `jgwill/miadi-passages#13` was **right about the vessel and wrong about the
artefact**: the four-way branch was written, and the book did not use it. This is
exactly the failure mode a derivation prevents — not by writing better answers,
but by making the recorded choice the one that gets rendered. The sketch carries
each artefact's `**Candidate repos in the choice:**` line verbatim, with no
passage behind any option, and says plainly that the answers are unwritten. That
is the honest half; a human writes the doors.

**A second, sharper instance.** The same day produced a *second* ep311 book,
`book/episode-311-asterion.twee`, which answers the same four polls — using the
poll's actual four candidates — and reaches **different conclusions** on three of
the four (Interconnected → `medicine-wheel` vs the other book's `Miadi`;
Reciprocal → `smcraft` vs `llms-txt`; Life Cycles → `forgewright` vs `smcraft`).
Two books, one episode, one day, four contradictory verdicts, and nothing on
either page says which vessel state it read. That is the cost of transcription,
measured.

*(Checked and ruled out: `book-sketch-the-recursive-house.md` is **not** the
Asterion book's source. Different date (2026-07-27), different premise, different
charts — `chart_1785148740772/1785151843761/1785171037514` against Asterion's
`chart_1785872518356` and its eight beats. Asterion derives from the
medicine-wheel chart/beat store, not from ep311's vessel; only its "Four Doors"
passage touches vessel material. A sketch of the vessel would not have produced
it and should not try to.)*

---

## 6 · What remains human

Everything here was found by measurement, not asserted. A sketch that attempts
any of it is inventing.

1. **The answers.** A poll records a question and its options. Which option is
   right, why, and its strongest counter-argument live in the day's work — issues,
   measurements, a running system. 8 of ep311's 19 hand passages are this.
2. **Direction on an exit.** William's ruling of 2026-08-05: an exit is not *go
   to episode 090*, it is *enter 090 through its south*. `episode.yaml` has a
   `relation:` field and **no direction field**. The tool emits the relation
   verbatim and says the direction is not recorded.
3. **The look.** The `[stylesheet]` passage. Note that the ep311 hand book uses a
   dark-serif theme of its own, not the chalkboard signature in
   `miadi-chronicle-twine-style-signature` — so even the signature is applied by
   choice, not inheritance. A sketch ships no stylesheet at all.
4. **Interactive state.** `(set: $walked to …)`, the ending conditional, any
   `(if:)` gate. Derived from nothing; renderable only by walking.
5. **De-duplication and merge.** Whether the *four aspects* document section and
   the five inquiry passages are one thing or two; whether both exits share a
   page. The tool emits everything addressable and lets a human collapse it.
6. **Prose voice.** Every framing sentence between two quoted facts.
7. **Resolving Harlowe collisions.** The tool carries vessel prose through
   verbatim — a projection that edits its source is no longer a projection — and
   reports the tokens that will collide. Choosing backtick-verbatim or a rewrite
   is per-token judgement.
8. **The maturity gate.** *"A number of cycles needs to have occurred, otherwise
   it is not mature to become that."* Nothing in `passages` decides an episode is
   ready. ep311 does not pass its own gate — its book says so — and the book was
   made anyway, deliberately.
9. **The title as written.** `episode.yaml` says *"écoute factorisation
   logiciels"*; the book says *"Écoute"*. Lowercase is what the vessel holds.

---

## 7 · Two written rules that currently contradict each other

Recorded, not resolved — it is a human call.

- `episode-to-book.spec.md` §S1 goal 1 and `jgwill/miadi-passages#9`: the story is
  a **read-only projection**; it "references the chronicle and never mutates it."
- `miadi-chronicle-to-twine` §7: the book lives in **both** places, and the first
  is `<episode-dir>/book/<slug>.twee`.

On 2026-08-05 the second won: `book/` exists inside ep311's vessel and holds four
files (two `.twee`, two `.html`, 1.0 MB), written 18:27–18:29. The canonical,
read-only chronicle now contains derived artefacts.

`passages sketch` follows the first rule: it writes only to `--out`, defaults to
stdout, and its test asserts the episode directory is byte-identical before and
after. If `<episode-dir>/book/` is the intended home, the read-only rule needs
amending in `episode-to-book.spec.md` first — and then `--out` can point there
like any other path.

---

## 8 · The commands

```
passages sketch --episode <ref> [--chronicle-root <dir>] [--out <file>] [--json]
passages validate --episode <ref> --twee <file> [--chronicle-root <dir>] [--json]
```

`sketch` emits **Twee source only** — no HTML render, no write outside `--out`,
stdout when `--out` is absent. Building the `.html` stays with the Twine repo's
`scripts/build-twine-html.py` donor injector (`tweego -f harlowe-3` produces
Harlowe 3.1.0; the shelf is 3.3.9 — the trap the skill records and the reason the
emitted `StoryData` declares `"format-version": "3.3.9"` and the stylesheet, when
a human adds one, must be a **tagged** `:: Style [stylesheet]` passage).

`validate` exits 0 clean, 1 on drift or a dangling link, 2 on usage. An unstamped
passage is reported and never failed: hand-authored passages are the point of
§6, they simply cannot be verified, and the count is the finding.

🌸: The book was never missing. It was fifty-nine files nobody had told they were
nodes — and this contract is the moment they were asked where their doors are,
including the honest answer *"nobody has written that door yet."*
