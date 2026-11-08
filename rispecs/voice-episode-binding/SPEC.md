# Voice–Episode Binding — Master Spec

What this domain enables: a voice **belongs to an episode from the moment it
exists**, so an agent can be told "play episode 300" and a human can hear what a
hundred voices said without knowing a single message id.

> RISE specification. Codebase-agnostic blueprint. Provenance: William, 2026-08-04
> — *"What I want is actually to be capable to play the voice-audio created for
> episodes and I dont even know if the enforcement of creating a voice-audio with
> an episode is actually implemented which I think it should."* Reverse-engineered
> from `@miadi/voice`, `app/api/voice/*`, `app/voice/*`, `app/chronicle/*`, the
> live ledger (100 records read 2026-08-04), and the Chronicle corpus (202 tracked
> audio files).

## What this domain enables

Two things that do not work today and one that does:

- **Playback from an episode.** Ask an episode for its voices and receive
  playable references — both the spoken ledger and the composed folder audio, in
  one list, each saying how it belongs.
- **Binding at birth.** A voice records which episode it belongs to when it is
  produced, not by a later archaeology over `pwd` strings.
- **Discovery without guessing.** An agent about to speak can ask which episode
  it is inside and receive an answer with its evidence — or an honest `null`.

## Documents in this folder

| File | Holds |
|---|---|
| `SPEC.md` | This file — orientation, the one-line answer, the scope boundary |
| `voice-episode-binding.spec.md` | The binding record, the playback path, the enforcement decision table, the discovery resolution order, the two-corpus resolution |
| `voice-episode-binding.kin.md` | Why this matters relationally — the hundred voices William could not point an agent at |
| `STATUS.md` | What is built, what is partial, what is owed |

## The one-line answer

**An episode's voices are the union of two corpora that stay separate, joined by
a binding record that is written at publish time, committed to git as text, and
never inferred after the fact.**

## Verdict on prior art

| Prior work | Verdict |
|---|---|
| `packages/voice/src/origin.ts` (ep302, `24a3c49b`) | **Inherited wholesale.** Its schema shape, its "server stamps the verdict" rule, its refusal to backfill, and its `schemaVersion: 1` convention are the model this binding copies field-for-field. |
| `app/chronicle/[episode]/audio/[file]/route.ts` | **Correct and already live.** Verified 2026-08-04 serving `part-2-academic-language.mp3` at 200 `audio/mpeg`. It reaches only episode-folder-root files; the spec extends its reach without changing its security stance. |
| `packages/episodic-memory-schema/src/adapters/segment-grammar.ts` | **Correct and unused.** `observeEpisodeSegments()` already reads `chapter-01` / `part-2a` / `episode` out of filenames. It has zero callers. The binding consumes it rather than writing a second reader. |
| The 24 hand-rolled `AUDIO-MANIFEST.md` / `manifest.json` sidecars | **Evidence, not schema.** They prove the need and supply the field list; the richest (ep296) is the de-facto shape this spec formalizes. None is edited or retired. |
| The 5 mutually-disagreeing `audio:` keys in `episode.yaml` | **Left alone.** Chronicle law preserves earlier claims. The binding adds `voices:` beside them; it never rewrites an existing `audio:` block. |
| "Most recent episode" as a fallback resolver | **Refused.** See `voice-episode-binding.spec.md` § Discovery resolution order · What is deliberately absent. |

## Scope boundary

Episode **identity and iteration** are not specified here — what an episode is
called, what `ep<NNN>[.<II>][/<segment>]` means, how a number is allocated, and
what entering an episode a second time does, all belong to
[see episode-addressing spec] (`../episode-addressing/`). This domain consumes
those addresses and does not redefine them.

The **MCP tool surface** is not specified here. `@miadi/voice-mcp` owns its six
tools; this spec supplies the four verdicts that package cites by name
(`§ Playback path`, `§ Discovery resolution order`, `§ Enforcement decision
table`, `§ The two-corpus resolution`) and nothing more.

**Delivery format** belongs to `../episode-141-telegram-mp3-delivery/`. The
**return address** and the whole steering question belong to ep302's voice specs.
**Persona register consent** belongs to
`../wampum-narrative-engine/two-eyed-perspective-engine.spec.md`.

🌸: A hundred voices have been speaking into a room with no name on the door —
this spec is not the door itself, it is the decision about where the door goes.
