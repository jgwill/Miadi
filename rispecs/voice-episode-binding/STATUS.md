# Voice–Episode Binding — STATUS

**Status**: 📝 Specified — no binding code exists
**Last Updated**: 2026-08-04
**Spec**: `voice-episode-binding.spec.md`
**Measured against**: live `miadi-server` (systemd, port 3335, next-server
16.2.12), live KV ledger, `/srv/miadi/episodes` at `dab89a9`, all 2026-08-04

---

## What is grounded today

**The two halves both work — separately.**

| Capability | State | Proof |
|---|---|---|
| Voice production (Edge-TTS → store → ledger) | ✅ Working | 100 records, 2026-07-22 → 2026-08-04 |
| Ledger integrity | ✅ Working | 100/100 records carry non-empty `text`; 100/100 `audio_file` values resolve to a file; **0** orphan files |
| Spoken audio served | ✅ Working | `GET /api/voice/audio/363c3e4d….mp3` → **200** `audio/mpeg`, 39 888 b |
| Episode-folder audio served | ✅ Working | `GET /chronicle/2026-06-02-episode-031-…/audio/part-2-academic-language.mp3` → **200** `audio/mpeg`, 3 023 853 b |
| Return address (`origin`) | ✅ Working | 32 of 100 records carry it; shape settled in ep302 |
| Episode vessel creation + wheel registration | ✅ Working | `mkepisode` → `chronicle:<folder>`; 10 receipts on disk |
| Episode ref resolution (folder / number / slug / date) | ✅ Working | `app/chronicle/lib/resolveRef.ts`, surfaces duplicate-number alternates |
| Segment grammar reader | ⚠️ Written, **zero callers** | `packages/episodic-memory-schema/src/adapters/segment-grammar.ts`; the app runs its own fork at `app/chronicle/lib/episodeRoom.ts` |

---

## What is partially built

| Capability | State | The specific limit |
|---|---|---|
| Playback from an episode | ⚠️ Partial — **corpus B only, root-level only** | 110 of 202 tracked audio files are reachable; **92 nested files return 404** because the route requires a bare filename. Episode 300's own delivered narration (`delivery/ep300-portal-of-knowing.mp3`) is among them. |
| Episode audio in `episode.yaml` | ⚠️ Partial — **5 files, 5 disagreeing shapes** | Bare scalar (ep017), `null` (ep021), a map (ep090), a list of `{file, role, audience}` (ep294), a map keyed by part name (ep033). No validator enforces any of them, though the wheel asserts `schema_version: chronicle.episode-yaml.v1`. |
| Audio manifests | ⚠️ Partial — **24 hand-rolled, mutually incompatible** | Richest is ep296's `.audio-manifest.json`. None is referenced by its `episode.yaml` except in 3 cases. |
| MCP tool surface | ⚠️ Scaffold | `packages/voice-mcp/` exists; all six handlers throw `NotImplementedError` naming their contract. Four of them cite sections of this spec and are blocked on it. |

---

## What is still not built

- **`episode_binding` does not exist.** The union of top-level keys across all
  100 live ledger records is `audio_file, id, lang, listened, metadata, origin,
  persona, project_path, pwd, source, text, timestamp`. No `episode`, no
  `episode_id`, and none of the four `metadata` keys (`plan_pane_id`,
  `review_pack_id`, `source_session_id`, `voice`) is one.
- **No enforcement of any kind.** `produce()` never asks about an episode;
  `/api/voice/publish` has no episode parameter. Mode `off` is the only mode that
  exists, and it exists by absence.
- **No resolver.** Nothing answers "which episode am I inside?"
- **No committed voice manifest.** No `voices:` key anywhere; the durable half of
  the spoken corpus does not exist.
- **No episode surface for spoken voices.** `/voice` is a flat reverse-chronological
  feed of all 100; `/voice/<id>` is a reply room. Neither has an episode dimension.
- **No `.m4a` playback.** 20 tracked files, no route serves the extension.

---

## Central finding

**The two corpora have zero overlap and neither can see the other.** 100 UUID-named
files in `/srv/miadi/voice-audio` (ungit, 40 M, fully described by a cloud ledger);
202 slug-named files inside 59 episode folders (in git, ~312 MiB, described by
nothing schematic). **Filename overlap: 0.**

Each holds exactly what the other lacks. Corpus A has complete metadata and no
episode. Corpus B has an episode and no metadata.

Five ledger records reference an episode anyway, through two conventions neither
of which is a field — three via `source: "episode:2026-08-03-episode-308-…"`, two
via a `pwd` that happened to be episode 300's folder. **Episode 308's folder
contains zero audio files.** An agent invented a binding convention because none
existed, and the voice still did not land in the episode.

---

## Durability exposure

| Artifact | Where | Backup |
|---|---|---|
| 100 mp3 files | local disk, `/srv/miadi/voice-audio` | none — not a git repo |
| the text that makes them legible | Upstash Redis (cloud) | **none found**; `/api/memory/ttl` lets any writer expire any key |
| 202 composed audio files | git, `/srv/miadi/episodes` | one bare repo on an Android device over ssh |

Losing the KV makes 100 files anonymous rather than corrupt. The spec's answer is
that **text, not bytes, is the recoverable artifact** — Edge-TTS is free and
re-renders from it — which is why `voices.spoken[].text` is mandatory in the
committed manifest.

---

## Next step

1. Land `episode_binding` in `packages/voice/src/types.ts` and document it inside
   `schemas/voice-message.schema.json`, the way `origin` was — additive, nothing
   renamed, nothing already written made invalid.
2. Implement the resolution order in `produce()`, mode `off`. Nothing refuses yet.
3. Amend the chronicle audio route to accept episode-root-relative paths and
   `.m4a` — the change that reaches the 92 stranded files without renaming one.
4. Call `observeEpisodeSegments()` from the manifest writer, and retire the fork
   between it and `app/chronicle/lib/episodeRoom.ts`.
5. Unblock `@miadi/voice-mcp`'s four cited verdicts.
6. Only then walk the enforcement ladder: helper → documents → `warn` → measured
   check → `require`.

---

🌸: Everything needed is already built and none of it is holding hands — which
makes this the rare status page where the honest word is not "broken" but "not
yet introduced."
