# @miadi/hooks-core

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

## Docs

- `docs/event-taxonomy.md` — canonical event set; how each harness emits it
- `docs/observer-interpreter-role.md` — downstream consumer role spec
- `docs/distributed-event-architecture.md` — distributed direction and Hookdeck fit

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Relaxing veto rules without rationale | These match root CLAUDE.md git discipline — change both together |
| New validators that shell out | Validators must be pure functions, no exec |
