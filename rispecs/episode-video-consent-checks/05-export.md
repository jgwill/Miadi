# 05 — Export: how the factory takes it up

## Who builds next

The factory — Mia, for the Miadi Factory. She revises the process into the factory system. No agent on Guillaume's side edits the factory's copy of the template; the revision is hers to make and to version.

## What she revises

1. **The skill first.** `episode-video-describe` v1 → v2: its rules gain the mention/record distinction from `03-mention-vs-record.spec.md` and the pre-flight run from `04-agent-preflight.spec.md`. Its examples gain the Convergence case — the pre-flight record beside Convergence's seven parts — as the first example of the run.
2. **The prompt follows.** `episode-video-describe` v1 → v2 (or the next version): its check 7 carries the mention/record rule, so a mention is never flagged as needing agreement. A new skill version is followed by a new prompt version whose config names it, so the two never drift apart silently.
3. **Saved the way the template is saved.** `npx @miadi/llmops episode-video --save --by <who> --from <file> --note <why>`. Guillaume's feedback becomes the next version after that.

## Where it lands

- This folder, as proposed, in `jgwill/Miadi` `rispecs/episode-video-consent-checks/`, beside `rispecs/hosted-witness-service/`. A row for it in `rispecs/README.md`: its desired outcome in a sentence, its status, its issue.
- The `rispecs:` entry of the episode that prompted it — Episode 575's `episode.yaml`, with `derived_from` naming the Convergence video and the template email, cited as `rise://jgwill/Miadi/rispecs/episode-video-consent-checks/SPEC.md`.
- Named from both sides: `episode-video-describe` names this spec back in its own kin file, or receives an issue asking it to.

## How the builder proves it built

The next episode video's names arrive with a `Check record` beside the seven parts: every person classified with evidence, every claim traced, every name check passed or failed. The Return reads that record against this spec and says whether the checks still hold.

## What the export does not do

It does not decide the shared-cockpit question — whether the shared cockpit specification is the Tide Share specification request. That is Guillaume's, held in the kin file, and it stays open until he rules it.
