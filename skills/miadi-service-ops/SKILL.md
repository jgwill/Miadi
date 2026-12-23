---
name: miadi-service-ops
description: Miadi service lifecycle and daily dependency delivery. Use when refreshing @miadi/*, @medicine-wheel/* or mia-co dependencies, restarting or rebuilding the Miadi service, switching dev/prod mode, touching anything under scripts/ops/, hitting pnpm minimumReleaseAge cooldown errors, or working with port 3335. Triggers on "miadi-refresh", "restart the service", "prod rebuild", "dependency refresh", "pnpm cooldown", "minimumReleaseAgeExclude", "backup", "restore /srv/miadi", "disaster recovery", "watchdog", "the site restarted".
---

# Miadi service ops — daily refresh, cooldown rules, port 3335

Extracted whole from `CLAUDE.md` (the daily-refresh / scripts-ops / pnpm-cooldown
block) on 2026-08-03. `scripts/ops/README.md` is the fuller operational reference —
read it before touching the service.

## Daily dependency refresh and the service (`scripts/ops/`)

Other teams publish `mia-co`, `@medicine-wheel/*` and `@miadi/*` on their own
cadence. Absorbing a delivery is one command:

```bash
./scripts/ops/miadi-refresh.sh            # newest within existing ranges
./scripts/ops/miadi-refresh.sh --latest   # jump ranges
```

It updates the first-party scopes, installs, builds only if the mode is `prod`,
then restarts and health-checks. It builds **before** stopping anything, so a
failed build costs no downtime.

:3335 is one of the places a release has to reach. `scripts/ops/miadi-delivery.sh` runs this
refresh along with the others (kit pins, global CLIs, the ilex wheel, the tide daemon, apt), and
`miadi-delivery.timer` runs it daily: `miadi-factory-delivery`.

## The pnpm cooldown rule

**Do not hand-pin versions into `minimumReleaseAgeExclude`.** pnpm 11 enables
supply-chain protection by default (`minimumReleaseAge=1440` — nothing in this
repo sets it), which rejects packages published in the last 24 h.
`pnpm-workspace.yaml` excludes the scopes we author *by pattern* — `mia-co`,
`@medicine-wheel/*`, `@miadi/*` — so fresh first-party publishes install
immediately. Adding a `name@version` entry recreates the daily churn those globs
removed. Third-party packages keep the full cooldown; they get no exceptions.

## Where service control lives

Service control lives in `scripts/ops/` (installer, mode switch, refresh,
restarts) — the canonical home, migrated from `/a/src/gaia/linux_migration/`,
whose copies are frozen provenance and must not be edited or driven from. New
installs target the `/etc/miadi` prefix rather than the personal `/etc/jgwill`
drawer; `miadi-paths.sh` falls back to the legacy layout so a host mid-cutover
keeps working. Read `scripts/ops/README.md` before touching the service.

Entry points (full table and rationale in that README): `miadi-refresh.sh`
(daily entry point), `miadi-quick-restart.sh`, `miadi-mode.sh` (dev/prod),
`miadi-prod-rebuild.sh` (legacy full deploy), `miadi-fresh-restart.sh`
(nuclear), `miadi-autostart.sh` (one-time installer), `miadi-paths.sh`
(prefix resolver), `miadi-watchdog.sh` (restarts :3335 when it is down, not when it
is slow; installed by a person with `miadi-watchdog-install.sh`), `miadi-data-backup.sh` (daily `/g` and weekly Dropbox archives of
`/srv/miadi` and `/srv/git`; restore runbook `scripts/ops/DISASTER-RECOVERY.md`).

## Port 3335 — the single public surface

Port `3335` is the single public surface and where Guillaume looks — dev and
prod contend for it, one occupant at a time. Next builds from the filesystem,
not git, so untracked work under `app/` and `packages/` ships in a prod build:
run `git status --short` and state what is shipping before any rebuild.
