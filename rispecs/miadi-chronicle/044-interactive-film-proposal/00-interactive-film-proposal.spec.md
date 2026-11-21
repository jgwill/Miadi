# 044 — Interactive Film Proposal (stub)

**Status:** stub, unverified. Specification only. Nothing here is built.
**Issue:** jgwill/Miadi#1071 (Episode 044, `miadi-chronicle://44`)
**Related:** jgwill/Miadi#1033 (workspace), #1034 (ElevenLabs provider), #1035 (music handoff), #1036 (provider-neutral generation and shooting subdomain), #1044 (episode capability). Episode 120 film-toolchain specs (`miadi-chronicle://120`) live in the Chronicle, not in this repo.

## Intent

Let a signed-in author inhabit Episode 044's film proposal in the Factory: see each segment's truth status, audition what exists, read and answer it at a timecode, and understand which step is preparation, generation, review, or publication. The author keeps authority over generation and the edit.

## Desired State

- Each segment and cue is labelled as an existing playable asset, an unproduced candidate, or a hypothetical edit. Missing media shows a placeholder, never invented playback.
- Feedback is timecoded and versioned. A proposed change does not enter the editorial plan until the author accepts it.
- Generation is a costed provider job behind human approval, provider eligibility, and consent. A preview never calls a provider.
- Keyboard and text participation work without depending on sound or picture.

## Current Reality

- `miadi-media-generation` (0.1.0) has prompt versions, jobs with provider-neutral states, observation handling without duplicate takes, generated take records, and a provider interface with a webhook-verification hook. It holds no storage and no credentials (`packages/media-generation/src/index.ts`).
- `miadi-media-generation-elevenlabs` (0.1.0) is the first provider. Avatar video is declared unavailable there.
- `app/api/media-generation/` exposes `elevenlabs` and `jobs` routes.
- `miadi-capture-ui` (0.3.0) has `useSpeech` and `useReadAloud` (`packages/capture-ui/src/hear.tsx`), usable for accessible playback paths.
- `miadi-episode-capture`, `miadi-episode-vessel`, and `miadi-episode-ui` hold take binding with verified digests and the episode file law.
- `miadi-authors-desk` keeps author text revision by revision, with suggestions as separate records. This matches "compare without overwriting".
- `miadi-teachings` and `app/teachings/` form the Factory teaching surface.
- No interactive film proposal, timeline, ScoreCue surface, or shooting subdomain exists in this repo. No `miadi-film` package is in `packages/`.

## Structural Tension

The Factory can say which segment to shoot and what music a film wants. The author cannot yet hear or watch a faithful proposal, answer it at the right moment, and see the line between imagining a change and producing or releasing it.

## Proposed Aspects (max 10)

1. **Proposal timeline and truth status.** Segments, prompt versions (does / why / says), candidate takes and cues, each tagged asset, candidate, or hypothetical. Relates to `episode-ui` and `episode-vessel`. Needs: a read model over the episode workspace (#1033) and an explicit status vocabulary.
2. **Seekable playback with placeholders.** Picture and audio timeline with pause, resume, volume, and timecode. Relates to `capture-ui`. Needs: media access control and a placeholder state for each missing asset.
3. **Labelled transcript and captions.** Relates to `capture-ui` (`useReadAloud`). Needs: source provenance shown beside each line.
4. **Timecoded feedback.** A note, prompt adjustment, cue placement, or scene question tied to a timecode. Relates to `authors-desk` (separate suggestion records). Needs: a record shape with author, time, and version.
5. **Version comparison without overwrite.** Originals stay; a proposed change is accepted only when the author picks it. Relates to `authors-desk` and `episode-vessel`. Needs: a choice record with traceable authorship.
6. **Preparation versus generation.** Preparation is a free, read-only breakdown. Generation is a costed job. Relates to `media-generation` (`job.ts`, `provider.ts`). Needs: separate actions, each with its own approval card.
7. **Consent, eligibility, and cost gate.** Shown before any job starts. Relates to `media-generation-elevenlabs` and the provider interface. Needs: provider API costs and webhook behaviour verified (the avatar-video path is unverified).
8. **Job status and take return.** Real status from webhook or poll, then a take record with a verified digest. Relates to `media-generation` (`take.ts`), `episode-capture`, and `app/api/media-generation/jobs`. Needs: idempotent job handling.
9. **Editor handoff.** Accepted edit decisions go to the desktop workflow (`miadi-film`, Kdenlive, Ardour). The web surface does not edit. Relates to the orchestration kit (#130), not this repo's packages. Needs: a handoff format agreed with Episode 120.
10. **Keyboard and text parity, plus readiness checks.** Every control works from the keyboard and as text. Readiness covers source and media access, duration alignment, lineage, consent, cost, approval routing, and unbuilt features. Relates to `capture-ui` and `teachings`. Needs: a check list that shows what a control will do before it is enabled.

## Proposed Teaching Items (max 3)

1. **Preparation, generation, review, publication.** Four different things, four different gates. Relates to `miadi-teachings` (`packages/teachings/src/index.ts`) and `app/teachings/`. Needs: source-grounded wording, reviewed by the author before publication.
2. **Choose a segment, read its evidence, preview its placement.** A guided walk through one real segment and one cue. Relates to `app/teachings/` and `capture-ui`. Needs: a keyboard-only path and a text version.
3. **The human acceptance gate.** Accepting a proposal is not approving a generation and not editing the cut. Relates to `authors-desk` and `media-generation`. Needs: a clear visual and text difference between "accept proposal" and "approve job".

## Path

1. Agree the spec with the author and with the open issues #1033–#1036 and Episode 120. Coordinate, do not take over, the existing film and teachings seats.
2. Build a read-only Episode 044 sample: seven segments plus one independent musical cue, with `op-021` and cues 1M1–1M5 as source evidence. Show unimported material as missing.
3. Add the preview, then the teaching walk-through.
4. Only then consider generation, which needs its own approval.

## Open Decisions

- Final route and name of the surface. The shooting subdomain (#1036) is proposed, not decided.
- Whether the take record shape is the one in `foundations/production-script-and-take-records/README.md`.
- Whether ScoreCue placement belongs in this surface or in the composition side (#1035).
- The ElevenLabs avatar-video API is unverified. Do not assume it.
