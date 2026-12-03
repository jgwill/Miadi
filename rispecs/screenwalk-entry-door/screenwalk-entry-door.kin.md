# Screenwalk entry door — kin

> Speaks for `./SPEC.md` and its parts.

## Who I am, where I come from

This spec describes the screenwalk registry's entry door after the session of 2026-11-26, which Guillaume approved by voice the same day as "a good mission for an Opus model, in Code Mode… to put these changes into production as quick as possible, respecting validation", driven by Iggy. It came from the limits the eight-step screenwalk cycle met that day in Episode 257.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The session brief of 2026-11-26 | came from | Episode 257's scratch, `scratch-screenwalk-entry-door.md`, and this session | Keep its restraints: no record amended by the session, no change to what registration writes for a new walk, the agent-token question left open |
| The factory's feedback on the brief, 2026-11-26 (Mia for the Miadi Factory, relayed by Iggy) | came from | This session; the copies of the day's attachments in the chronicle, `_staging_for_new_episodes/mail-presence-261120/received/261126-iggy-screenwalk-entry-door/` | Its six corrections hold: the title stays the YouTube title; the work goes on a branch in its own worktree, walked on the preview first; the gathering follows the comments' pattern |
| jgwill/Miadi#1084, the entry door | came from | jgwill/Miadi | Its create path and guard stand; this spec adds the amend route beside them |
| jgwill/Miadi#1016, the screenwalk registry | we rely on | jgwill/Miadi | Registry rights (`registryRights`) decide who sees; landing (`landRegistration`) decides how a write reaches the chronicle |
| `@miadi/episodic-memory-schema`, `screenwalk-registration.ts` | we rely on | `packages/episodic-memory-schema/` | The record, the entry spec and the checks live there; a change to the record's shape begins there |
| The chronicle at `MIADI_CHRONICLE_ROOT` | we rely on | `/srv/miadi/episodes/miadi-chronicle` | Every write is a commit there; the gathering reads it |
| Iggy, the registering agent | relies on us | Inside Guillaume's account, through the page | Her prepared corrections go through the page; the seven waiting corrections are hers to apply |
| Jerry, the hunter of Episode 257 | relies on us | Episode 257 | The gathering is for his hunting; he sees it when he holds a right that sees the registrations |
| `screenwalk-names` skill | walks beside | `jgwill/miadi-orchestration-kit`, `claude/miadi-chronicle-episode-kit/skills/screenwalk-names/` | Its title form and this check name the same YouTube limit; keep them telling the same story |
| jgwill/Miadi#1093, the episode's comments | walks beside | jgwill/Miadi, `app/api/chronicle/episodes/[ref]/comments/` | The gathering keeps its gates and its number comparison; a change to one is weighed against the other |
| jgwill/Miadi#1097, an agent of a person (`rispecs/community/09-agents-of-a-person.rispec.md`) | we rely on | jgwill/Miadi | An agent's own token is a person of role `participant`; the amend rule reads its wheel id like any other |
| The reach of a person's agent into that person's registrations | holds a decision | Guillaume | Not built: an agent's token does not amend what its person registered unless the agent holds `screenwalk_steward` |
| A SharedSpark relation kind | holds a decision | Guillaume | The gathering uses `correlates` and the label's heading until he names one |
| jgwill/Miadi#1102 | walks beside | jgwill/Miadi | The issue this build answers |
| jgwill/Miadi#1182, the walk's transcript and the review of a walk | walks beside | jgwill/Miadi | The issue `08` answers; its decisions D1 to D7 and its question Q1 keep their codes here |
| jgwill/Miadi#1180, the connector reads the registry | came from | jgwill/Miadi, `@miadi/connector` | It wrote the relation between a walk and its review on both sides; `08` reads that relation and writes none |
| The Miadi Review Service | we rely on | A v0 project; its code arrives in `packages/review-service/app` as a zip | It is the only holder of a review's transcript text. We read it and never deploy it; a change it needs is written as a v0 prompt (`packages/review-service/AGENTS.md`) |
| jgwill/Miadi#995, the transcript job | we rely on | `@miadi/connector`, `transcript-job.ts`, `captions.ts`, `local-transcription.ts` | Its receipt is the digest the page compares with; the script of `08` acquires words by its two methods and stores them elsewhere |
| The next major version of the walk's record | holds a decision | Guillaume | Not built: one record per walk in the factory, two kinds of review, the service read, visibility per walk (`08`, "Intention for the next major version") |
