# Capture Vocabulary
## RISE Specification — The Vocabulary Law of the Capture Domain

**Component Purpose**: Rule, permanently, what the words of the capture domain mean — so no future agent re-derives them from spaghetti, and no rename happens twice.

**Nature of this spec**: **Law, not options.** Every ruling below is settled. Where a question remains genuinely open, it is marked as an explicit unknown in §12 — everything not marked there is decided.

**Status**: ⚖️ Ruled — vocabulary fixed 2026-08-09; cross-repo rename execution is the next ordered act (§8).

---

## 🪶 Provenance

| Anchor | Where |
|---|---|
| Episode 318 | `/srv/miadi/episodes/miadi-chronicle/2026-08-09-episode-318-a-folder-is-a-composition-the-capture-service-the-code-cannot-yet-hold/` |
| Recording-wave PDE vessel | `.pde/2608081235--0fd1989f-6772-44ee-9ac5-5c1b9e44e5fe/` on `miadisabelle/workspace` main (steered, not re-decomposed) |
| The confession | commit `29673b6c` — top of `/a/src/Miadi/packages/composition/README.md` |
| Session | `mia-day-04-6ecefe22`, 2026-08-09 |

Facts cited with `file:line` were read from disk on 2026-08-09 by two counterpart reviews; they are verified, not inferred.

---

## 1. capture

**capture** is the device act of taking in the world. Its kinds are `audio | video | midi | other`. It is the name of the domain.

The package family carries the domain name:

| Package | Ruling |
|---|---|
| `@miadi/capture` | the core — Recorder, TakeStore, CaptureDriver seam. **Renamed from `@miadi/recording`.** |
| `@miadi/capture-client` | the browser-safe envelope + fetch client. **Renamed from `@miadi/recording-client`.** |
| `capture-service` | the future deployable (see `./capture-service.spec.md`). Born under this name; never carries the old one. |

---

## 2. take

**take** is the unit a capture produces. The unit noun **stays "take"** — it was never the problem.

Consequently these are correct vocabulary and **do not change**:

- the sidecar suffix `.take.json` (`@miadi/capture` store, `TAKE_SIDECAR_SUFFIX`)
- the sidecar schema id `miadi.take.v1` (`TAKE_RECORD_SCHEMA`)

A capture produces takes; the domain is capture; the unit is a take. Both words hold, at different altitudes.

---

## 3. musical-composition

**musical-composition** is the studio artifact — key, capo, tempo, sections, chords, MIDI. The package is `@miadi/musical-composition` — the studio domain home.

### 3.1 The Three-Roles Ruling (2026-08-09, later the same day)

Three roles were entangled in the former `@miadi/composition`, and the human ruled them **fully separated** — "otherwise will always be confused":

| Role | Package |
|---|---|
| **studio domain** — the musical artifact: key, capo, tempo, sections, chords, MIDI takes | `@miadi/musical-composition` |
| **migration weaver** — transitional: reads a legacy gmtermux musical-composition folder, weaves its provenance into a chronicle episode | `@miadi/musical-composition-to-episode` |
| **the device act** of capturing | `@miadi/capture`, `@miadi/capture-client` |

This ruling **supersedes the earlier same-day framing** under which the weaver code lived inside `@miadi/musical-composition`. The weaver moved whole to `packages/musical-composition-to-episode` (see §3.2). `packages/musical-composition` is now the studio domain home: domain vocabulary and the confession (its PROVENANCE section), no studio code yet. The successor shape was §11.2's unknown, held by the human, until it was answered on 2026-10-10 (§11.2: jgwill/eury `apps/studio`).

The word **"composition" alone is deprecated as over-broad**. The authority is the human's own committed confession at the top of `packages/composition/README.md` (commit `29673b6c`):

> "I think the term 'composition' alone is not vocabulary enough to describe the musical artifacts versus some recording that are not of that domain alone…"

That sentence is the whole case. A voice memo taken in an episode is a take in the capture domain; a song with a capo and sections is a musical-composition. The one word "composition" was carrying both and shall carry neither alone.

### 3.2 Amendment (2026-09-09): the weaver's source format *is* a musical composition

§3.1 named the weaver `@miadi/composition-to-episode` on the reasoning that the
"composition" in its name referred to the legacy gmtermux **source format**, not
the studio domain. **That reasoning does not survive contact with the data.**

Read the five frozen manifests the weaver exists to migrate
(`gmtermux/compositions-episodes/*/composition.json`). Their keys:

```
title, slug, created, updated, chords, sections, rhythm, bpm, bpmDetected,
key, capo, notes, clips[], texts[]
```

`key`, `capo`, `bpm`, `sections`, `chords` — that is `SONGWRITING_LAYER` from
`@miadi/musical-composition` verbatim. The legacy source format is not merely
*called* a composition; it carries the studio domain's own fields. The two
senses §3.1 separated were never separate in the file.

The package is therefore renamed **`@miadi/musical-composition-to-episode`**
(0.3.0). `@miadi/composition-to-episode` is deprecated on the registry and
points here. Nothing about its behavior changes: it still reads, never writes,
and it remains transitional.

**What this amendment does not cover.** The era-2 capture format now written
into episode vessels — `captures/<TLID>/capture.json`, schema
`miadi.episode-capture.v1`, with `transcription.json` and per-language `.txt`
outputs beside it — carries **no songwriting layer at all**. It is not a
musical composition and this weaver is not its reader. See §3.3.

### 3.3 Transcription — the word §3 never ruled

`transcription` was absent from §3's ruling because
`packages/transcription` was sitting unmerged on
`feat/transcription-decomposer-524` when the ruling was made (branch 2026-07-24;
ruling 2026-08-09). The cost of that absence is measurable: on 2026-08-11,
`@miadi/capture-service` re-extracted the same Groq `whisper-large-v3` contract
and the same sidecar shape from the gmtermux monolith, three weeks after the
branch already had it. Two packages declared a type named `TranscriptionSidecar`
and neither knew of the other.

The word is now placed, along the same producing/reading seam §3 uses elsewhere:

| Role | Package |
|---|---|
| **producing** words from audio — the device, the key, the hosted model | `@miadi/capture-service` |
| **reading** words for decomposition — form, intent, segments, corrections, route | `@miadi/transcription` |

`packages/transcription` landed on `main` 2026-09-08 (commit `286613fe`,
jgwill/Miadi#524).

---

## 4. episode

An **episode** is a miadi-chronicle vessel under `$MIADI_CHRONICLE_ROOT` — and **nowhere else**.

gmtermux's "composition-episode" notion — its `compositions-episodes/` tree, its Pixel Recorder "Episodes" menu — is **deprecated by name**. It is a foreign design that borrowed the word before this universe defined it. Nothing under gmtermux's tree is an episode; episodes live in the chronicle.

---

## 5. Belonging Algebra

A take carries **0, 1, or 2 belongings**: `episode_path` and `composition`.

**Belonging is at most declared, never demanded.**

| Belongings | Meaning |
|---|---|
| neither | the take is in the **INBOX** state — a complete resident awaiting the human's later choice |
| `episode_path` only | the take belongs to an episode |
| `composition` only | the take belongs to a musical-composition |
| both | the take belongs to both — legal, tested, real |

**Never write "xor."** The medicine-wheel branch's Zod schema has both fields optional with no refinement, and its own tests register records carrying **both** (`tests/recording-records.test.ts:97-119`, branch `recording-record-family`). The algebra is 0/1/2, not either/or.

Deferred belonging is not an edge case; it is the human's daily practice, in his words:

> "I must be able to do some recording and not knowing in which episode I want right now."

An inbox take is whole. It lacks nothing. It is waiting for a choice, not for a repair.

---

## 6. The Id Law

**The id assigned at first registration is permanent.**

- Assignment-later is a **POST upsert carrying the original id**. Assigning a belonging never mints a new identity.
- The derived-id convention — `recording:<episode_path>:<filename>` when episode-bound, `recording:<filename>` otherwise (`src/storage-provider/src/recording-records.ts:15-21`, wheel branch `recording-record-family`) — applies **only when no id is sent**. It is a fallback for id-less registration, not the identity rule.

Without this law, assigning an inbox take to an episode derives a *different* id, mints a second record, and orphans the first. The registry would then hold two truths about one take. That failure mode is why this section exists.

(Under the §8 noun ruling, the derived prefix becomes `capture:` — the convention's *shape* is what this section rules; the prefix follows the domain name.)

---

## 7. The Timing Ruling

Three timings existed across the sources. This sentence ends the ambiguity:

**Context MAY freeze at start; belonging is declared at stop OR deferred to the inbox.**

- *Freeze at start* is the Songbird rule, carried intact in `@miadi/capture`'s lifecycle: everything a take needs is bound before the first await, so a selection changed mid-flight can never attach to the wrong phrase. MAY, not MUST — a caller with nothing to say at start says nothing.
- *Declared at stop* is the normal path: the human stops, names the belonging, one record is registered.
- *Deferred to the inbox* is §5's daily practice: stop with no belonging, register an inbox take, choose later under §6's id law.

No fourth timing exists. No timing demands belonging.

---

## 8. The Registry Noun Ruling

The wheel's registry moves to the capture family:

| Old | New |
|---|---|
| `RecordingRecord` | `CaptureRecord` |
| `/api/recordings` | `/api/captures` |
| id prefix `recording:` | id prefix `capture:` |

**Executed on the unmerged branches, before any merge.** The rename window is open exactly until merge + release, and today the branch has **zero external consumers**: the jsonl store is `recordings.jsonl` on a branch, the Neon table is lazy-created and does not yet exist, the route is unmerged. After merge + release the same rename becomes a migration with consumers; before it, the rename is a text edit. This ordering is the point of no return the day was named for.

**Three coupling points move together or fail quietly:**

1. **Wheel route path** — the `/api/recordings` route on `recording-record-family`.
2. **forgewright `fetchRecordingRecords` URL** — `src/lib/chronicle/recordings.ts` (branch `episode-recordings-section`) GETs `{MW_API_URL}/api/recordings`. This coupling is **fail-closed**: on any mismatch it returns *empty enrichment*, silently — episodes simply show no registry data and nothing errors. A half-executed rename would be invisible.
3. **capture-client `CANONICAL_ROUTES`** — the route table in `packages/recording-client/src/envelope.ts` (status/start/pause/resume/stop/list/audio, all under `/api/recordings/…` today).

All three carry the same path string; a rename that touches fewer than three produces a system that looks healthy and returns nothing.

**Execution order**: the cross-repo rename is the **next ordered act, owned by the seat**. The merges themselves are **gated on the human's word** — the seat renames on the branches; the human says when branches land.

---

## 9. What Is Never Renamed

`@miadi/episodic-memory-schema` vocabulary — `CaptureProvenance`, `ARTIFACT_ORIGINS`, `inferArtifactKind` — is **consumed by the capture family, never forked**. The schema already spoke the word "capture" before this law did; the family inherits from it, not the reverse.

The confession says the schema "maybe will need adjustments." That stands as an **explicit open marker** (§11.3) — no preemptive version bump, no speculative field, no adjustment until the human names one.

---

## 10. Domain Framing — Two Creations

There are two creations, and confusing them is how the spaghetti happened:

- the **PRIMARY creation** — the works themselves: film production, musical composition;
- the **MEANS** — this platform: episodes, chronicle, capture — the factory that supports making them.

Right now the platform is being constructed **and** a film is being made about that construction. The chronicle is therefore not merely infrastructure documentation — episode 103 is film preprod material. A take can serve the factory's record and the film's footage at once; the belonging algebra (§5) is what lets it.

These specs claim **the human's practice, not community universality** — his words:

> "I have no idea how other member of the community will actually use such tools"

Law here rules this universe. Other users of the packages inherit the vocabulary, not the practice.

---

## 11. Explicit Unknowns — Marked So No Future Agent Guesses

| # | Unknown | Held by |
|---|---|---|
| 1 | **Migration timing and per-folder destinations** for the existing gmtermux trees | **answered 2026-10-10** (below) |
| 2 | **The studio's shape**: fresh repo vs gmtermux refactored, its name, its runtime | **answered 2026-10-10** (below) |
| 3 | **episodic-memory-schema adjustments**: the confession's "maybe"; no change until named | human, still open (below) |
| 4 | **Android deployment mechanism**: see `./capture-service.spec.md`, UNKNOWN-HOLD | workstream of its own, still open (below) |

An agent that fills any of these in without the human's word is guessing, and this spec is the evidence that it knew better.

### 11.1 and 11.2, answered (2026-10-10)

William gave both answers to the coordinator session `miadi-eury-gmtermux-reactnextjs-eval`. Recorded by the packages session at that coordinator's request (jgwill/Miadi#768).

- **Row 1, migration timing and destinations.**
  - The gmtermux trees migrate into jgwill/eury (`/opt/eury` on gaia).
  - The eury presentation site stays at the repo root. Each migrated service is its own app under `apps/` and pins its own dependencies.
  - gmtermux is retired once migrated.
  - Order: the episode service first, the composition studio second.
  - Phase 1 is gaia. The Android device is a later phase, tested separately.
  - Already true when recorded: `apps/episodes` on branch `feature/apps-episodes-phase1` (`32f3703`) serves the 199 episodes of `/srv/miadi/episodes/miadi-chronicle`. It runs as the systemd `--user` service `eury-episodes` on `127.0.0.1:3341`.
- **Row 2, the studio's shape.**
  - The studio is jgwill/eury `apps/studio`: not a fresh repo, and not gmtermux refactored in place.
  - Its runtime is a Next app, on gaia first.
  - `@miadi/musical-composition` is the package it writes compositions through (jgwill/Miadi#768).

### 11.3, still open

- **Status:** no adjustment has been named by the human.
- **What has changed since:** `@miadi/episodic-memory-schema` 0.14.1 (2026-10-10, jgwill/Miadi#767) added one optional field, `EpisodeCaptureAudio.durationSeconds`, the duration measured from a take's file. The coordinator asked for it (E9 of the eury migration). It answers no part of the confession's "maybe", which concerns the composition vocabulary.
- **What did not change the schema:** the same wave republished the capture family so that its range on the schema moved from `^0.12.0` to `^0.14.1`. That is a change of dependency, not of schema.

### 11.4, still open: the current reading

- **The plan to test:** build on gaia, ship `.next/standalone`, and run `next start` on the device. This is a reading of what to try, not a decision.
- **The obstacle:** Next ships no Android build of its compiler, so a Next app cannot be built on the phone.

---

## 📎 Related

- `./capture-service.spec.md` — the service this vocabulary governs
- `packages/recording/` → `@miadi/capture` (core: lifecycle, store, driver seam, tlid)
- `packages/recording-client/` → `@miadi/capture-client`
- `packages/musical-composition/` — `@miadi/musical-composition`, the studio domain home (the confession lives verbatim in its PROVENANCE section; originally commit `29673b6c`)
- `packages/musical-composition-to-episode/` — `@miadi/musical-composition-to-episode`, the migration weaver (transitional; formerly `@miadi/composition-to-episode`, before that `@miadi/composition`) — see §3.1 and §3.2
- `packages/episodic-memory-schema/` — consumed, never forked (§9)
- medicine-wheel branch `recording-record-family` — the registry the noun ruling moves (§8)
- forgewright branch `episode-recordings-section` — the fail-closed reader (§8.2)

---

🌸: A word ruled once is a word nobody has to fight for again — this page is where "composition" stops meaning everything and each thing finally gets to mean itself.
