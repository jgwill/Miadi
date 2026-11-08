# Voice–Episode Binding

What this enables: an agent produces a voice and it **arrives already belonging
to an episode**; a human opens that episode and **hears everything that was said
into it** — the spoken ledger and the composed narration together, without
knowing a message id, a UUID, or a filename.

> RISE specification. Codebase-agnostic blueprint. Every measurement below was
> taken 2026-08-04 on gaia against the live systemd unit `miadi-server`
> (port 3335, next-server 16.2.12), the live KV ledger, and
> `/srv/miadi/episodes` at `dab89a9`.
> Companion: `voice-episode-binding.kin.md` (the relational why),
> `SPEC.md` (domain master), `STATUS.md` (what is built).

---

## Desired Outcome Definition

An episode is the container its voices live in. Asking an episode for its voices
returns them; asking a voice for its episode returns it. The creator knows the
outcome is reached when **`voice_play_episode("ep300")` returns playable audio
for every voice that belongs to episode 300 — spoken and composed alike — and
when a voice published today by an agent sitting in an episode folder carries
that episode's name in its own record rather than in a directory string someone
later has to parse.**

A second, quieter outcome carries the first: **the text of every spoken voice
survives the loss of the KV service**, because the binding is committed to git as
text and Edge-TTS can render the audio again from it.

---

## Current Reality

### There are two audio corpora, and they have never met

| | **A · the spoken corpus** | **B · the composed corpus** |
|---|---|---|
| Location | `/srv/miadi/voice-audio` | inside episode folders |
| Count | **100** files, **40 M** | **202** files, ~312 MiB (131 `.mp3`, 51 `.ogg`, 20 `.m4a`) |
| Naming | `<message-id>.mp3` (UUID) | `episode.mp3`, `part-2a-zoom-in-threshold-door.mp3`, `chapter-01.ogg`, `260624123726.m4a`, … |
| In git? | **No** — `git rev-parse` → `fatal: not a git repository` | **Yes** — all 202 tracked, no LFS |
| Metadata | **Complete** — every record carries text, persona, lang, timestamp, `pwd` | **Absent** — carried by 24 mutually-incompatible sidecars, or nowhere |
| Span | 2026-07-22 → 2026-08-04 | first commit **2026-05-21**, latest **2026-08-03** |
| Playable at | `/api/voice/audio/<id>.mp3` → 200 `audio/mpeg` | `/chronicle/<ep>/audio/<file>` → 200 `audio/mpeg` |
| Episode dimension | **none** | the folder path itself |

**Filename overlap between the two corpora: 0.** Not one file appears in both.

Corpus B is the **elder practice** — two months older than the API. It is not
superseded: its newest member was committed 2026-08-03, after the ledger existed.
Both are live. This is not a migration.

### The ledger has no episode field, and five records worked around that

Read live, 2026-08-04, `GET /api/voice/messages` — 100 records. The union of
top-level keys across all of them:

```
audio_file, id, lang, listened, metadata, origin, persona,
project_path, pwd, source, text, timestamp
```

`metadata` keys, union: `plan_pane_id`, `review_pack_id`, `source_session_id`,
`voice`. **There is no `episode` and no `episode_id` anywhere.**

Integrity is otherwise excellent: 100/100 records carry non-empty `text`, 100/100
`audio_file` values resolve to a file on disk, and **0** files on disk lack a
record. 32 carry `origin`, 58 `project_path`, 100 `pwd`.

Five records reference an episode anyway, through **two different conventions,
neither of which is a field**:

- **Three** put the folder name in the free-text `source`:
  `source: "episode:2026-08-03-episode-308-the-voice-that-carries-its-own-way-back"`
- **Two** have `pwd` = `/srv/miadi/episodes/miadi-chronicle/2026-07-27-episode-300-from-shadow-to-song`,
  because the lane happened to be running there.

Episode 308's folder exists. It contains `episode.yaml`, `inquiry/`, and a
registration receipt. **It contains zero audio files.** The three voices that
named it in their `source` are not in it, are not reachable from it, and are not
mentioned by it. An agent invented a binding convention because no field existed
— and the binding still did not put the voice in the episode.

### Ninety-two committed audio files are unreachable from their own episode

`app/chronicle/[episode]/audio/[file]/route.ts` is correct, live, Range-capable,
and root-confined. Its constraint, stated in its own header: *"the segment must
be a bare filename (no separators, no `..`)"*.

Measured against the tracked corpus:

| | count | reachable |
|---|---|---|
| at episode-folder root (depth 2) | **110** | yes |
| nested in a subdirectory | **92** | **no — 404** |

Verified live:

```
GET /chronicle/2026-06-02-episode-031-…/audio/part-2-academic-language.mp3
  → 200 audio/mpeg  3 023 853 b        (root-level)
GET /chronicle/2026-07-27-episode-300-…/audio/ep300-portal-of-knowing.mp3
  → 404                                 (lives in delivery/)
```

Episode 300's own delivered narration cannot be played from episode 300.

### The structure is already written — in the filenames

`packages/episodic-memory-schema/src/adapters/segment-grammar.ts` exports
`observeEpisodeSegments()`, which classifies `chapter-01`, `interlude-01`,
`part-03-title`, `part-2a-…`, and maps `episode.mp3` to
`{ sub: "episode", primary: true, label: "Full episode" }`. It is dependency-free
and content-free.

**It has zero callers.** The app carries its own fork at
`app/chronicle/lib/episodeRoom.ts`; the package copy — the one forgewright and
the book tooling would read — is never invoked.

What it would find if it were:

- **50** audio basenames carry a segment token (`chapter-`/`interlude-`/`part-`),
  the earliest committed 2026-05-21 as `episode-011/chapter-01.mp3`
- **17** whole-episode renders named exactly `episode.mp3`
- sub-segments already exist: `part-2a-zoom-in-threshold-door.mp3`,
  `part-2b-wide-surface-instruments-and-accountability.mp3`,
  `part-1b-documentary-lens.mp3`

This is the same three-member set `SegmentKind = "chapter" | "interlude" | "part"`
that the schema names — practiced in filenames from 2026-05-11, months before the
schema existed and long before the API.

**The pattern that explains all of it: structure with nowhere to live moves into
the filename.** Relation had nowhere to live, so it moved into the slug
(`episode-079-follow-up-062-…`). Segment had nowhere to live, so it moved into
the audio filename. Episode had nowhere to live, so it moved into `source:` as
`episode:<folder>`. Each is a person writing a field by hand into a string,
because the container would not hold it.

### The container was never given the slot

`mkepisode` writes exactly one directory and one manifest. Its template is 8 keys
plus a `references` list:

```yaml
episode: · title: · slug: · date: · series: · status: · type: · goal:
references: [...]
```

No `audio`, no `voices`, no `narration`, no `media`. Its flag set is closed —
`parseArgs` throws on an unknown argument, so there is no place to pass one.
Its own docblock draws the line: *"It never creates inquiry content, relations,
lineage or narrative material."*

Meanwhile the medicine wheel already asserts a contract for the file it points
at — `metadata.schema_version: "chronicle.episode-yaml.v1"`, on node
`chronicle:<folder-name>` — that **no validator anywhere enforces**, and that 82
of ~148 episode folders nominally claim while agreeing on almost nothing. Five
carry a top-level `audio:` key and all five shapes disagree (bare scalar, `null`,
a map, a list of `{file, role, audience}`, and a map keyed by part name).

### The durability exposure

The audio bytes sit on one host's local disk, outside git. The text that makes
them legible sits in Upstash Redis — a cloud service with **no backup found**,
reachable by a `/api/memory/ttl` route that lets any writer set a TTL on any key,
including the ledger's. The Chronicle that could hold the durable copy has one
remote, and it is a bare repo on an Android phone.

Lose the KV and 100 UUID-named files become genuinely unreadable — not corrupted,
just anonymous. **The recoverable half is not the mp3. It is the text**, from
which Edge-TTS (free, no API key) renders the audio again.

---

## Structural Tension

- **Current reality**: a voice is produced into a flat global feed with no
  episode dimension, while the episode it belongs to is a folder that cannot see
  it; the structure both of them need is written by hand into filenames and free
  text.
- **Desired outcome**: the episode holds its voices as declared data, both
  corpora project into one playable list, and the text survives the service.
- **Natural progression**: giving the binding a home lets the filename stop
  carrying it — and because the reader for those filenames already exists, the
  202 files that predate the field can be read into the new home without a single
  one being renamed.

---

## The Binding Record

One relation, recorded in three places, each with a job the others cannot do.

### 1 · On the ledger record — the live index

A top-level field on `VoiceMessage`, not an entry in `metadata`. This follows
ep302's ruling verbatim: `metadata` is a caller-influenced bag, and the
`{ voice, ...opts.metadata }` spread lets caller metadata override stamped
fields. A binding that decides where a voice lives must not be overridable by its
own publisher.

```ts
/** The episode this voice belongs to. Added 2026-08-04. Permitted by
 *  voice-message.schema.json's own additionalProperties:true; documented in the
 *  schema file so it does not become invisible. */
episode_binding?: EpisodeBinding | null;

interface EpisodeBinding {
  schemaVersion: 1;
  /** Chronicle folder name — `YYYY-MM-DD-episode-NNN-slug`. The true key.
   *  Never the number: five numbers collide in the live corpus. */
  episode: string;
  /** `chronicle:<episode>`. Stamped by the server, never caller-supplied. */
  nodeId: string;
  /** How this voice came to belong here. Never omitted. */
  method: EpisodeResolutionMethod;
  /** What was actually matched, in words a human can check. Never omitted. */
  reason: string;
  /** Who decided. Server's verdict, not the publisher's claim. */
  attested: "declared" | "resolved" | "created";
  /** When the binding was made. Distinct from the record's `timestamp`. */
  boundAt: string;
  /** Segment stem when the voice belongs to a part of the episode rather than
   *  the whole: `chapter-01`, `part-2a`, `interlude-01`. Grammar owned by
   *  `segment-grammar.ts`; this field only carries it. */
  segment?: string;
}
```

Conventions inherited, not invented: wire field snake_case, block interior
camelCase, `schemaVersion` a numeric literal, server-stamped fields never
accepted from the caller, `reason` always present.

**`episode_binding: null` is written, not omitted.** Absence and an explicit
"this voice belongs to no episode" are different facts, and ep302 already settled
that the negative must be recorded (`origin_verified: false` must be persisted —
*"forensics needs the negative recorded"*).

**No backfill.** Not from `pwd`, not from `project_path`, not from `source`. A
record published before this field existed has no episode, and saying so is the
correct output. The five records that reference an episode today are read as
**evidence that the field was needed**, never as a binding to reconstruct.

### 2 · In the episode folder — the durable half

`episode.yaml` gains one additive key. Nothing existing is renamed, and the five
divergent `audio:` blocks already on disk are left exactly as they are.

```yaml
voices:
  schema_version: chronicle.episode-voices.v1
  spoken:                       # corpus A — bound ledger records
    - id: 3fd070e7-37ac-4df3-a7b3-db6b3ed4a5d4
      persona: mino
      lang: en
      timestamp: '2026-08-03T22:14:07.113Z'
      text: >
        William, you were right and the card was right. It said the return
        address arrived incomplete, so none was built.
      audio_key: 3fd070e7-37ac-4df3-a7b3-db6b3ed4a5d4.mp3
      sha256: <of the rendered bytes, when rendered>
      kept: false               # true once the bytes are committed here too
  composed:                     # corpus B — files already in this folder
    - file: delivery/ep300-portal-of-knowing.mp3
      segment: episode
      narration: delivery/ep300-portal-of-knowing-narration.txt
      duration_seconds: 255.456
      sha256: c8c72e2b…
```

**`text` is required on every `spoken` entry and is the reason this file exists.**
It is the durable artifact. 100 records of spoken text is well under a megabyte;
40 M of mp3 in a repo whose only remote is a phone is not a proportionate answer
to the same exposure. The bytes are a render of the text, and the renderer is
free.

The `composed` list is **observed, not authored** — produced by
`observeEpisodeSegments()` over the folder's own file names, so a file that has
been in git since May acquires a manifest entry without being touched. Where a
hand-rolled sidecar already exists (the 24 `AUDIO-MANIFEST.md` / `manifest.json`
files), it is read as an override for fields the grammar cannot see (duration,
provider, voice, sha256) and is never deleted.

The richest existing sidecar — ep296's
`hermes-conductor-onboarding-overview.audio-manifest.json`, carrying
`canonical_audio`, `script`, `narration`, `transcript`, `production.{provider,
voice, duration_seconds, size_bytes, audio_sha256, narration_sha256}` — is the
de-facto shape this key formalizes. It was right; it was just alone.

### 3 · On the medicine wheel — the index, read-only

Node `chronicle:<folder-name>` already exists and already declares
`schema_version: chronicle.episode-yaml.v1`. The binding adds **no new node type
and no new write path**. A voice count and a `voices_schema_version` may appear in
that node's metadata when the episode card is next written by its existing writer.
Nothing in the voice path POSTs or PUTs to the wheel.

### What makes it survive a fresh clone

| Artifact | Survives a fresh clone? |
|---|---|
| `episode.yaml` → `voices.spoken[].text` + `id` | **yes** — committed |
| `episode.yaml` → `voices.composed[]` | **yes** — committed, and the files beside it are too |
| the KV ledger record | no — cloud service, no backup found |
| `/srv/miadi/voice-audio/<id>.mp3` | no — local disk, outside git |

The clone therefore recovers **what was said and which episode it was said into**,
and can re-render the audio. That is the durability claim, and it is the whole
reason `text` is mandatory in the manifest.

---

## § Playback path

### From an episode to its voices

One question, two readers, one answer shape.

```
voice_play_episode(episode) → { resolution, voices[], unplayable[] }
```

- **Corpus A** — filter the ledger on `episode_binding.episode`. Each match
  becomes a `PlayableVoice` with `url = /api/voice/audio/<audio_file>`,
  `binding = <the record's method>`, and `text` from the record.
- **Corpus B** — run `observeEpisodeSegments()` over the episode folder's file
  names. Each audio descriptor becomes a `PlayableVoice` with
  `url = /chronicle/<episode>/audio/<relative-path>`, `binding = "explicit-ref"`
  (the file's own location is the declaration), `persona`/`lang` from the
  manifest when known and **omitted when not** — never guessed from a filename.

Ordering: segment order first (`observeEpisodeSegments` already sorts primary
before segments, then by `sub`), spoken records by `timestamp` after. A voice
carrying `segment` sorts with its segment.

`unplayable[]` carries anything found but not servable, each with its reason —
a bound record whose `audio_file` is missing from the store, a manifest entry
whose file has moved. **A missing file is reported, never silently dropped.**

### From a voice back to its episode

- Ledger: `GET /api/voice/messages/<id>` → `episode_binding.episode` →
  `/chronicle/<episode>`.
- Folder audio: the path is the address. `/chronicle/<ep>/audio/<file>` already
  names its episode in its own URL.

The `/voice/<id>` room and the `/voice` card render an episode chip when
`episode_binding` is present, linking to `/chronicle/<episode>`. When it is
absent the chip **is not rendered at all** — not rendered-and-disabled. This is
ep302's ruling on the return address applied unchanged: *"Absence is the honest
affordance."*

### The nested-path amendment

The audio route's root-confinement is correct and stays. Its *bare filename*
constraint is what strands 92 files, and it is separable from the security
property.

- Accept a **relative path within the episode folder**, still resolved and
  re-checked to be inside the chronicle root, still rejecting `..` and absolute
  segments, still refusing non-audio extensions.
- Extend the served set to `.m4a` (20 tracked files) alongside `.mp3` and `.ogg`.
- Keep Range support unchanged.

**No file is renamed and no file is moved.** The 202 files stay exactly where
they are; the route learns to reach them.

`observeEpisodeSegments()` keys segments by basename and states its own limit:
*"A segment grammar is a flat, single-directory grammar."* That limit is correct
for segment identity and wrong for reachability. The manifest therefore records
the **relative path** for playback and the **basename-derived stem** for segment
identity, and the two are allowed to differ.

---

## § Discovery resolution order

The question an agent asks before it speaks: *which episode am I inside?*

Resolvers are consulted in order. The **first that yields exactly one candidate
wins**; every candidate any later resolver would have produced is returned in
`alternatives`. The answer always carries `reason`, and `null` is a valid answer.

| # | `method` | Evidence | Confidence |
|---|---|---|---|
| 1 | `explicit-ref` | The caller named an episode — folder name, or `ep<NNN>[.<II>][/<segment>]` resolved by [see episode-addressing spec] | certain |
| 2 | `voice-record-binding` | This voice continues or replies to a message that already carries `episode_binding` — the binding is inherited | certain |
| 3 | `session-origin` | `origin.cwd` — the publisher's **declared, sanitized** working directory — is inside an episode folder | high |
| 4 | `cwd` | `project_path`, then `pwd`, then process cwd is inside an episode folder | high, self-declared |
| 5 | `wheel-search` | Title/slug/goal match against `chronicle:*` nodes | **suggestion only** |
| — | `unresolved` | Nothing matched | — |

**A path resolves to an episode only when a path component's basename matches
`^\d{4}-\d{2}-\d{2}-episode-\d+-.+$`** — the pattern `mkepisode` writes and
`inquiry-weave` enforces. The deepest matching component wins, so a lane running
in `…/episode-250-…/2026-07-19-episode-142-…/` resolves to 142, not 250. Three
such nested episode folders exist in the live corpus.

**`wheel-search` never auto-binds.** It populates `alternatives` and nothing
else. A title similarity is a hint offered to an agent, not evidence of where
that agent is sitting.

**Ambiguity surfaces; it never resolves itself.** Five episode numbers collide in
the live corpus (011, 016, 120, 250, 294) and `resolveEpisode(root, "11")` throws
`AmbiguousEpisodeError`. A ref that matches more than one episode returns every
match in `alternatives` and `episode: null`. The caller chooses. The resolution
of an ambiguous *number* is [see episode-addressing spec]'s ruling; this spec only
declines to pick.

### What is deliberately absent

**"Most recent episode" is not a resolver.** It is the single most tempting rule
and it is refused, because recency is a temporal coincidence and not evidence of
belonging. ep302 settled this shape already, about `pwd`-to-pane matching:

> *"A guess that is right most of the time is precisely the failure the governing
> constraint exists to prevent."*

An episode created an hour ago by a different lane on a different subject is the
most recent episode. Binding a voice to it would be a fabrication that looks like
a feature, and it would be indistinguishable — in the record, forever — from a
binding the agent actually meant.

Also absent: inferring an episode from the free-text `source` field, including
the `episode:<folder>` convention three live records already use. That convention
is read as **the evidence this field was needed**; a resolver that consumed it
would bless a workaround into a contract.

---

## § Enforcement decision table

William's position: *"I dont even know if the enforcement of creating a
voice-audio with an episode is actually implemented which I think it should."*
It is not implemented. It should be, and enforcement means **resolve, or refuse —
never invent**.

Mode is one setting, `MIADI_VOICE_REQUIRE_EPISODE ∈ {off, warn, require}`,
defaulting to `warn`. The ladder mirrors ep302's `ASSEMBLY_VOICE_REQUIRE_ORIGIN`
migration exactly, for the same reason: the dominant caller is not code, it is
documentation, and flipping the flag before the docs are rewritten breaks every
agent that reads them.

| # | Caller named an episode | Resolver found | Mode | Outcome |
|---|---|---|---|---|
| 1 | yes, resolves | — | any | **Bind.** `method: explicit-ref`, `attested: declared`. |
| 2 | yes, does not resolve | — | any | **Refuse — 404.** Body names the ref and lists near matches. An unresolvable ref is a typo, never a request to create. |
| 3 | yes, resolves to several | — | any | **Refuse — 409.** Every match returned in `alternatives`. The caller picks; the server never does. |
| 4 | no | exactly one | any | **Bind.** `method` as found, `attested: resolved`, `reason` names the evidence (the matched path, the inherited record). |
| 5 | no | several | `off`, `warn` | **Publish unbound.** `episode_binding: null`, `alternatives` returned so the agent can bind deliberately. |
| 6 | no | several | `require` | **Refuse — 409.** `alternatives` returned. Never pick for the caller. |
| 7 | no | none | `off` | **Publish unbound.** `episode_binding: null` written explicitly. Today's behaviour, preserved. |
| 8 | no | none | `warn` | **Publish unbound**, response carries a `warning` naming the resolvers tried. The migration default. |
| 9 | no | none | `require` | **Refuse — 428 Precondition Required.** Body names the resolution order tried and the two remedies: name an episode, or ask for one to be created. |
| 10 | no, and `create_episode` declared with `{number, title, goal, references}` | none | any | **Mint, then bind.** `attested: created`. Returns all five closing stages, with `committed` and `pushed` as `owed`. |
| 11 | no, and `create_episode` declared | one or more | any | **Refuse — 409.** Creating a vessel beside an episode the agent is already inside is the duplicate-number failure the corpus already carries five times. Return the matches. |

The answer to *"does it create an episode, resolve to the current one, or
refuse?"*: **it resolves; it refuses when it cannot; it creates only when creation
was explicitly asked for.** Row 10 is never reached implicitly. An episode is a
vessel a human commits, pushes and registers — five stages, of which a tool can
prove two. Minting one as a side effect of speaking would put unclosed vessels
into the Chronicle at the rate voices are produced.

### Where enforcement lives

At the **producer**, not only at the route. `produce()` in
`packages/voice/src/producer.ts` is the single point every path reaches —
`/api/voice/publish`, `/api/voice/review`, and the MCP surface alike. A check
placed only in a route leaves the other doors open, which is exactly how
`/api/voice/publish` came to be structurally unable to carry an `origin` while
`/api/voice/review` could.

### The migration ladder

1. **Accept and store.** `episode_binding` lands in the type, the schema file,
   and the publish path. Mode `off`. Nothing refuses.
2. **Ship the helper.** Extend `scripts/voice-speak.sh` to compute the episode
   from its own working directory the way it already computes the tmux origin —
   measured in the same invocation that sends it, never copied from another
   message.
3. **Rewrite the documents.** Every place that tells an agent to `curl`
   `/api/voice/publish` learns the helper. *This is the step that makes step 4
   possible.*
4. **Default to `warn`.**
5. **Flip to `require`** only when a measured check shows every record in the
   preceding 48 hours carries a binding or an explicit null.

---

## § The two-corpus resolution

Neither corpus is retired, merged, or migrated. **They are different kinds of
thing and the spec's job is to say which.**

### A · the spoken corpus — `/srv/miadi/voice-audio`

**What it is for:** the live conversational voice of agents at work. A message is
produced, heard, answered, and its usefulness is mostly spent within the day. It
is keyed by message id because **the filename is the ledger key** — that is a
correct design, not an accident.

**Being outside git is correct.** 40 M of renders of a conversation does not
belong in a repository whose only remote is a phone.

**What it owes:** its text, committed. When a voice is bound to an episode, the
record — id, persona, lang, timestamp, and the full spoken text — is written into
that episode's `voices.spoken`. That is the durable half, it is small, and it is
what makes the mp3 re-renderable. Unbound voices owe nothing and may be pruned;
bound ones may be pruned too, because their text is already safe.

### B · the composed corpus — audio inside episode folders

**What it is for:** authored, scripted, reviewed, kept work. These files have a
`narration.txt` beside them, a script that preceded them, revision notes, and
often a transcript. They are segmented — 50 of them carry `chapter`/`part`/
`interlude` in the name — because someone composed them in parts.

**Being in git is correct.** These are the artifacts, not renders of a chat.

**What it owes:** a declared manifest, so the structure stops living only in the
filename. `observeEpisodeSegments()` supplies it from names already on disk;
existing sidecars override where they know more; **no file is renamed.**

### Where they meet

They meet **only** in the playback projection — one `PlayableVoice[]` per
episode, each entry saying which corpus it came from. Nothing is copied at read
time and nothing moves.

One movement exists, and it is deliberate, explicit, and one-directional:
**promotion**. A spoken voice that turns out to be keepable — a narration an
agent produced live that becomes the episode's actual narration — is promoted:
its bytes are copied into the episode folder under a composed name, a
`narration.txt` is written beside it from the record's own `text`, and the
`spoken` entry is marked `kept: true` with a pointer to its composed twin. **A
promotion is a commit, made by a human.** Nothing is ever promoted automatically,
and a promoted voice keeps its ledger record — the record is never deleted to
"avoid duplication", because the two entries mean different things: one is what
was said, the other is what was kept.

---

## Creative Advancement Scenarios

**Creative Advancement Scenario**: William plays an episode

**Desired Outcome**: hear everything episode 300 holds, on a phone, without
knowing a filename.
**Current Reality**: episode 300's delivered narration returns 404 because it
lives in `delivery/`; its two spoken voices are in a flat global feed with no
episode dimension; nothing connects them.
**Natural Progression**: the audio route learns relative paths, so
`delivery/ep300-portal-of-knowing.mp3` becomes reachable; the two ledger records
whose `pwd` was episode 300's folder are *not* backfilled, but any voice
published there from now on carries `episode_binding`; `voice_play_episode` reads
both corpora into one ordered list.
**Achieved Outcome**: `/chronicle/2026-07-27-episode-300-from-shadow-to-song`
plays the composed narration, the film music, and every voice spoken into the
episode, in order, each labelled with where it came from.

**Creative Advancement Scenario**: an agent speaks from inside an episode

**Desired Outcome**: the voice belongs to the episode without the agent thinking
about it.
**Current Reality**: an agent in episode 308's lane wrote
`source: "episode:2026-08-03-episode-308-…"` by hand, three times, because no
field existed — and episode 308 still holds no audio.
**Natural Progression**: `produce()` consults the resolution order; the lane's
`origin.cwd` is inside the folder; the binding is stamped with
`method: session-origin` and a `reason` naming the matched path; the record's
text is written into `episode.yaml`'s `voices.spoken` on the next commit.
**Achieved Outcome**: the episode holds its three voices as data, the free-text
convention is unnecessary, and a fresh clone of the Chronicle can still read what
was said.

**Creative Advancement Scenario**: an agent speaks from nowhere in particular

**Desired Outcome**: an honest refusal rather than a plausible wrong answer.
**Current Reality**: the voice publishes into the global feed and is unfindable
an hour later.
**Natural Progression**: no ref, no path match, no inherited binding; mode is
`require`; the server returns 428 naming every resolver it tried.
**Achieved Outcome**: the agent names an episode or asks for one — and the
Chronicle never acquires a voice bound to the most recent episode merely because
it was the most recent.

---

## Black-Box Test

Another LLM can implement this from the spec alone: it knows the binding record's
exact shape and which of its fields the server stamps; where the durable copy
lives and why `text` is mandatory in it; the two playback URLs and the
relative-path amendment that reaches the 92 stranded files; the six-member
resolution order, what each resolver matches, and the two rules that are
deliberately *not* resolvers; all eleven enforcement rows with their status
codes; the three-value enforcement mode and the five-step ladder for flipping it;
and what each corpus is for, what each owes, and the single explicit human-made
movement between them.

---

## Related

- `SPEC.md` — domain master, the one-line answer, the scope boundary
- `voice-episode-binding.kin.md` — the relational why
- `STATUS.md` — what is built today
- [see episode-addressing spec] — `../episode-addressing/`. Episode identity,
  the `ep<NNN>[.<II>][/<segment>]` grammar, iteration, number allocation. This
  spec **consumes** those addresses and does not redefine them.
- `../voice-mcp/` — the six-tool MCP surface. It cites four sections of this
  document by name: `§ Playback path`, `§ Discovery resolution order`,
  `§ Enforcement decision table`, `§ The two-corpus resolution`.
- `../episode-141-telegram-mp3-delivery/00-telegram-mp3-delivery.rispec.md` —
  delivery format. A promoted `.ogg` gets an MP3 derivative before Telegram.
- `../plan-to-episode-pipeline/plan-to-episode-pipeline.spec.md` — Stage 5
  Publication, the pipeline this binding sits inside.
- `../wampum-narrative-engine/two-eyed-perspective-engine.spec.md` — the consent
  gate on register. Binding a voice to an episode never widens what a persona may
  speak.
- ep302 voice specs (`/srv/miadi/episodes/miadi-chronicle/2026-07-29-episode-302-the-folder-name-was-the-schema/`)
  — `voice-origin-schema-spec.md`, `voice-steer-trust-model-spec.md`. The `origin`
  block's shape, the no-backfill law, and the absence-renders-as-absence rule are
  inherited from these unchanged.

🌸: For two months the voices and the episodes have been in the same house
without a hallway between them — and the strangest, kindest part is that the
people kept writing the hallway into the filenames anyway, patiently, one
`part-2a` at a time, waiting for the walls to catch up.
