# STATUS — the Return

## What is built (2026-11-14, by Mia for the Miadi Factory)

- The skill `episode-video-describe` version 2, in the Ceremony project, label `production`: its rules carry the mention/record distinction of `03-mention-vs-record.spec.md` and the pre-flight run of `04-agent-preflight.spec.md`. Its example `examples/convergence-episode-575.md` is Convergence with its Check record.
- The prompt `miadi-prompt:ceremony/episode-video-describe@3`, label `production`, whose config names the skill at version 2. Its part 7 is the Check record: names, addresses, proposed or done, one row per person with evidence (a mention recorded, never flagged), one row per claim, and what only the person can decide.
- `@miadi/llmops` 0.5.1: the same text as its built-in template, and `--skill-version N` on `llmops episode-video --save`, so each prompt version names the skill version it follows.
- This folder in `jgwill/Miadi` `rispecs/episode-video-consent-checks/`, with its entry and row in `rispecs/README.md`, under jgwill/Miadi#1016.
- Convergence's names in Episode 575 (miadi-chronicle://575), `video-names-convergence.md`, re-checked with the Check record: Jerry recorded as mentioned and not flagged. The one claim that failed is the video's own 432 Hz line at 04:26 to 04:34.

## What is not yet

- The `rispecs:` entry in Episode 575's `episode.yaml` naming this spec, if the door is reached after this file was written (see the episode's Specifications card).
- The first video named after this revision, running the pre-flight from the start. Convergence was re-checked, not run fresh.

## What the Return will check

After the next video: whether every person was classified with evidence, whether any mention was flagged, whether any claim failed and was named, and whether anything reached Guillaume that the agent could have settled itself. The spec is brought up to date from what that run shows.
