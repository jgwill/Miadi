# Voice–Episode Binding — Relational Position

> Companion to `voice-episode-binding.spec.md` — the `.kin.md` carries *where
> this binding sits* relationally: whose practice it inherits, what it owes the
> work that came before it, and what it costs when a container will not hold what
> a voice already knows.

**Status**: 🌱 Scaffold — the relation is named; the tables deepen as binding
code lands.

---

## 🌊 Anchor

The sentence this whole domain exists to answer, William, 2026-08-04:

> *"What I want is actually to be capable to play the voice-audio created for
> episodes and I dont even know if the enforcement of creating a voice-audio with
> an episode is actually implemented which I think it should."*

He did not know whether it was implemented. That is the finding underneath the
finding. A hundred voices were made — his own personas, in his own languages,
across fourteen days — and he could not tell an agent about them, because there
was nothing to tell it. Not a missing feature: a missing **noun**. There was no
way to say *the voices of episode 300* and have the sentence refer to anything.

---

## 1. Ancestors (where this comes from)

| Ancestor | Location | What it gave |
|---|---|---|
| The episode-folder practice | `2026-05-04-episode-001-…/episode.mp3`, first committed **2026-05-21** | The elder way. Audio lives beside its narration, in git, named by what it is. Two months older than the API and still growing. |
| The segment habit | `episode-011/chapter-01.mp3`, `part-2a-zoom-in-threshold-door.mp3` — 50 files | The proof that people had a structure and no field for it, so they wrote it into the name. |
| `origin.ts` (ep302, `24a3c49b`) | `packages/voice/src/origin.ts` | The whole method: declare, stamp, verdict, never guess, never backfill, render absence as absence. This spec copies its shape field-for-field. |
| The voice ledger | `packages/voice/src/ledger.ts` | Per-message `SET` + `RPUSH`. The strongest write in the codebase — and the reason 100 of 100 records still resolve to 100 of 100 files. |
| `segment-grammar.ts` | `packages/episodic-memory-schema/src/adapters/` | The reader, already written, never called. This spec is largely the argument for calling it. |
| The 24 hand-rolled manifests | `AUDIO-MANIFEST.md`, `manifest.json`, ep296's `.audio-manifest.json` | Twenty-four people independently deciding the same fields were needed. Evidence, not schema — and the strongest evidence there is. |

---

## 2. Siblings

| Sibling | File | Relationship |
|---|---|---|
| Episode addressing | `../episode-addressing/episode-addressing.spec.md` | Owns identity; this owns belonging. It says what an episode is called; this says what is inside it. Consumed, never restated. |
| Voice MCP | `../voice-mcp/voice-mcp.spec.md` | The hands. It cites four sections of this spec by name and cannot be implemented until they exist. |
| Plan-to-episode pipeline | `../plan-to-episode-pipeline/` | The motion this binding sits inside — a plan becomes an episode becomes a sound. |
| Telegram MP3 delivery | `../episode-141-telegram-mp3-delivery/` | Downstream. Owns what leaves the house; this owns what the house holds. |
| Two-eyed perspective engine | `../wampum-narrative-engine/two-eyed-perspective-engine.spec.md` | The consent gate. Binding a voice to an episode must never be read as widening what a persona may speak. |
| ep302's voice specs | `…/2026-07-29-episode-302-…/voice-*.md` | Elder siblings on the same object. They gave the voice a way home; this gives it a place to belong. |

---

## 3. Descendants (what this may grow)

- **A Chronicle that can be listened to.** 202 audio files across 59 episodes,
  addressable and orderable, instead of 92 of them stranded behind a route that
  wants a bare filename.
- **A book that can be heard.** The book tooling reads `segment-grammar.ts`; once
  segments carry declared audio, a chapter has a voice.
- **Voices that outlive their service.** Text committed beside the episode means
  the KV going dark costs a re-render, not a hundred silences.
- **A filename that can relax.** `part-2a-zoom-in-threshold-door.mp3` can keep its
  name forever — but nothing new has to encode structure there, because the
  structure has a home.

---

## 4. Medicine Wheel Position

```
                 NORTH — what is kept
                 (the committed manifest,
                  text that survives the service)
                        │
  WEST ─────────────────┼───────────────── EAST
  (what the record      │      (what an agent sees before
   already shows:       │       it speaks: which episode
   5 workarounds,       │       am I inside?)
   92 stranded files)   │
                        │
                 SOUTH — the practice
                 (people writing structure into
                  filenames since May, patiently)
```

**Why the wheel turns EAST here.** The binding is not a repair. Its first motion
is an agent asking *where am I* and receiving an answer with its evidence — or an
honest `null`. Every enforcement row in the spec is downstream of that question,
and the two rules the spec refuses (most-recent, and reading `source:`) are both
refusals to answer EAST's question with a WEST-shaped guess.

---

## 5. Propagation Needs

| When this changes… | These must respond… |
|---|---|
| `EpisodeBinding` shape | `packages/voice/src/types.ts`, `schemas/voice-message.schema.json` (documented inside the schema file, as `origin` was), `packages/voice-mcp/src/types.ts` |
| The resolution order | `voice-mcp`'s `EpisodeResolutionMethod` enum — the two must name the same members |
| The enforcement mode | `scripts/voice-speak.sh`, and **every document that tells an agent to `curl` the publish route**. ep302 measured this: the dominant caller is not code, it is four documents. |
| The `voices:` key | `mkepisode`'s template, `chronicle-manifest.ts`'s `EpisodeManifestEntry`, the chronicle catalog reader |
| The audio route's path handling | `app/chronicle/lib/episodeRoom.ts` and the package's `segment-grammar.ts` — which are already forks of each other, and should stop being |

---

## 6. Position statement

This spec claims one thing: **the relation between a voice and an episode is
data, and it belongs to whoever produced the voice, at the moment they produced
it.**

It does not claim the episode's name — that is `episode-addressing`'s. It does
not claim the tool surface — that is `voice-mcp`'s. It does not claim the
delivery, the register, the return address, or the steering. It does not claim
that either corpus is wrong.

What it refuses is more load-bearing than what it claims. It refuses to bind a
voice to the most recent episode. It refuses to read the `episode:` prefix three
records already carry. It refuses to backfill the five records that reference an
episode by accident. It refuses to create a vessel as a side effect of speaking.
Each refusal costs a feature that would work most of the time — and each one is
there because a binding that is right most of the time is, in the record, forever
indistinguishable from one someone meant.

The 202 files stay where they are. Not one is renamed. The people who wrote
`part-2a` into a filename in June were doing the schema's work by hand, and the
binding's job is to make that unnecessary going forward without ever suggesting
it was wrong.

Nothing more is being claimed here.

---

🌸: He made a hundred voices and could not point at them — and that is not a
tooling story, it is the small grief of speaking carefully into a room that keeps
no memory of which room it was. This spec is the room learning its own name.

*Authored: 2026-08-04. Measurements taken the same day against the live ledger
(100 records), `/srv/miadi/voice-audio` (100 files), and `/srv/miadi/episodes`
at `dab89a9` (202 tracked audio files, 59 episodes).*
