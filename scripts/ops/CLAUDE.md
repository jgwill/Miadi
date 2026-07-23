# CLAUDE.md — `scripts/ops/`

Service lifecycle and daily-delivery scripts. Read `README.md` here before
changing anything in this directory.

## Rules for this directory

1. **This is the source of truth.** The copies in `/a/src/gaia/linux_migration/`
   are frozen provenance. Never edit them, never point a runbook at them, never
   delete them.

2. **Never reintroduce per-version pins in `minimumReleaseAgeExclude`.** The
   workspace excludes first-party scopes by pattern (`mia-co`,
   `@medicine-wheel/*`, `@miadi/*`). Adding `name@version` entries recreates the
   daily-churn defect this layer was built to end. A genuinely new first-party
   scope gets a glob; a third-party package gets the full 24 h cooldown and no
   exception.

3. **Build before you flip.** Never stop the server or set the mode flag ahead of
   a successful build. `miadi-refresh.sh` encodes this;
   `miadi-prod-rebuild.sh` predates it and does not.

4. **Resolve paths via `miadi-paths.sh`.** Do not hardcode `/etc/miadi` or
   `/etc/jgwill` in a new script — source the helper so both pre- and
   post-cutover hosts work.

5. **Check what is live before rebuilding.** Next builds from the filesystem, so
   untracked work under `app/` and `packages/` ships in a prod build. Run
   `git status --short` and say what is being shipped.

## Ports and identity

Port `3335` is the single public surface (ngrok `heartily-optimum-bobcat`,
tailnet `svc:miadi`). Dev and prod contend for it — one occupant at a time.
`3335` is where Guillaume looks; verifying on any other port proves nothing.
