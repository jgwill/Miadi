# `@miadi/hooks-core` — Multi-Agent Hook Migration Plan

> Status: **DRAFT for revision** · Authored 2026-06-02 · Mia 🧠 & Miette 🌸
> Tracking issue: `jgwill/Miadi#392`
> Parent issues: `jgwill/Miadi#349` (provider-native extension surface matrix),
> `jgwill/Miadi#354` (plan-insight reaction migration), `jgwill/Miadi#390` (plan-insight hardening),
> `jgwill/src#319` (hook refinement)

## 🌅 East — Context (Current Reality)

Five agent hook suites live in `/a/src/scripts/` (canonical `/src/scripts/`) and capture
lifecycle events into `/src/_sessiondata/<session_id>/`:

| Agent   | Hook dir          | Config dialect       | Shared lib | Key entry           |
|---------|-------------------|----------------------|------------|---------------------|
| Claude  | `claude_hooks/`   | `settings.json` hooks| (inline)   | `pre_tool_use_hook.sh` |
| Codex   | `codex_hooks/`    | `hooks.json`         | `lib.sh`   | `pre_tool_use_hook.sh` |
| Gemini  | `gemini_hooks/`   | `hooks.json`         | `lib.sh`   | `before_tool_hook.sh`  |
| Hermes  | `hermes_hooks/`   | `config.yaml`        | `lib.sh`   | `pre_tool_use_hook.sh` |
| Copilot | `copilot_hooks/`  | `hooks.json`         | `lib.sh`   | `pre_tool_use_hook.sh` |

Shared invariants:
- `git_command_validator.sh` is the **single source of truth** for forbidden git patterns
  (`add -A/./--all`, `commit -a/-am/--all`). All suites delegate to it.
- Every hook stamps `captured_at` / `captured_by` and appends JSONL to the session folder.
- Legacy **plan-insight reaction**: `claude_hooks/pre_tool_use_hook.sh` intercepts `ExitPlanMode`,
  saves the plan, then async-launches
  `/src/miette/claude-plan-insights/miette_claude_plan_perspective_claude.sh`
  (full Claude session → Mia summary + Miette narrative + STC chart + Langfuse trace).

Already partially landed in Miadi (issue #354): `lib/plan-insight/`
(`generatePerspective.ts`, `readSessionContext.ts`, `types.ts`) + planned API route
`app/api/session/plan-insight/route.ts`.

## 🎯 Desired State

A single Miadi-resident package `@miadi/hooks-core` is the **canonical home** for all
cross-agent hook logic. Per-agent suites become thin adapters that delegate to the core.
`/a/src/scripts/*_hooks/` stays in place untouched, running in **dual-run/fallback** mode
until the platform path is validated, then configs flip to the package.

```
agent lifecycle event (any of 5 agents)
  → thin bash shim  (settings.json / hooks.json / config.yaml unchanged shape)
      → miadi-hooks <agent> <event>   (node CLI from @miadi/hooks-core)
          → normalize payload → validate (git) → write JSONL sessiondata
          → on ExitPlanMode: POST /api/session/plan-insight  (existing route)
```

## 🔥 South — Architecture & Consent

### Package layout (matches `@miadi/tide` conventions: TS/ESM, `main: ./src/index.ts`, `node --test`)

```
packages/hooks-core/
  package.json              # "@miadi/hooks-core", type:module, bin: miadi-hooks
  tsconfig.test.json
  README.md  AGENTS.md  MIGRATION_PLAN.md (this file)
  src/
    index.ts               # public barrel
    events.ts              # canonical cross-agent event taxonomy + per-agent name map
    payload.ts             # stdin read, JSON validate, captured_at/captured_by stamping
    sessiondata.ts         # session dir resolution + JSONL append (ports lib.sh helpers)
    validators/
      gitCommand.ts        # TS port of git_command_validator.sh (parity-tested)
    plan-insight/          # re-export / fold-in of lib/plan-insight (single owner)
    adapters/
      types.ts             # AgentAdapter interface
      claude.ts codex.ts gemini.ts hermes.ts copilot.ts
    cli.ts                 # `miadi-hooks <agent> <event>` dispatcher
  templates/               # generated config templates per agent (settings.json/hooks.json/config.yaml)
  shims/                   # generated thin bash wrappers (bridge mode)
  test/                    # node --test; includes git-validator parity fixtures
```

### Key design decisions

1. **TS core + node CLI, bash shims as bridge.** Target end-state: one Node dispatcher
   (`miadi-hooks claude pre_tool_use`) reading stdin. During migration, existing bash
   hooks `source` a vendored lib or call the shared validator from the package path —
   no behavioral change, gradual cutover.
2. **`gitCommand.ts` becomes the new single source of truth**; the existing
   `git_command_validator.sh` is kept and made to delegate (or kept identical with a
   parity test asserting byte-for-byte rule equivalence) so neither copy drifts.
3. **plan-insight has one owner.** `lib/plan-insight/` is moved/aliased under
   `src/plan-insight/` (or re-exported) so #354 work is absorbed, not duplicated.
4. **Source-agnostic payloads.** Canonical event schema carries `source_agent`, enabling
   codex/gemini/hermes/copilot plan-insight parity later (currently claude-only).
5. **Nothing deleted in `/a/src/scripts`.** Dual-run with `MIADI_HOOKS_CORE=1` flag.

## 🌊 West — Action Steps (resolving the tension toward desired state)

- **Phase 0 — Inventory & taxonomy.** Build the cross-agent event matrix (feeds #349):
  map each agent's native event names → canonical taxonomy. Diff the 4 `lib.sh` files to
  extract the shared helper surface.
- **Phase 1 — Scaffold.** Create `packages/hooks-core` with package.json/tsconfig/README,
  register in `pnpm-workspace.yaml`. Port `git_command_validator.sh` → `validators/gitCommand.ts`
  with parity tests against the existing bash rules.
- **Phase 2 — Core runtime.** Implement `payload.ts` + `sessiondata.ts` from the shared
  `lib.sh` helpers (read/normalize/stamp/append-JSONL). `node --test` coverage.
- **Phase 3 — Adapters + CLI.** Implement `adapters/*` + `cli.ts` dispatcher; generate
  `templates/` (per-agent config) and `shims/` (bridge bash wrappers).
- **Phase 4 — Fold in plan-insight.** Absorb `lib/plan-insight`; wire `ExitPlanMode`
  adapter to the existing `app/api/session/plan-insight` route (#354/#390).
- **Phase 5 — Dual-run validation → cutover.** Run package path alongside legacy scripts
  behind `MIADI_HOOKS_CORE`. Validate JSONL/STC/Langfuse parity per agent, then flip
  configs to point at the package. Legacy scripts remain as fallback.

## ❄️ North — Reflection / Open Questions for Revision

- **Bash-bridge vs full TS rewrite cadence** — confirm Phase 1→3 ordering acceptable.
- **Where does the shared validator's truth live** — TS-primary with bash delegating, or
  keep both with a parity gate? (Plan assumes parity gate first, TS-primary later.)
- **Hermes** uses `config.yaml` with distinct event names (`pre_llm_call`, `agent:start`) —
  needs explicit taxonomy mapping; confirm hermes stays in scope for v1.
- **Package vs `app/` placement** for plan-insight — keep service logic in package, keep
  Next.js route in `app/api/`. Confirm.

## Related

- `jgwill/Miadi#349`, `#354`, `#390`, `#363` (`app/api/session/AGENTS.md`)
- `jgwill/src#319` (hook refinement)
- Existing doc: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/MIGRATION-PLAN-INSIGHT.md`
- Source suites: `/a/src/scripts/{claude,codex,gemini,hermes,copilot}_hooks/`
- Legacy plan-insight: `/src/miette/claude-plan-insights/`
