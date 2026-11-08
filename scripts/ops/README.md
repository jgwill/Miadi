# Miadi Ops — service lifecycle & daily delivery

Canonical, versioned home for the scripts that install, refresh, and run the
Miadi service. These were previously driven out of `/a/src/gaia/linux_migration/`;
those copies are now frozen provenance. **Make changes here.**

| Script | Purpose | Builds? | Downtime |
|---|---|---|---|
| `miadi-delivery.sh` | **Daily entry point** (`miadi-delivery.timer`, 05:30). Carries every first-party release to :3335 (through `miadi-refresh.sh`), the kit plugins' MCP pins, global CLIs on gaia and ilex, the ilex wheel, the tide daemon and gaia's apt debs, and writes what needs a decision to `~/.local/state/miadi-delivery/held.md` and jgwill/Miadi#724. Skill: `miadi-factory-delivery` | prod: through refresh | none until build succeeds |
| `miadi-refresh.sh` | :3335 only. Update first-party deps → install → build (if prod) → restart → health check | mode-aware | none until build succeeds |
| `miadi-quick-restart.sh` | Restart in current mode | ✗ | seconds |
| `miadi-mode.sh` | Show or switch mode (`dev`/`prod`) | prod only | dev: seconds |
| `miadi-prod-rebuild.sh` | Legacy full deploy: stop → prod → build → start | ✓ | 3–5 min |
| `miadi-fresh-restart.sh` | Nuclear: wipe `.next` + `node_modules`, reinstall, restart | ✗ | minutes |
| `miadi-autostart.sh` | One-time installer: config, launcher, systemd units, ngrok, tailscale | — | — |
| `miadi-paths.sh` | Sourced helper resolving the install prefix | — | — |
| `miadi-redis-migrate.sh` | Copy a Redis keyspace into the local `miadi-redis` (SCAN → DUMP+PTTL → RESTORE REPLACE) | ✗ | none |
| `miadi-redis-parity-check.mjs` | Prove the local gateway answers `@upstash/redis` identically to Upstash | ✗ | none |
| `miadi-redis-tailscale-autostart.sh` | Publish the Redis gateway as `svc:red` on the tailnet; refuses to advertise an unlocked store | ✗ | none |
| `miadi-tunnel.sh` | For a host that runs none of the services (hu): ssh tunnels put gaia's Redis (6335, 6336) and ilex's chronicle wheel (8040) on its loopback; `check` proves the far end answers, `install` enables `miadi-tunnel@gaia` and `miadi-tunnel@ilex` as user units | ✗ | none |
| `guard-workspace-publish.mjs` | `prepublishOnly` guard — aborts `npm publish` of a manifest still holding `workspace:` ranges | — | — |
| `verify-published-deps.mjs` | Audits the **registry**: any published manifest with `workspace:` ranges or a pin that does not exist | — | — |
| `miadi-doctor.mjs` | Security preflight: credential length/separation, `NEXT_PUBLIC_*` leaks, loopback bind, private stores outside view roots, env file modes, and the review annotator the service resolves (`plannotator-tui` with `--occurrence`, WARN otherwise). Names and lengths only, never values; exit 1 on FAIL (jgwill/Miadi#665) | ✗ | none |
| `miadi-data-backup.sh` | Archive `/srv/miadi` + `/srv/git` into `/g/miadi-backups` daily and Dropbox weekly; `status`, `verify`, `restore`. Restore runbook: [`DISASTER-RECOVERY.md`](DISASTER-RECOVERY.md) (jgwill/Miadi#646) | ✗ | none |

## Publishing a package (the other direction of delivery)

`miadi-refresh.sh` absorbs what other teams publish. These two protect what
*we* publish:

```bash
cd packages/<pkg> && pnpm publish --access public --no-git-checks
node scripts/ops/verify-published-deps.mjs
```

`pnpm publish` rewrites `workspace:*` into the sibling's real version; `npm publish`
ships the literal string and every consumer dies on `EUNSUPPORTEDPROTOCOL`. The guard
makes that mistake impossible by hand; the verifier catches one already on the registry.
Full rule and history: `packages/AGENTS.md` → *Publishing*.

## The daily refresh

Other teams publish `mia-co`, `@medicine-wheel/*` and `@miadi/*` on their own
cadence. One command absorbs a delivery:

```bash
./miadi-refresh.sh              # newest within existing ranges
./miadi-refresh.sh --latest     # jump ranges (new minors/majors)
./miadi-refresh.sh --no-restart # update + build only
```

### Why this stopped hurting

pnpm 11 enables supply-chain protection by default: `minimumReleaseAge=1440`
rejects any package published less than 24 h ago. Every fresh first-party
publish tripped it, and the workaround was to hand-pin an exact `name@version`
into `minimumReleaseAgeExclude` and commit — visible as a near-daily `chore(deps)`
in the log.

`pnpm-workspace.yaml` now excludes the scopes we author **by pattern**:

```yaml
minimumReleaseAgeExclude:
  - mia-co
  - '@medicine-wheel/*'
  - '@miadi/*'
```

Three lines, never edited again. The cooldown still guards all ~1600
third-party dependencies — it only ever added friction, never protection, on
packages we publish ourselves. This also retires the `.npmrc` backup/restore
dance in `scripts/mia-co-upgrade.sh`, which only covered `mia-co`.

**Never reintroduce a per-version pin.** If a new first-party scope appears, add
the scope glob — not a version.

## Guarded flip (why `miadi-refresh.sh` over `miadi-prod-rebuild.sh`)

`miadi-prod-rebuild.sh` stops the server and sets the mode flag to `prod`
*before* building, then exits on build failure — stranding a stopped server in
prod mode with no `.next/BUILD_ID`, which the launcher refuses to start. That is
an outage requiring a human.

`miadi-refresh.sh` builds **first**, while the current server keeps serving, and
only restarts once `.next/BUILD_ID` exists. A failed build costs nothing.

## Install prefix: `/etc/miadi`

New installs target `/etc/miadi/` — product-scoped and portable, instead of the
personal `/etc/jgwill/` drawer that also holds unrelated personal secrets.

| What | Path |
|---|---|
| Mode flag | `/etc/miadi/mode` |
| Launcher | `/etc/miadi/miadi-server.sh` |
| ngrok authtoken | `/etc/miadi/ngrok/<tunnel>/ngrok.yml` (mode 600) |
| systemd units | `~/.config/systemd/user/{miadi-server,ngrok-miadi,tailscale-svc-miadi}.service` |
| PID / log | `/tmp/miadi-server.pid` · `/tmp/miadi-server.log` |

`miadi-paths.sh` resolves the prefix and **falls back to the legacy
`/etc/jgwill` layout** when `/etc/miadi/mode` is absent, so a host mid-cutover
keeps working. The cutover itself is re-running `miadi-autostart.sh`; it
rewrites the launcher and systemd units and is a deliberate, separate act from
a normal refresh.

## Modes

| Mode | Launch | First hit | Use when |
|---|---|---|---|
| `dev` | `pnpm dev` | slow (compiles on demand) | editing Miadi code |
| `prod` | `pnpm start` (needs prior build) | fast | deployed, stable |

The mode flag persists across reboots. Prod refuses to start without
`.next/BUILD_ID` — a deliberate guard against serving a half-finished build.

## Troubleshooting

```bash
systemctl --user status miadi-server
journalctl --user -u miadi-server -n 50 -f
curl -s http://localhost:3335/api/health | jq .
sudo ss -tlnp | grep 3335          # who holds the port
```

- **"No build found (BUILD_ID missing)"** — prod requested without a build. Run
  `./miadi-refresh.sh --build`.
- **Build fails** — check disk (`df -h`), then `./miadi-fresh-restart.sh`.
- **Uncommitted work is live.** Next builds from the *filesystem*, not git, so
  untracked packages under `packages/*` and routes under `app/*` are included in
  a prod build. Confirm what you are shipping with `git status --short` before
  a rebuild.

Deeper history and tunnel/tailnet runbooks: `/a/src/gaia/linux_migration/MIADI-OPS.md`.

## Security: the gate a rebuild switches on

`lib/api-gate.ts` requires a token on `app/api/tide/*`, `app/api/stc/*` and the
two voice **write** routes whenever the request's `Host` is not loopback. Voice
**reads** stay open on purpose, so published narration remains listenable from a
phone.

It exists because on 2026-07-29 `/api/tide/herdr`, `/api/tide/context` and
`/api/stc/mentions` were each verified answering `200` from the open internet,
unauthenticated, through the ngrok tunnel — publishing herdr workspace labels,
pane `cwd` paths and every `agent_status`. They had been harmless only while the
herdr eye was blind; repairing that eye is what made the gate necessary, which is
why the rebuild waited for it.

```bash
scripts/verify-api-gate.sh        # 27 checks — loopback admitted, public refused
```

Run it after **every** rebuild or restart. `FAIL=0` is the only acceptable
result. Tokens live in `.env` as `MIADI_API_TOKEN` and `MIADI_API_TOKEN_WRITER`;
`.env.example` carries the names with empty values. Three carriers are accepted —
`Authorization: Bearer`, `x-miadi-token:`, and `?token=` so a protected URL can be
opened in a browser.

## Host state on gaia, verified 2026-07-29

The `/etc/jgwill` → `/etc/miadi` cutover **has not happened here.** Since
2026-09-18 `/etc/miadi` holds only `miadi.env` from the `miadi` apt package;
`/etc/miadi/mode` is absent, so `miadi-paths.sh` falls back correctly to `/etc/jgwill`. The live
launcher at `/etc/jgwill/miadi-server.sh` is dated 2026-06-11 and therefore
predates the generator in `miadi-autostart.sh`. It is frozen in this repository
at `scripts/ops/etc/miadi-server.legacy-jgwill-260611.sh` — the last operational
file that lived only outside the repo now also lives inside it. Diff the
generated form against the live one before performing the cutover.

Mode is currently `prod`, so `pnpm start` serves `.next/BUILD_ID` and **a source
change is invisible until a build runs.**

## Configuring a new host

The scripts default to gaia's layout. Any host laid out differently sets the
variables below first. The right column is eury, measured 2026-11-08.

| Variable | Default | When it is wrong | eury |
|---|---|---|---|
| `MIADI_PROJECT_DIR` | `/a/src/Miadi-18` | `miadi-refresh.sh`, `miadi-mode.sh`, `miadi-prod-rebuild.sh` and `miadi-fresh-restart.sh` fail on `cd`, or operate on the wrong checkout | `/usr/local/src/mightyeagle` |
| `MIADI_MODE_FILE` | `/etc/miadi/mode`, then `/etc/jgwill/miadi/mode` | With neither file, `miadi-refresh.sh` assumes `dev`, skips the build, restarts the old build and still reports healthy | `~/.config/jgwill/miadi/mode` |
| `MIADI_USER` | `mia` | Restarts run `sudo -u $MIADI_USER systemctl --user`, so this user needs passwordless sudo | `mia` |
| `MIADI_PORT` | `3335` | The health check polls the wrong port | `3335` |

### Where the values go

- **Host settings:** `sudo miadi-config set NAME VALUE` writes them to
  `/etc/miadi/miadi.env`, which the `miadi-config` package keeps across upgrades.
  `miadi-paths.sh` reads `MIADI_PROJECT_DIR` and `MIADI_MODE_FILE` back through
  `miadi-config get`, so they reach a script from a login shell, a plain terminal
  or a systemd timer. Confirm with
  `miadi-config show MIADI_PROJECT_DIR MIADI_MODE_FILE`.
- **Secrets:** `miadi-config set` refuses them because `miadi.env` is world-readable.
  They stay in `~/.env` or the service's own env file.
- **`~/.env`:** plain `NAME=value` lines only. `export` does not belong in it.
- **`miadi-fresh-restart.sh`** does not load `miadi-paths.sh`, so it still needs
  `MIADI_PROJECT_DIR` in its environment.

### Moving settings out of a home account

Run on eury 2026-11-08. No home file then holds a service setting.

1. Snapshot every name in `bash -ic` and `bash -lc`, run under `env -i`.
2. Copy `~/.env`, `~/.bash_env` and `miadi.env` aside with mode 600.
3. Run `sudo miadi-config set NAME VALUE` for each non-secret setting. Skip a value
   that `miadi-config show NAME` already resolves the same way.
4. Delete those lines from the home files by exact name.
5. Add the loader below to `~/.bash_env`.
6. Snapshot again and compare. An interactive shell must show no changed value.

```bash
unset MIADI_ROOT MIADI_INQUIRY_ROOT MIADI_INQUIRY_API_BASE
[ -r /usr/share/miadi/env.sh ] && . /usr/share/miadi/env.sh
```

`env.sh` reaches login shells only, so a terminal pane needs this loader. The
`unset` is there because binscripts assigns those three before `~/.bash_env` runs
(`MIADI_INQUIRY_API_BASE` only when empty), and a value already set beats
`miadi.env`. Without it those three silently take the binscripts value.

Three kinds of value stay in the home file: secrets, the non-secret identifiers of
a credential group (the `MIADI_MISSION_EVENTS_CF_*` account, queue and endpoint
sit with their keys), and paths that belong to one agent
(`MIADI_MINO_STCBOT_TRIAGE_CHART_MEMORY_PATH`).

### Person tokens on a new host

Person and seat tokens are checked against `$MIADI_IDENTITY_DIR/credentials.jsonl`
(default `/srv/miadi/identity`), a file local to the host. They are not in Redis, so
copying `.env` and sharing Redis does not carry them. Without that file the app answers
401 `Sign in first` to every person token, while the shared reader and writer tokens
still pass. A new host either receives the file from the host that issued the tokens,
or issues new ones at its own `/me` page. Measured on eury 2026-11-08, where that page
is served at `https://gmusicassembly.com/miadi/me`.

### Launcher and unit on a host without the root layout

eury runs a user-level launcher, `~/.config/jgwill/miadi-server.sh`, named by
`ExecStart` in `~/.config/systemd/user/miadi-server.service`. It reads its own
mode file and treats a missing file as `prod`, which is why the service can run
`pnpm start` while `miadi-paths.sh` finds no mode file. `miadi-autostart.sh`
writes the `/etc/miadi` layout instead, so this launcher is not generated by it.
The unit is `disabled` on eury, so `systemctl` does not start it at boot.

### Rebuilding on such a host

`miadi-refresh.sh` does not rebuild workspace packages. After a merge, a stale
`packages/*/dist` makes `next build` fail, so rebuild those first.

```bash
git status --short                # name what will ship
pnpm install
pnpm --filter "@miadi/<pkg>..." run build   # each stale package the app imports
scripts/ops/miadi-refresh.sh --no-update
scripts/verify-api-gate.sh        # FAIL=0
```

A package is stale when a file under its `src/` is newer than everything in its
`dist/`. `--no-update` ships what the checkout holds. Omit it to also take the
newest first-party releases.
