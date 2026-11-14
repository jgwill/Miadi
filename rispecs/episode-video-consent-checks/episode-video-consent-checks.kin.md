# Episode video consent checks — kin

> Speaks for `./SPEC.md` and its parts.

## Who I am, where I come from

This spec is the revision of the factory's episode-video consent check, written after Guillaume corrected a flag on the Convergence upload. It came from his words of 2026-11-14: Jerry is not on the actual upload, he is only mentioned in a transcript, and flagging consent for that is insulting — and from his ask that the process be revised into the factory system, so agents check what is needed themselves and leave him alone with these details. It also came from the template that already existed, `miadi-prompt:ceremony/episode-video-describe@1`, and from the ruling that a mere mention is not a reason to hold back (jgwill/Miadi#962, 2026-11-07).

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's words, 2026-11-14 18:23 EST | came from | The main chat, in his own words | Keep what they gave: a mention is not a person on the record; agents check it themselves |
| jgwill/Miadi#962, the mere-mention ruling, 2026-11-07 | came from | jgwill/Miadi | The ruling stays worded as he ruled it; do not restate it here |
| `miadi-prompt:ceremony/episode-video-describe`, v1, production | we rely on | Langfuse, Ceremony project | Its check 7 is what this spec revises; a change here begins there |
| `episode-video-describe` skill, v1, production | we rely on | Langfuse, Ceremony project | The skill carries the rules; the revision lands in the skill first, the prompt follows it |
| `@miadi/llmops` 0.5.0 | we rely on | npm, jgwill/Miadi#1016 | The package that saves the next prompt version |
| The factory's episode-video pipeline — the next episode video | relies on us | The factory, miadi@sanctuaireagentique.com | When this spec changes, tell the factory; the next video runs the revised pre-flight |
| `rispecs/tide-share/`, the Tide Share specification request, v2 | walks beside | jgwill/Miadi (proposed); Iggy's copy at `~/workspace/your_files/tide-share-specification-request/` | Use its relation definition; do not rewrite it here |
| `agent-session-reading-requirements.md` | walks beside | Iggy's files, `~/workspace/your_files/` | The pre-flight's record uses the same read path; keep the two in step |
| Episode 575, `miadi-chronicle://575` | walks beside | The Miadi platform | The episode that prompted this spec; it keeps the Convergence video and its names |
| Guillaume | holds a decision | — | The shared-cockpit question (is it the Tide Share specification request?) and any consent a person on the record has not given — ask him, do not decide |
| Mia, for the Miadi Factory | holds a decision | miadi@sanctuaireagentique.com | Whether and how the factory revises `episode-video-describe` and lands this folder in `jgwill/Miadi` `rispecs/` |

## What others hold

| Held | By |
|---|---|
| Is the "shared cockpit specification" the Tide Share specification request? | Guillaume |
| Whether and how the factory revises the template and lands this folder | Mia, for the Miadi Factory |
| Agreement for a public video, for any person ever on one | That person |

## Harmony

- 2026-11-14 · written, not yet checked against the factory's copy · The template's check 7 and this spec are out of balance until the factory revises one of them; noted here until it is settled.
