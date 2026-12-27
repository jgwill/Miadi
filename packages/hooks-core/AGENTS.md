# package `@miadi/hooks-core`

Local-first canonical event package for agent hooks and terminal observations. Exports `validateGitCommand` and the TypeScript port of the git command veto logic.

## How to Work Here

This package enforces git hygiene rules at the hook level — not at the agent level. The veto rules here are intentional constraints (forbid `git add .`, `git add -A`, `git commit -am`). Do not relax them without explicit discussion. When adding new validators, follow the existing pattern: pure function, typed verdict, exit code.

## Core Export

```ts
validateGitCommand(command: string): GitCommandVerdict
// { allowed: boolean; exitCode: 0 | 2 }
// Exit code 2 = GIT_COMMAND_VETO_EXIT_CODE
```

## Veto Rules (gitCommand.ts)

- `git add .` / `git add -A` / `git add --all` → vetoed
- `git commit -am` / `git commit --all` → vetoed
- Quoted commit messages are stripped before checking `-a` patterns — handles `-m "msg" -a` form

## Architecture Layers

- `hooks-core` — this package, local-first event + validation
- `tide-runtime` — tmux observation and approval harness (below)
- `hooks-gateway` — HTTP receiver + queue (future, above)

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Relaxing veto rules without rationale | These match the root AGENTS.md git discipline — change both together |
| New validators that shell out | Validators must be pure functions, no exec |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

### Design documents (in `docs/`, no longer shipped)
- `docs/event-taxonomy.md`: the full taxonomy with notes per native event, the Phase 0
  inventory sources (`/src/scripts/{claude,codex,gemini,hermes}_hooks`), the Hermes outliers,
  and the open question plan-event vs PDE-event. Grounded by
  `foundations/tide-runtime-tmuxai/`.
- `docs/observer-interpreter-role.md`: the interpreter role found live during a multi-agent
  Medicine-Wheel ceremony (2026-06-03); became `@miadi/hooks-interpreter`.
- `docs/distributed-event-architecture.md`: distributed direction, gateway strategy and Hookdeck fit
  (session plan `115ca9f3…` in `/src/_sessiondata`).
- `docs/runtime-responsibility-gateway.md`: why hooks-core belongs to the runtime
  responsibility / Hermes gateway endeavor.
- `MIGRATION_PLAN.md`, `rispecs/`: development plans, not shipped.

### Episodes and issues
- Episode 099: the plan-review contract (`miadi.*` plan-review events, `validatePlanReviewEvent`
  as the code form of the rispec JSON schema).
- Episode 128 (`2026-07-13-episode-128-gmtermux-cloudflare-r2-jerry-miette-plan-insight`), 0.5.0:
  a Miette producer finished its perspective minutes before the plan's PermissionRequest, and
  the background `&` worker kept the hook's descriptors, blocking the permission flow. That is
  where `derivePlanPermissionState`, `PERMISSION_NEUTRAL_EVENTS` and `SupervisedLaunch` come
  from. jgwill/Miadi#485, anchor jgwill/Miadi#484. The episode's archived `_codex_*` JSONL lines
  are `codexAdapter` conformance fixtures (`test/codexEp128.test.ts`).
- The Hermes routing mirrors the upgraded Hermes `lib.sh` (platform extraction +
  `hermes_write_session_index`), so the TS normalizer and the shell hooks stay aligned for
  dual-run.
- `github.repositories.pull_request.<action>` and `payload.heard` (0.6.3, jgwill/Miadi#1461): `src/github-events.ts`,
  `src/heard.ts`, `rispecs/events/04-a-seat-hears-its-ceremony.spec.md`.
- `miadi.shared-files.file.arrived` (0.6.4, jgwill/Miadi#1461): `src/shared-files.ts`, S9 of the same specification. The
  watcher is `scripts/ops/miadi-shared-files.mjs`.
- `mail.received` (0.6.1, jgwill/Miadi#1024): an arriving email as a service event, beside
  `review.created` (jgwill/Miadi#995). The watcher is `skills/miadi-factory-mail/scripts/mail_events.mjs`;
  the sender's authentication is jgwill/Miadi#1015.
- The git safety veto is the TypeScript port of the Miadi git command validator.
- Consumers: miadisabelle/gmtermux, `@miadi/plan-insight`, `@miadi/hermes-conductor`,
  `@miadi/hooks-interpreter`, `@miadi/hooks-gateway`.
