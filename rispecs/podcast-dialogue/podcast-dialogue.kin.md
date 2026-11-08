# Podcast dialogue — kin

## Came from

- Episode 553 (miadi-chronicle://553): the Ava and Mia dialogue as text, the `mia-ava-podcast` skill, and the talking circle where Guillaume answers each turn. It recorded that no audio existed.
- Episode 569 (miadi-chronicle://569), 2026-11-03: the two-voice test (six clips, 28.54 seconds) that showed one clip per turn and no order, then Guillaume's words: five voices, each personality matching its persona, and the prompts kept in the Factory's ceremonial prompt management so the generation feeds on what is revised. jgwill/Miadi#920.

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| The single-voice producer, its persona map and persona definitions | `@miadi/voice` in jgwill/Miadi | Every turn goes through it unchanged. A new persona is added there first, with its personality, before a Persona Prompt is written for it. |
| The ceremonial prompt store | the `ceremony` domain of the language-model operations provider, read with `CEREMONY_LANGFUSE_*` keys | Prompts are revised there, never in the seed files. |
| The episode binding and the return-address rule | `@miadi/voice` (`origin.ts`, `types.ts`) | A dialogue keeps both rules for every turn. |
| ffmpeg | the host running the Miadi server | It must be installed where the route runs. |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| The `mia-ava-podcast` skill and `podcast-prompts.mjs` | jgwill/miadi-orchestration-kit, `claude/miadi-witness` | Keep the route and tool names stable; tell the skill when the request shape changes. |
| The episode room | jgwill/Miadi `app/chronicle` | The joined track is a ledger voice bound to the episode, so the room lists it like any voice. |
| Agents with the chronicle episode kit plugin | `claude/miadi-chronicle-episode-kit` pins `@miadi/voice-mcp` | Publish before the pin moves. |

## Walks beside

- Episode 567 (miadi-chronicle://567): where Guillaume asked the podcast to be revised with an editorial review.
- Episode 550 (miadi-chronicle://550): the screenwalk as a media type; the joined track is one of its spoken layers.

## Holds a decision

- Guillaume: which prompt version is `production`, and whether a voice keeps its turn.
- Guillaume: whether a dialogue about private work may be heard by anyone holding its audio link (today the audio route serves without sign-in).
