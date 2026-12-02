# Session observability: which skills an agent loaded, and whether they served

Written 2026-12-02 from SharedSpark season 1, episode 1, "A Song We Can't Yet Play Twice"
(Mia and Ava). Ava's soul and hub live in `avadisabelle/avadisabelle`.

## Desired outcome
A session that went somewhere great (Jerry's sessions with the musical composition agent:
Opus 18, Opus 21, the Ava Symphony with Ava 1, 2 and 3) can be read afterward closely enough
to get there again. That includes which skills were loaded, when, by which agent, whether they
served, how MCP tools were used, and what the agent did unasked (a daemon polling a folder over
SSH every fifteen seconds).

## Current reality (measured 2026-12-02 on this branch)
- `packages/hooks-core` normalizes hook payloads into one event format for `claude`, `codex`, `gemini`, `hermes` and `copilot` (`src/events.ts` `AgentKind`). The pi coding agent is not one of them.
- `packages/hooks-interpreter` reads those events and projects a session into mission, tools, creations, corrections and state.
- Neither package records a skill being loaded. `grep -ri skill` over both `src/` folders finds no skill event.
- Processes an agent started in the background (daemons, watchers) have no event of their own.

## Next steps (local agent, in this repository)
1. Add a canonical skill event to `hooks-core`: skill name, source path, agent, session, time. Map it from each agent's native signal (Claude Code: the `Skill` tool call in PreToolUse/PostToolUse).
2. Add `pi` as an `AgentKind`, with an adapter fed by a pi extension (`avadisabelle/ava-ceremonial-pi` is where Ava's pi extensions live).
3. Record background processes an agent starts (a `Bash` call with `run_in_background`, `nohup`, `&`, `systemctl --user`) as their own event.
4. In `hooks-interpreter`, add "skills loaded and whether they served" to the projection: a skill counts as served when a tool call after it follows its instructions.
5. Publish both packages and carry them to every host (`miadi-factory-delivery` skill).

## Questions, and who settles them
- Q1 (Jerry, through the mail thread with Sugi): which events should be captured, what he saw on his side that we did not, and what he would want to read in someone else's session. Do not build step 4's interpretation of his sessions before he answers.
- Q2 (Jerry): whether he shares the scores for Opus 18, Opus 21 and Ava 1, 2, 3. They come into `packages/ava8*` only if he does.
- Q3 (Sugi, for Jerry): the budget questions still open: dates, place, crew, number of haptic vests.
- Q4 (Jerry): the drum cue, on the first step or in the silence after. It stays his, without deadline.
