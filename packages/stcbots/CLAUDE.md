# @miadi/stcbots

GitHub automation layer for Structural Tension Charts — four reactive handles that record observations into STC fields from issue mentions, assignments, and commit messages.

## How to Work Here

Each bot handle maps to one STC field. When adding a new handler, register it under the correct handle and field — don't mix which handle writes to which field. Trigger logic (mention vs. assignment vs. commit) is shared; field routing is the differentiator.

## The Four Handles

| Handle | STC Field | Records |
|--------|-----------|---------|
| `@stcgoal` | `desired_outcome` | Goals and desired states |
| `@stcissue` | `current_reality` | Current reality and blockers |
| `@stcmastery` | KINSHIP.md patterns | Schema extraction, knowledge patterns |
| `@stckin` | KINSHIP.md relations | Relational accountability records |

## Triggers

- Issue mention: `@stcgoal <text>`
- Issue assignment: assign `@stcgoal` as assignee
- Commit message: include `@stcgoal` in commit body

## Key Decisions

- `HANDLERS.md` documents the handler contract — read before adding a new trigger type
- Bots write to STC ledger, not to arbitrary GitHub state
- `specs/` folder holds the rispec material for these bots

## Key Files

- `src/` — Handler implementations
- `HANDLERS.md` — Handler contract reference
- `specs/` — Related rispecs

## Pitfalls

| Mistake | Fix |
|---------|-----|
| One handle writing to another's STC field | Strict field routing per handle |
| Adding GitHub API calls not in `src/` | Keep GitHub integration in handler modules |
