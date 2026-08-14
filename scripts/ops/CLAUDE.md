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

   Paid for on 2026-07-29: a seat rebuilt with raw `pnpm build` and
   `systemctl --user restart`, never ran this check, and shipped **15 untracked
   paths** under `app/` and `packages/` — `app/drop/`, `app/img/`,
   `packages/asterion/`, `packages/miette-echo/`, `packages/qlcli/` among them.
   The build succeeded and nothing broke, which is exactly why it went unnoticed.
   Run the check and **name the paths out loud**, or you are deploying work
   nobody chose to deploy.

6. **Use `miadi-refresh.sh`. Do not hand-roll `pnpm build` + `systemctl restart`.**
   The same 2026-07-29 rebuild bypassed this whole directory because the seat
   never looked for it. The scripts here encode build-before-flip, health
   waiting, and mode awareness; a hand-rolled pair encodes none of it and reads
   as equivalent right up to the moment it isn't.

7. **A rebuild is now security-relevant. Verify the gate afterward.**
   `lib/api-gate.ts` requires a token on `app/api/tide/*`, `app/api/stc/*` and
   the two voice write routes when the request's `Host` is not loopback. It
   exists because those routes were verified answering `200` from the open
   internet, unauthenticated, through the ngrok tunnel on 2026-07-29 —
   publishing workspace labels, pane `cwd` paths and every `agent_status`.
   After any rebuild or restart, run:

   ```bash
   scripts/verify-api-gate.sh          # 27 checks; must report FAIL=0
   ```

   The tokens are `MIADI_API_TOKEN_READER` and `MIADI_API_TOKEN_WRITER` in `.env`
   (names, not values, in `.env.example`), resolved through `lib/api-tokens.ts` —
   the only two the portal reads, plus `NEXT_PUBLIC_MIADI_API_TOKEN_READER`,
   which is shipped to browsers and must never open a gated route. Loopback callers need none — the
   Cockpit page, `.github-hooks/*` and `scripts/stc-triage-key.sh` all reach the
   portal over localhost and must keep working. **If a legitimate local caller
   starts getting 401, that is as serious as a bypass.**

8. **This host has not had the `/etc/jgwill` → `/etc/miadi` cutover.** Verified
   2026-07-29: `/etc/miadi` does not exist, and `miadi-paths.sh` correctly falls
   back — `MIADI_ETC=/etc/jgwill`, `MIADI_SERVER_SCRIPT=/etc/jgwill/miadi-server.sh`
   (dated 2026-06-11), `MIADI_MODE_FILE=/etc/jgwill/miadi/mode` (currently
   `prod`). The live launcher therefore **predates the generator in
   `miadi-autostart.sh`** and is not byte-identical to what it would write. A
   copy is frozen at `scripts/ops/etc/miadi-server.legacy-jgwill-260611.sh` so
   the last file living outside this repository is recoverable from inside it.
   Diff generated against live before assuming the cutover is safe.

9. **Publishing a package is `pnpm publish`, never `npm publish`.**
   `guard-workspace-publish.mjs` is wired into `prepublishOnly` of every
   workspace-protocol package and aborts the npm path; run
   `node scripts/ops/verify-published-deps.mjs` after any publish round to
   confirm the registry copy is clean. Paid for on 2026-08-14:
   `@miadi/voice-mcp@0.3.3` went out with raw `workspace:*` and broke
   `npm i -g` for four packages. Rule and history: `packages/CLAUDE.md` →
   *Publishing*.

## Ports and identity

Port `3335` is the single public surface (ngrok `heartily-optimum-bobcat`,
tailnet `svc:miadi`). Dev and prod contend for it — one occupant at a time.
`3335` is where Guillaume looks; verifying on any other port proves nothing.
