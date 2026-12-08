# 044 — Interactive Film Proposal (stub)

**Status:** stub, unverified. Specification only. Nothing here is built.
**Revised:** 2026-11-21 under jgwill/Miadi#1075, on draft PR jgwill/Miadi#1073. Adds the musical dimension, source timelines, existing packages by their real names and the review decisions.
**Issue:** jgwill/Miadi#1071 (Episode 044, `miadi-chronicle://44`)
**Related:** jgwill/Miadi#1033 (workspace), #1034 (ElevenLabs provider), #1035 (music handoff), #1036 (provider-neutral generation and shooting subdomain), #1044 (episode capability). Episode 120 film-toolchain specs (`miadi-chronicle://120`) live in the Chronicle, not in this repo.

## Intent

Let a signed-in author inhabit Episode 044's film proposal in the Factory: see each segment's and cue's truth status, audition what exists, read and answer it at a timecode, and understand which step is preparation, generation, review, or publication. The author keeps authority over generation, over the music's composer, and over the edit.

## Desired State

- Each segment and cue is labelled as an existing playable asset, an unproduced candidate, or a hypothetical edit. Missing media shows a placeholder, never invented playback.
- Each source plays on its own clock. A cue placed on the film is a recorded, reversible placement, never an automatic alignment.
- A musical desire reaches a composer or atelier through a request the author approves. The finished cue returns with its provenance.
- Feedback is timecoded and versioned. A proposed change does not enter the editorial plan until the author accepts it.
- Generation is a costed provider job behind human approval, provider eligibility, and consent. A preview never calls a provider.
- Keyboard and text participation work without depending on sound or picture.

## Current Reality

Existing, read from this repo on 2026-11-21:

- `@miadi/media-generation` (0.1.0) has prompt versions, jobs with provider-neutral states, observation handling without duplicate takes, generated take records, and a provider interface with a webhook-verification hook. It holds no storage and no credentials (`packages/media-generation/src/index.ts`). Its media kinds are video, image and music.
- `@miadi/media-generation-elevenlabs` (0.1.0) is the first provider. It declares video, image and music (music is synchronous and needs a paid plan). Avatar video is declared unavailable there. `app/api/media-generation/` exposes `elevenlabs/webhook` and `jobs`.
- `@miadi/capture-ui` (0.3.0) has `useSpeech` and `useReadAloud` (`packages/capture-ui/src/hear.tsx`). They read text aloud with the browser's own voice. They are not a picture or audio player.
- `@miadi/episode-capture` (0.1.6), `@miadi/episode-vessel` (0.5.0), and `@miadi/episode-ui` (0.7.0) hold take binding with verified digests and the episode file law.
- `@miadi/authors-desk` (0.5.0) keeps author text revision by revision, with suggestions as separate records. This matches "compare without overwriting".
- `@miadi/teachings` (0.1.0) and `app/teachings/` form the Factory teaching surface.
- `@miadi/musical-composition` (0.1.4) is the studio's composition domain: `composition.json` plus the takes gathered around it. `@miadi/musical-composition-to-episode` (0.3.11) resolves a composition by portable ref under `$MIADI_STUDIO_DIR`, weaves its provenance into an episode without rewriting the composition, and is transitional. `@miadi/ava8-atelier` (0.1.1) holds one atelier's law: a provenance block and a consent ledger with one reader.

Not built, or only described:

- No interactive film proposal, timeline, player, shooting subdomain or `miadi-film` package exists in this repo.
- `MusicalDesire` exists only as an action step of jgwill/Miadi#1035. `ScoreCue` exists only in Episode 120's `film-production.erdf.json` (`cue_id`, `composition`, `episode_path`). That drawing describes a cue as having a start and a length but lists no attribute for either. No code in this repo defines either record.
- Episode 44's music exists as prose spotting notes (`film-music-spotting-notes-261108.md`, cues 1M1 to 1M5, written by Mia as ideas for the author to keep, change or discard) and as one received score video (op-021 « Sens partagé »).

## Source Timelines

Three sources carry time. None is derived from another.

| source | length | status |
|---|---|---|
| Film study *Before we act, what do we mean?* (`Mietta-miaco-symb-link/astra-opening-2026-09-05/`, `timeline.json`) | 93.116 s | existing: narration audio, captions, `watch.html`. Spotting cues 1M1 to 1M5 (0 to 28.1, 28.1 to 54.6, silence 54.6 to 64.4, 64.4 to 74.1, 74.1 to 79.8, 79.8 to 93.1 s) are measured on this clock |
| Seven-segment edit list (`mietta-avatar-timeline-261116.md`) | about 15 s per avatar clip, no total | two clips exist in ElevenLabs and their words are not yet in the episode. Segment 3 is ready to shoot. Segments 4 to 7 are drafts or unshot |
| op-021 « Sens partagé » score video (`music/op021-sens-partage-261116/`) | 58.000 s (measured with ffprobe) | existing: composed by JamAI at Jerry's request, deposited by Sugi on 2026-11-16. Its README says it is synced to a teaser. The composition folder lives in Jerry's atelier on another host and is not reachable from here |

op-021 follows the order of ideas in the spotting notes (seed note, five-note motif, silence at the distinction, four-chord cycle, unresolved chord, resolution on "together"). Sharing an order of ideas is not an alignment: 58 s against 93.116 s means no cue time on one clock holds on the other.

Two placements of the cue are on record and in conflict. The edit list places the music after the shared-meaning clip with pragmatics (chapter 2). The op-021 README places shared meaning with hermeneutics (chapter 5). The author settles which, and the surface shows both as candidates until then.

## Structural Tension

The Factory can say which segment to shoot and what music a film wants. The author cannot yet hear or watch a faithful proposal, answer it at the right moment, and see the line between imagining a change and producing or releasing it. The music is the clearest case: the film states where it wants music only in prose, the received score runs on its own clock, and no record yet carries a desire to a composer and a finished cue back.

## Proposed Aspects (max 10)

Each aspect names the seam it uses, what needs care, and the contribution it might need.

1. **Proposal timeline and truth status.** Segments, prompt versions (does / why / says), candidate takes and cues, each tagged asset, candidate, or hypothetical, and each tied to the source it is measured on. Seam: `@miadi/episode-ui`, `@miadi/episode-vessel`, issue #1033. Care: three clocks stay separate. Contribution: a read model over the episode workspace and a status vocabulary that reuses Episode 120's marker states (proposed, accepted, set aside).
2. **Seekable playback, captions and placeholders.** Picture and audio with pause, resume, volume, timecode and labelled transcript, one player per source clock. Seam: none for playback (`@miadi/capture-ui` reads text aloud only), so this is new work, with captions read from the film study's existing caption files. Care: media access control, source provenance beside each line, a placeholder for each missing asset. Contribution: a player component and a media access route.
3. **Musical desire.** A record of where in the film, what the music should do, its source (album, atelier, composer) and its status. Seam: jgwill/Miadi#1035 (second action step), `@miadi/musical-composition` for the composition it points to. Care: the desire is the author's. The 2026-11-08 spotting notes are Mia's ideas until the author rewrites them. Choosing ceremonial instruments belongs to the people whose practice they are (spotting notes, 1M3). Contribution: the record shape. Episode 44's first record is the Shared Spark cue after the shared-meaning clip.
4. **Composer or atelier handoff and ScoreCue return.** The desire becomes a request the author approves. The finished composition returns as a ScoreCue with who composed, at whose request, who deposited it, and its file digest. Seam: `@miadi/musical-composition-to-episode` (portable ref, provenance woven without rewriting the composition), `@miadi/ava8-atelier` (provenance block, consent ledger) where an atelier uses it, Episodes 256 and 257. Care: no click launches a composer session. Whether Episode 44's atelier follows `@miadi/ava8-atelier` is unconfirmed. A desire never defaults to the ElevenLabs music provider, which is a costed job (aspect 7). Contribution: ScoreCue start and length attributes, and a delivery path for a composition from an atelier on another host.
5. **Candidate cue placement and independent durations.** A placement is its own record: cue, the source clock it is measured on, start, length, state. It may carry both durations side by side (58.000 s and 93.116 s) and a note of what would have to change. Seam: Episode 120 `ScoreCue` and `film-log.spec.md`. Care: never stretch, trim or auto-align a cue to make two clocks agree. Contribution: the placement record and a way to show two candidates (chapter 2 or chapter 5) at once.
6. **Timecoded feedback and version comparison.** A note, prompt adjustment, cue placement, or scene question tied to a timecode and to the clock it was made on. Originals stay. Seam: `@miadi/authors-desk` (revisions and separate suggestion records), `@miadi/episode-vessel`. Care: authorship and time are recorded, nothing is overwritten. Contribution: a record shape with author, time, clock and version, plus a choice record.
7. **Preparation versus generation, with the consent, eligibility and cost gate.** Preparation is a free, read-only breakdown. Generation is a costed job, video or music, each with its own approval card showing cost and consent before anything starts. Seam: `@miadi/media-generation` (`job.ts`, `provider.ts`), `@miadi/media-generation-elevenlabs`. Care: the avatar-video path is unverified. Music generation is out of scope for this spec. Contribution: separate actions and verified provider cost and webhook behaviour.
8. **Job status and take return.** Real status from webhook or poll, then a take record with a verified digest. Seam: `@miadi/media-generation` (`take.ts`), `@miadi/episode-capture`, `app/api/media-generation/jobs`. Care: a manual clip made in a provider's own app is a recorded origin, not an API job. Contribution: idempotent job handling surfaced to the author.
9. **Editor handoff.** Accepted clip and cue decisions go to the desktop workflow (`miadi-film`, Kdenlive, Ardour), where a ScoreCue is named as in film scoring (1M3) and labels its Ardour Location. The web surface does not edit. Seam: jgwill/miadi-orchestration-kit#130 and Episode 120 `editor-handoff.spec.md`, not this repo's packages. Care: neither program watches its file, so an agent writes only while the program is closed (#1035 research). Contribution: a handoff format agreed with Episode 120.
10. **Keyboard and text parity, plus readiness checks.** Every control works from the keyboard and as text, including cue placement and the accept or set-aside choice. Readiness covers source and media access, duration alignment (shown as numbers, not a verdict), lineage, consent, cost, approval routing, and unbuilt features. Seam: `@miadi/capture-ui` (read aloud), `@miadi/teachings`. Care: a control shows what it will do before it is enabled. Contribution: the check list.

## Proposed Teaching Items (max 3)

1. **Preparation, generation, review, publication.** Four different things, four different gates. Seam: `@miadi/teachings` (`packages/teachings/src/index.ts`) and `app/teachings/`. Care: source-grounded wording, reviewed by the author before publication. Contribution: the teaching text.
2. **Choose a segment, read its evidence, hear a cue on its own clock, preview its placement.** A guided walk through one real segment and the op-021 cue: its 58 s, the film study's 93.116 s, and both candidate placements. Seam: `app/teachings/` and aspects 2 and 5. Care: a keyboard-only path and a text version. Contribution: walk-through text and the read-only sample.
3. **The human acceptance gate.** Accepting a cue placement is not asking a composer, not approving a generation job, and not editing the cut. Seam: `@miadi/authors-desk` and `@miadi/media-generation`. Care: a clear visual and text difference between "accept proposal" and "approve job". Contribution: the two cards' wording.

## Path

1. Agree the spec with the author and with the open issues #1033–#1036 and Episode 120. Coordinate, do not take over, the existing film and teachings seats.
2. Build a read-only Episode 044 sample: seven segments plus one independent musical cue, with op-021 and cues 1M1–1M5 as source evidence. Show unimported material (the avatar clips' words and media) as missing.
3. Add the preview, then the teaching walk-through.
4. Only then consider generation, which needs its own approval.

## Review Decisions

Held for a person. None is settled by this spec.

- D1. **Path.** The Factory approval comment on #1071 names `rispecs/film-interactive-presentation/episode044-pilot.rispec.md` (a combined spec and kin file). This spec sits at `rispecs/miadi-chronicle/044-interactive-film-proposal/00-interactive-film-proposal.spec.md`. `rispecs/AGENTS.md` says a moved spec changes its folder and never its file name.
- D2. **Ignored path.** `.gitignore` line 119, `miadi-chronicle/`, is unanchored and ignores any folder of that name. This is the only tracked file under such a folder, force-added, so a second file there needs `git add -f` too. Anchoring the rule, or choosing a folder not named `miadi-chronicle`, would remove the exception. Neither is done here.
- D3. **Kin file.** `rispecs/AGENTS.md` asks every topic folder for `<topic>.kin.md`. This folder has none, because the request scoped the work to one file.
- D4. **Which clip the cue follows.** Pragmatics (chapter 2, the edit list) or hermeneutics (chapter 5, the op-021 README).
- D5. **Final route and name of the surface.** The shooting subdomain (#1036) is proposed, not decided.
- D6. **Take record shape.** Whether it is the one in `foundations/production-script-and-take-records/README.md`.
- D7. **Where ScoreCue placement lives.** This surface or the composition side (#1035).
- D8. **Avatar video.** The ElevenLabs avatar-video API is unverified. Do not assume it.
