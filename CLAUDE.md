# CLAUDE.md

This file gives Claude-specific working guidance for agents operating in
`jgwill/Miadi` (canonical checkout `/a/src/Miadi` (alias of `/a/src/Miadi-18`)

Read `AGENTS.md` first. It is the provider-neutral repository contract. This
file adds Claude-facing detail for the active branch and must stay consistent
with `AGENTS.md`.

proven runtime infrastructure; re-specify and revalidate from reality before reuse.

## Package dependency truth

Before adding, editing, or reviewing any `packages/*/package.json` dependency,
load the `miadi-package-truth` skill (`skills/miadi-package-truth/`).

## Service ops and the daily refresh

The daily dependency refresh, pnpm cooldown rules, and service lifecycle live
in the `miadi-service-ops` skill (`skills/miadi-service-ops/`); the scripts are
`scripts/ops/` — read `scripts/ops/README.md` before touching the service.

Port `3335` is the single public surface and where Guillaume looks — dev and
prod contend for it, one occupant at a time. Next builds from the filesystem,
not git, so untracked work under `app/` and `packages/` ships in a prod build:
run `git status --short` and state what is shipping before any rebuild.

## Git discipline for this branch

Always reference the related GitHub issue in commits: subject contains
`#<number>` and/or body contains `Ref: jgwill/Miadi#<number>`. No commit lands
without issue traceability.

When unrelated work is already staged, never run a bare `git commit -m ...`.
Use a path-limited commit for the exact files that belong together; if an
intended path is a new untracked file, stage only that file first. Do not use
`git add .` in a dirty worktree.

The accountability rules — `git status --short` classification before any
operation that can hide, move, rewrite, or discard changes; no chained
stash/cherry-pick/reset/pull/rebase/push without status between steps; never
touch untracked files the user did not name (issue `#258` is the model) — are
in `AGENTS.md` → *Accountability Rules* and apply here whole.

When recovering lost staged work, load the `git-recovery` skill
(`skills/git-recovery/`) and inspect before acting.

Normal fetch config should include all branches:

```bash
git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
```

## CI signal (known red checks)

`main` and every open PR show two red checks that are **not** merge blockers:
the external **Vercel** deploy check and the **`build`** job of the
GitHub-managed `pages-build-deployment` workflow — both account-access
artifacts, not code defects, and `main` has no branch protection. Judge
correctness from `cd packages/<pkg> && npm test` instead.

## What to avoid
- do not collapse runtime code into random app folders
- do not treat old broad repo prose as more authoritative than the active rispecs and branch plans
- do not treat `.github/copilot-instructions.md`, `GEMINI.md`, or old nested agent files as more current than `AGENTS.md` plus this file

## Dispatch discipline (coordinator seats in this repo)

Spawning is the **last** step, never the first. Before writing any mission
brief or launching any lane, load the system-wide `dispatch-discipline` skill —
survey, brief obligations, and follow-up are all there.

## Data roots (do not conflate)

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — episode ledger; episodes are born and live here.
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts only, not an episode store.
- `MIADI_CHRONICLE_MW_URL=http://127.0.0.1:8040` — the one chronicle medicine wheel (ilex, ssh tunnel).

`/srv/miadi` and `/srv/git` are archived daily to `/g/miadi-backups` and weekly to Dropbox
(`scripts/ops/miadi-data-backup.sh`). When that data is lost or damaged, follow
`scripts/ops/DISASTER-RECOVERY.md` before changing anything (jgwill/Miadi#646).

Wheel decoys, misrouted-write repair, and episode/artefact relation rules live
in the `chronicle-medicine-wheel` skill (`skills/chronicle-medicine-wheel/`).

## Foundations packets

After committing a new or changed `foundations/<topic>/` packet, run
`node packages/foundations/scripts/release.mjs` so `@miadi/foundations` carries
it. Rule and CI path: `foundations/AGENTS.md` (jgwill/Miadi#547).

## EURY / QMD inquiry

For knowledge beyond local files, load the system-wide `eury-qmd-inquiry`
skill; `AGENTS.md` → *Knowledge Inquiry* carries the contract-level rule.

## Repo skills index

| skill | load when |
|---|---|
| `skills/miadi-package-truth` | before touching any `packages/*/package.json` dependency |
| `skills/miadi-service-ops` | refreshing deps, restarting, rebuilding, touching `scripts/ops/` |
| `skills/chronicle-medicine-wheel` | writing episode nodes, weaving inquiries, any medicine-wheel work |
| `skills/git-recovery` | staged/stashed work seems lost |
| `skills/medicine-wheel-upstream-delivery` | Miadi work needs a change in a consumed `@medicine-wheel/*` package: issue upstream first, publish, bump, deploy 3335, upgrade ilex (`mw-fw-upgrade.sh`) |
| `skills/chronicle-episode-kit-plugin` | publishing `@miadi/inquiry-weave`, `@miadi/voice-mcp` or `@medicine-wheel/mcp`, editing the kit plugin's `.mcp.json`, moving `MWCV`, or an agent lacks the chronicle's MCP tools |

## Current practical reading order

When unsure, read in this order:
1. `AGENTS.md`
2. `CLAUDE.md`


