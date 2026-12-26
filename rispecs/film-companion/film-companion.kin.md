# Film Companion — kin

> Speaks for [`SPEC.md`](./SPEC.md) and its parts 03, 04, 07 and 08. Written 2026-12-22 with the folder's first specification.

## Who I am, where I come from

The specification of a reading that sits beside a finished chronicle film: the concepts of the moment, short passages with their sources, what the film said and what holds now, and the way back to the exact position. It comes from jgwill/Miadi#1309, opened on 2026-12-17 with its companion issue jgwill/miadi-orchestration-kit#257. On 2026-12-22 Guillaume asked for specifications in both places: the design here, and the tool that builds it there. The two pilots are the films of Episode 583 (miadi-chronicle://583) and Episode 596 (miadi-chronicle://596).

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The Film Companion toolchain, the other half of this work | walks beside | `rise://jgwill/miadi-orchestration-kit/rispecs/film-companion-toolchain/SPEC.md`, jgwill/miadi-orchestration-kit#257 | The manifest's meaning is stated here and nowhere else. A field added, renamed or removed is told there in the same change, because its compiler reads it. Its build receipt is what we accept as proof that a companion was checked |
| jgwill/Miadi#1309 | came from | jgwill/Miadi#1309 and its comments | Four acceptances, carried as AC1 to AC4. The issue is told when one is met, with its proof |
| The two pilot films and the people in them | we rely on | miadi-chronicle://583, `film/261214-une-session-prend-sa-place/`. miadi-chronicle://596, `film/261215-un-fork-et-son-amont/` | Their film is never altered, re-cut or re-timed for a companion. Their names stay on it. Someone who watched the film says so before a companion is made on it |
| Media held by digest, `rispecs/media-provider/` | we rely on | jgwill/Miadi `rispecs/media-provider/`, jgwill/Miadi#1218 | When it exists, a film's `media_ref` may be its `miadi-media:` address. We keep the same SHA-256 and add no second identity |
| The episode's file room | we rely on | jgwill/Miadi `packages/episode-vessel/` | The rule that keeps `ceremonies/` back is asked to keep a film's `companion/` back too. Until it does, no companion file is placed in an episode |
| Episode participants, `rispecs/episode-participants/` | we rely on | jgwill/Miadi `rispecs/episode-participants/` | A comment sent from a companion is a comment of its kind: at a position, by its author's own gesture, withdrawn by them alone. We add no other kind of comment |
| The connector | we rely on | jgwill/Miadi `packages/connector/` | Reading tools are proposed to it and released from it, after its capability review. Existing tools carry what is sent |
| The audience rule | we rely on | jgwill/Miadi `lib/chronicle-audience.ts`, jgwill/Miadi#712 | A community episode, and a source inside one, is never named to a visitor. A companion is never wider than its episode |
| The episode-to-book relation and `passages` | walks beside | jgwill/Miadi `packages/episodic-memory-schema/`, `packages/passages/rispecs/`, jgwill/Miadi#592 | A companion takes no `story:` id and declares nothing in their place. `passages/rispecs/` has no kin file to name us back in |
| The book route | walks beside | jgwill/Miadi `app/chronicle/books/[story]/route.ts` | Same rule for ours: a reader gives an id, never a path |
| The interface signature | we rely on | jgwill/Miadi `skills/miadi-ui-signature/SKILL.md` | The mockup and the built viewer pass its measures and its critic |
| Specification bound to its system, `rispecs/spec-system-binding/` | walks beside | jgwill/Miadi `rispecs/spec-system-binding/` | D1 to D4 are open there. We use the form in effect in RISE 2.5.1 and settle none of them |
| The RISE framework | came from | `rise://jgwill/llms-txt/llms-rise-framework.txt`, version 2.5.1 | The Return is run here when the first companion is built |

## What others hold

| Held | By |
|---|---|
| The canonical name (H1). The word "companion" already names agents, two packages (`packages/companion-message`, `packages/companion-ui`) and a door of the platform | Guillaume |
| The name and the home of the relation between a film and its companion (H2) | the stewards of `@miadi/episodic-memory-schema` |
| The hosted route and who opens it (H3) | decided by Guillaume on 2026-12-26 for a book: beside its film, for whoever may open the film |
| The audience of each pilot, and the consent of the people in the film (H4) | the person who answers for the episode |
| The film, its text and its timing | the authors of each film |
| Which upstream tools are pinned, and which renderer builds the first companion | the kit's family, by its own decision model, and the person it sends the question to |

## Harmony

- **2026-12-22** Written from jgwill/Miadi#1309 with the kit's family, in one session (Episode 596, miadi-chronicle://596). Read at `4c5c003e`. Nothing is built. Each family names the other from its first version, and `rispecs/media-provider/` and `rispecs/episode-participants/` name this one back.
- **2026-12-22, 18:45** Corrected by Guillaume. What we ask of the pilot film of Episode 583, that someone who watched it says so, was already met: he watched v4 and validated it on 2026-12-15, verdict great. Jerry's own watching is awaited and is recorded apart.
- **2026-12-22, second reading** An agent that had written neither text read both families (Episode 587, miadi-chronicle://587). What crosses to the kit's family now has a shape on each side: the manifest and the reader's form here, the receipt and the audience answer there, and one example shared by both. A change to one of these four files is made on both sides together. Of the connector and the hosted route we now also ask an answer about everyone in a named audience (V15), and that a hosted film be given only while it has the digest the companion names.
- **2026-12-24** The kit's receipt gained `story_format`, and the kit's story format has a working name, Miadi Companion. No file here changes shape. An agent that had written neither text read both families again. I4 now says that the frame never evaluates text as code, and part 10 says how a build without an audience answer is accepted.
- **2026-12-26** Guillaume agreed that the book of the film of December 24 (Episode 587, miadi-chronicle://587) has its own page beside the film. The page is built here, from the book that the kit's story format makes. We rely on one thing that format writes, `film.sha256` in its `companion-data`: a book without it is refused. The kit is told if the page ever sends the book a message, because its reader then hides its film links.
