# DRAFT COMMENT — miadisabelle/chronicle-sessions#36 — for a human to send

**Classification: enhancement.** A specification-and-reproduction handoff with its boundaries stated up front — explicitly *not* authorization to close Herdr sessions, push the 64-commit fork seed, or merge upstream. Those boundaries are honoured here.

**Three things in it do not hold on gaia**, checked rather than assumed. None is a defect in the work; all three are the cost of a fork on another machine, and each one would surface as confusion at reproduction time.

| named in #36 | on gaia | consequence |
|---|---|---|
| episode `2026-07-22-episode-294-motion-into-chronicle-dance-capture-lineage` | **absent.** ep294 here is `2026-07-23-episode-294-plan-f3-to-relational-development-pipeline` | the `closure/` package would land in a directory that does not exist. Two different titles under one number — either the chronicles diverged or 294 was renamed on one side |
| the 96.3s 720p30 **Manim** film | `manim` **not installed** — `ModuleNotFoundError` | the film cannot be re-rendered here at all |
| skill `william-short-animation-pre-production` | **not found** under `~/.claude` or `~/.agents` | the pre-production step has no local form |

The session folder `883bc212-…` **is** present in the checkout, so the source of truth travels fine. It is the *toolchain* that does not.

**This is the same shape as `jgwill/Miadi#560`**, where `@miadi/ava8*` exists as a package and is reachable from no working tree. Held as `chart_1785178304228`: *the means in hand, not merely packaged* — and reachability is proven by running something and reading its output, on the machine where the film is made.

**On specification packet A — the operator field.** It asks for a plugin edge `miadi_operator_field` without enlarging Hermes core, which is the right instinct. Two things worth carrying into it, measured on the running system today:

- The `miadi` Hermes plugin's `miadi_herdr_route` already shells out to the herdr CLI. **Every herdr route on the portal is currently dead** — `spawn herdr ENOENT`, because `herdr` is not on the server's `PATH`. Fix with `TIDE_HERDR_BIN`, **never** by broadening `PATH`: that arms the ungated spawn route in `jgwill/Miadi#564`, closed by PR #565 but not yet merged.
- The same read-only operator field is specified from the other side by `jgwill/Miadi#470` and its five children, `#472` being a read-only Herdr adapter. Not duplication — a deliberate fork with its own clock — but worth cross-referencing so neither re-derives the other's findings. From `Etuaptmumk-RSM#251`: Waldo et al. (1994), three pieces missing, not two — the third is a per-method contract expressing partial failure.

**Most useful next move:** state which chronicle's ep294 the `closure/` package targets, and whether reproduction is expected to work on gaia at all or only on eury. That single answer decides whether Manim and the animation skill need to travel, or whether this stays a one-machine capability by design.
