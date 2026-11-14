# 01 — Reverse-engineer: the episode-video naming process, as it runs today

Observations, with where each was seen. Phase 1 reads; it does not yet judge or design.

## A. Core creative intent

The template gives an episode video safe names — a safe title, a title, a description — so the video can be found, opened, and trusted, and so what exists stays apart from what is proposed. It is the first time the factory has turned "give relations forms" into a repeatable step for a video: every related thing by address, no URL, no host.

Seen: Mia's email of 2026-11-14 11:12 EST (Gmail `1a1dad4b0ed72209`) and its attachment `video-names-convergence.md`; the versioned prompt `miadi-prompt:ceremony/episode-video-describe@1` in the Ceremony project, label production; the skill `episode-video-describe` v1, production; the package `@miadi/llmops` 0.5.0 (jgwill/Miadi#1016).

## B. User creation flows

1. Guillaume uploads an episode video to YouTube and asks Iggy for its title and description. Seen: the Convergence upload, started 2026-11-13 ~17:10 EST; his ask on 2026-11-14 10:46 EST.
2. The factory answers with the template and the names. Seen: Mia's 11:12 EST email; the seven parts in `video-names-convergence.md`.
3. Iggy reads the names and flags a check to Guillaume before the upload. Seen: Iggy's message of 2026-11-14 18:07 EST — Jerry's agreement covers the transcripts in Episode 575, not a public YouTube video, so the default is unlisted until he says.
4. Guillaume corrects the flag. Seen: his words of 2026-11-14 18:23 EST, in the main chat — Jerry is not on the actual upload; he is only mentioned in a transcript; flagging consent for that is insulting. He agrees consent is great and has to be built, and he wants the process revised so agents check what is needed themselves and leave him alone with these details.

## C. Feature inventory

Vision-supporting features:

- The seven parts the template asks for: safe title, title, description, relations, follow-up inquiries, reuse, checks. Seen: Mia's email, and `episode-video-describe-v1.md`.
- The prompt points to its skill: prompt `episode-video-describe` v2 carries config `{"skill": {"name": "episode-video-describe", "version": 1, "label": "production", "provider": "ceremony"}}`. Seen: Mia's email of 2026-11-14 11:34 EST (Gmail `1a1dae98d5505d01`).
- Naming by address: `miadi-chronicle://`, `miadi-notebook://`, `miadi-ceremony://`, `miadi-foundation://`, `miadi-review://`, `miadi-prompt:` — no URL, no host. Seen: the Convergence names file.

Tension-resolving features:

- The checks in part 7 of the template: safe-title characters, title length (100 at most), no URL, no host, nothing proposed written as done, consent. Seen: `video-names-convergence.md` § 7.
- The follow-up inquiries: a question for each thing the source does not explain, instead of an invented sentence. Seen: `video-names-convergence.md` § 5, inquiries 1–4.

Manifestation features:

- `npx @miadi/llmops episode-video` prints the template; `--save --by <who> --from <file> --note <why>` saves the next version. Feedback becomes version 2. Seen: Mia's 11:12 EST email.

## D. Aspirational and creative goals

The factory is relational, not relational as in a database: a researcher is answerable to all their relations, and the purpose of this part of the inquiry is to give relations forms. The template is one such form. The goal behind this spec is the next form after it: a check that respects production — the people on the record, and the person preparing the video — by settling what can be settled without the human in the loop.

Seen: Guillaume's verbatim in the template-request email (Gmail `1a1dacce3d818ccc`), and his words of 2026-11-14 18:23 EST.

## E. Structural patterns worth preserving

- The template's checks keep what exists apart from what is proposed, and mark each relation known or inferred.
- The prompt→skill pointer: the rules live in the skill, the prompt is what a model is called with, and a new skill version is followed by a new prompt version naming it, so the two never drift apart silently.

And the pattern that needs changing, observed in the consent check:

- Check 7, as written, treats every person named anywhere in the sources the same: "people on the record only with their agreement" and "Everyone on the record agreed or is named by role: to confirm." It does not say what counts as being on the record. Applied to Convergence, it flagged Jerry — who is named in the eight transcripts behind the video and nowhere in the video itself — as needing agreement for a public upload. That flag is what Guillaume corrected.
- The ruling that already exists in the factory's record, but is not carried in the template: a mere mention is not a reason to hold back (jgwill/Miadi#962, ruled 2026-11-07). Seen: the handle agent's answer to Q7, 2026-11-12.

## F. Prototype addresses

- The video: `captures/notebook-ee40e1cb-28b9-46d5-8045-b11b7b38c8a7/keep/Convergence---Épisode-575-20261113T165002.mp4`, kept in Episode 575 (`miadi-chronicle://575`).
- The episode page: https://miadi.sanctuaireagentique.com/chronicle/2026-11-13-episode-575-guillaume-s-map-of-the-relations-around-jerry-s-learning-hour
- The names: `video-names-convergence.md`, attachment to Gmail `1a1dad4b0ed72209`.
- The template: `miadi-prompt:ceremony/episode-video-describe@1`; skill `episode-video-describe` v1.

## Evidence too large for this file

The eight transcripts of the learning hour, JamAI's sourced analyses, and Mino's reading of the two video plans (P1–P10, read from his pane 2026-11-13) live in Episode 575 and its notebook. The claim at the centre of the accuracy check — the 432 Hz claim said at 04:33 to be "verified methodically" against 7.83 Hz, a value nobody has checked — is Mino's P9: it is checked with the person who said it, starting from where they got it, not verified against them.
