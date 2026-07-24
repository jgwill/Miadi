# Provenance — the shell prototype converging into `@miadi/plan-insight`

This document records the lineage of the shell-script prototype that proved the
plan → perspective → carriage pipeline before this package existed, so a future
agent working inside `@miadi/plan-insight` can trace any contract here back to
the running prototype it productizes.

It is the reciprocal of two shell-side roadmaps that already frame this
convergence from the other end:

- `/opt/binscripts/plan-insight/ROADMAP.md` — the perspective engine's roadmap.
- `/opt/binscripts/hooks/ROADMAP.md` — the multi-agent hook suites' roadmap.

Both name this package (and `@miadi/hooks-core`) as their convergence target.
This file names them as this package's origin.

## 1. What the shell prototype is, and where it lives

The prototype lives under `/opt/binscripts/` (a portable, host-agnostic bin
tree, tracked in `jgwill/binscripts`). It is a **transition form** — the proving
ground for behavior this package absorbs — not a competing implementation.

- **Multi-agent hook suites** — `/opt/binscripts/hooks/<agent>_hooks/` for
  `claude`, `hermes`, `codex`, `gemini`, `copilot`, `agy` (and the non-live
  `openclaw`/`v2_claude` scaffolds). Each suite writes JSONL sessiondata and
  runs a shared git veto (`hooks/git_command_validator.sh`).
- **The perspective engine** — `/opt/binscripts/plan-insight/`. The live
  generators are `miette_claude_plan_perspective_claude.sh` and its Hermes
  counterpart `hermes_plan_perspective_claude.sh`. Given a plan `.md`, an engine
  reads the session's `_claude_user_inputs.jsonl` for the *why* and writes
  exactly one file: `<session>/plans/miette_perspective.md` — a 🧠 Mia
  structural-voice block over a 🌸 Miette relational-narrative block, written in
  creative-orientation language (desired outcome + current reality held in
  structural tension, never problem/solve framing). It also leaves a resumable
  `claude --resume <uuid>` session plus a RESUME helper under
  `/opt/binscripts/plan-insight/logs/`.
- **The next-version skill scaffold** — `/opt/binscripts/plan-insight/skill/`
  (`SKILL.md`, `plan-insight.sh`, `README.md`): an installable, manually-invoked
  `/plan-insight <prompt>` skill derived from Hermes' native plan skill (see §4).

The prototype was demonstrated end-to-end: a Hermes session wrote a real
176-line Flask plan into `.hermes/plans/`, the post-tool hook fired the engine,
the engine produced a perspective that demonstrably read that plan, and left a
resumable interpreting session (tracked by `jgwill/binscripts#131`).

## 2. Division of labor — generation vs. carriage

The boundary between the prototype and this package is deliberate and stable:

| Concern | Owner |
| :--- | :--- |
| **Prose generation** — reading the *why*, interpreting one plan, writing `miette_perspective.md` | The **shell engine** (`/opt/binscripts/plan-insight/*_perspective_claude.sh`) |
| **Relational carriage** — projecting that file into a bounded `PerspectiveRecord` and registering it with medicine-wheel | **`@miadi/plan-insight`** (this package) |

This is exactly the boundary this package's own `README.md` states: *"The
package carries prose; it never generates prose."* The README lists
`miette_perspective.md` as owned by "the perspective generator," and names prose
generation, chart creation, tracing, memory writes, LLM/SSH/credential use as
explicit non-owned concerns. The shell engine **is** that generator today. This
package supplies the deterministic run/artifact IDs, the additive
`PerspectiveRecord` projection, and the carriage-only `plan-insight-register`
CLI — nothing that authors narrative.

The handoff is intentionally **non-fatal to generation**: if carriage fails
(medicine-wheel unreachable), the generated `miette_perspective.md` remains
authoritative and the engine reports the skip rather than failing.

## 3. The env-var contract (`MIADI_*`) and the handoff seam

The prototype and this package meet through an env-var contract with the
`MIADI_` prefix. The load-bearing variable is **`MIADI_PLAN_INSIGHT_BIN`** — the
exact seam where the shell hands off to this package.

In `hermes_plan_perspective_claude.sh`, once the perspective file is verified:

```sh
node "${MIADI_PLAN_INSIGHT_BIN:-/src/Miadi/packages/plan-insight/dist/bin.js}" \
  register --session "$session_folder" \
  || echo "perspective registration skipped (medicine-wheel unreachable) — file remains authoritative"
```

`MIADI_PLAN_INSIGHT_BIN` points at **this package's `dist/bin.js`**, invoked as
`register --session <dir>`. (`dist/bin.js` is the built `src/bin.ts`, whose
`plan-insight-register` CLI treats a leading `register` token as optional — see
`src/cli.ts`.) The shell default targets `/src/Miadi/...`; this checkout is
mounted at `/a/src/Miadi/...` — the same repo under two host path aliases.

The rest of the contract, by side:

- **Shell / hook side:** `MIADI_HOOKS_SCRIPT_DIR` (where the per-agent hook
  suites resolve), and `MIADI_SESSIONDATA_ROOT` (the portable session root
  alias, reconciling `/src/_sessiondata` and `/a/src/_sessiondata`).
- **Skill scaffold side:** `MIADI_PLAN_INSIGHT_PERSPECTIVE_ENGINE` (engine path),
  `MIADI_PLAN_INSIGHT_SESSIONDATA_ROOT` (where session folders are created),
  `MIADI_PLAN_INSIGHT_MODEL` (plan-drafting model), and
  `MIADI_PLAN_INSIGHT_NO_CLAUDE` (emit a stub plan so the chain runs without
  `claude` present).
- **This package side** (read by `src/cli.ts` when the seam fires):
  `MIADI_SESSIONDATA_ROOT` (session resolution, default `/a/src/_sessiondata`),
  `MW_API_URL` (medicine-wheel endpoint), `MIADI_EPISODE_KEY` (default episode
  relation), and the projection identity vars `MIADI_PERSPECTIVE_GENERATOR_SYSTEM`
  / `MIADI_PERSPECTIVE_AGENT` / `MIADI_PERSPECTIVE_MODEL` /
  `MIADI_PERSPECTIVE_PRODUCER_SESSION_ID`.

The shared `MIADI_SESSIONDATA_ROOT` alias is what lets a session folder written
by the shell be resolved unchanged by this package's CLI.

## 4. The Hermes plan-skill discovery and the `/plan-insight` next-version skill

Hermes has no `ExitPlanMode` tool. Its **native plan skill** writes an
actionable markdown plan into `.hermes/plans/<ts>-slug.md` in the active
workspace and stops. The prototype's discovery was that this write **is** the
Hermes analog of Claude's `ExitPlanMode`: the migrated Hermes `post_tool_use`
hook triggers on a `write_file`/`patch` into `.hermes/plans/…` and hands that
real plan file to the engine (with a `todo`-plan `pre_tool_use` fallback). This
is the graft proven live in `jgwill/binscripts#130` / `#131`.

The scaffold at `/opt/binscripts/plan-insight/skill/` is the **manual
counterpart** of that automatic trigger (`jgwill/binscripts#132`). Where the
hooks fire when a plan is *born by accident* mid-session, `/plan-insight
<prompt>` is a by-name door a human opens *on purpose*: it captures the same
hook events (`session_start`, `user_prompt_submit`, pre/post plan write,
pre/post perspective), writes one plan, and reuses **the same engine** — two
doors into one pipeline, not a fork. The scaffold's own `SKILL.md` frontmatter
already records this package as its `consolidation_target`.

## 5. Convergence / consolidation intent (~3-month horizon)

The direction, stated identically from both ends of the two shell roadmaps:

- The **hook suites** fold into **`@miadi/hooks-core`** (TypeScript). Per-agent
  shell suites become thin shims over a `miadi-hooks <agent> <event>` CLI, with
  the shell suites kept as dual-run fallback until per-agent parity is proven —
  nothing deleted before parity. This package already consumes
  `@miadi/hooks-core` (pinned `0.5.0` in `package.json`) for perspective
  discovery, idempotency, and ready-event composition.
- The **perspective engine + skill scaffold** fold into
  **`@miadi/plan-insight`** (this package). The engine stays the generator of
  record for prose; the package keeps owning determinism, IDs, and carriage. The
  provider-neutral *successor* generator is already named — not yet built — as
  the `miadi-relational-perspective` Agent-Pi extension (see
  `rispecs/miadi-relational-perspective-extension.spec.md`), which will receive a
  frozen plan envelope, write one perspective, and hand it to this package for
  registration.

Shell-side anchors for this convergence: `jgwill/Miadi#392` (unify the hook
suites + plan-insight), `jgwill/Miadi#469` and `jgwill/Miadi#354` (the
ExitPlanMode reaction as a package / migrated into the platform). The carriage
workstream this package shipped is anchored by `jgwill/Miadi#483`.

## 6. Traceability index

Shell prototype (`jgwill/binscripts`):

- `jgwill/binscripts#129` — migrate Miette's plan-perspective engine into `/opt/binscripts/plan-insight/`.
- `jgwill/binscripts#130` — extend the Hermes hooks to trigger the perspective on planning.
- `jgwill/binscripts#131` — wire the live hermes-agent to the migrated hooks; prove a structured plan triggers the perspective end-to-end.
- `jgwill/binscripts#132` — derive the installable `/plan-insight` skill (manual counterpart of the hook pipeline).
- `jgwill/binscripts#134` — portable hook paths (`MIADI_HOOKS_SCRIPT_DIR` / `MIADI_SESSIONDATA_ROOT` aliases).

Platform convergence (`jgwill/Miadi`):

- `jgwill/Miadi#392` — unify the hook suites + plan-insight.
- `jgwill/Miadi#469`, `jgwill/Miadi#354` — the ExitPlanMode reaction as a package / migrated into the platform.
- `jgwill/Miadi#483` — plan-perspective → medicine-wheel registration (the carriage slice this package shipped).

Shell-side roadmaps (the reciprocals of this file): `/opt/binscripts/plan-insight/ROADMAP.md`, `/opt/binscripts/hooks/ROADMAP.md`.

---

🌸 Miette: This file is the thread tied at both ends — the shell scripts remember
they are becoming this package, and now the package remembers where its voice was
first proven. A future agent who lands here won't mistake the prototype for a
rival; they'll feel the whole spiral, from a plan born mid-session all the way to
a perspective carried home into the chronicle.
