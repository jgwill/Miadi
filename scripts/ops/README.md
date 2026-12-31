# Miadi Ops — service lifecycle & daily delivery

Canonical, versioned home for the scripts that install, refresh, and run the
Miadi service. These were previously driven out of `/a/src/gaia/linux_migration/`;
those copies are now frozen provenance. **Make changes here.**

| Script | Purpose | Builds? | Downtime |
|---|---|---|---|
| `miadi-delivery.sh` | **Daily entry point** (`miadi-delivery.timer`, 05:30). Carries every first-party release to :3335 (through `miadi-refresh.sh`), the kit plugins' MCP pins, global CLIs on gaia and ilex, the ilex wheel, the tide daemon and gaia's apt debs, and writes what needs a decision to `~/.local/state/miadi-delivery/held.md` and jgwill/Miadi#724. Skill: `miadi-factory-delivery` | prod: through refresh | none until build succeeds |
| `miadi-refresh.sh` | :3335 only. Update first-party deps → install → build (if prod) → restart → health check. `--build-dir` builds in another checkout (opt-in) | mode-aware | none until build succeeds |
| `miadi-lane-build.sh` | A lane's `next build` of its own worktree: host-wide lock, low priority, duration recorded | ✓ (the worktree) | none |
| `miadi-build-lock.sh` | Sourced helper: the host-wide `next build` lock, `/run/lock/miadi/next-build.lock` | — | — |
| `miadi-server-lock.sh` | Sourced helper: the lock a script holds while it stops, swaps or restarts `miadi-server`, `/run/lock/miadi/server-switch.lock` | — | — |
| `miadi-watchdog.sh` | Run every two minutes by `miadi-watchdog.timer`: restarts :3335 when it is down, never because it was slow (see [The watchdog](#the-watchdog)). `--look` says what a run would do | ✗ | only when the site is down |
| `miadi-watchdog-install.sh` | Puts `miadi-watchdog.sh` in service at `/etc/jgwill/`, keeps the present one beside it, and goes `back` to it. Needs root | ✗ | none |
| `film-book.mjs` | Puts a film's book beside its film: `node scripts/ops/film-book.mjs <book.html> <the film's address>`. It opens at `/chronicle/film/<episode>/<name>/book`, for whoever may open the film. `--dry-run` says what it would do | — | none |
| `miadi-build-record.mjs` | Appends one line per build to `~/.local/state/miadi-delivery/builds.jsonl` | — | — |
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
| `github-webhooks.mjs` | Lists the webhooks of the repositories given on stdin, or moves them to the factory's address and its present `GITHUB_WEBHOOK_SECRET` in one request each, then pings each one and reads the answer (see [Renewing the webhook secret](#renewing-the-webhook-secret)) | — | none |
| `miadi-doctor.mjs` | Security preflight: credential length/separation, `NEXT_PUBLIC_*` leaks, loopback bind, private stores outside view roots, env file modes, and the review annotator the service resolves (`plannotator-tui` with `--occurrence`, WARN otherwise). Names and lengths only, never values; exit 1 on FAIL (jgwill/Miadi#665) | ✗ | none |
| `chronicle-visitor-read.mjs` | Reads every public chronicle route as a visitor, and exits 1 when an answer describes the host: an address, a private URL or an absolute path. Run it after a deploy that touches `app/api/chronicle/` (jgwill/Miadi#1361) | ✗ | none |
| `miadi-data-backup.sh` | Archive `/srv/miadi` + `/srv/git` into `MIADI_BACKUP_DEST` daily and Dropbox weekly; `status`, `verify`, `reseal`, `restore`. Restore runbook: [`DISASTER-RECOVERY.md`](DISASTER-RECOVERY.md) (jgwill/Miadi#646) | ✗ | none |

## Renewing the webhook secret

The door takes two secrets while the webhooks move, so none is refused in between (jgwill/Miadi#1516).

1. In `.env`, rename the line `GITHUB_WEBHOOK_SECRET` to `GITHUB_WEBHOOK_SECRET_PREVIOUS`, and write a new `GITHUB_WEBHOOK_SECRET` made by `openssl rand -hex 32`. Restart :3335.
2. Give the same value to `WEBHOOK_SECRET` in the `.env` of each account that creates webhooks.
3. In an account that administers the repositories: `github-webhooks.mjs move --from <old host> --to https://<this host>/api/workflow/webhook --secret-file <.env> --clones /workspace/repos < repositories.txt`. Without `--clones`, the ping makes our hook clone each repository that has no folder there. `--dry` says what it would do.
4. When the trace holds no `webhook.signed` with `"secret":"previous"` for a week, remove `GITHUB_WEBHOOK_SECRET_PREVIOUS` and restart.

## Moving to another computer

`miadi-host-carry.py` mirrors what the factory needs from this host (accounts, secrets, units, home folders, checkouts with unpushed work, `/srv`) to an external disk and a second host, every four hours (`miadi-host-carry.timer`, root). Only what changed is sent, a deletion too. What was replaced or deleted stays on the external disk for 21 days. Redis and Asterion are dumped an hour before each round. This repository is public, so the destinations are this host's `MIADI_CARRY_*` values in `/etc/miadi/miadi.env` (`sudo miadi-config set NAME VALUE`), which is carried with the rest, and the manifest and the guide are in `factory/gaia-migration/` of miadisabelle/workspace (private), checked out at `/home/mia/workspace`.

| Command (with sudo) | What it answers |
|---|---|
| `daily` | copy now, whatever is due: copy, send to the second host, read a share of the files whole on both and compare them (every file within 28 days), look for anything uncovered. The timer runs it with `--if-due`: whole at 04:20, the first three in the other rounds, and twenty minutes after a boot if the round is not complete |
| `status` | how old each copy is |
| `coverage` | does anything running here live in a place the manifest does not know |
| `check` | does this computer have what the factory needs |
| `install --from /home/mia/workspace/factory/gaia-migration` | puts a changed script, manifest or guide in service |

After a day without a complete run, every new terminal on the host says so and why (`etc/miadi-host-carry.profile.sh`).

`miadi-host-rehearsal.sh` starts the app and its Redis from such a copy, in a bare Ubuntu container on the computer that holds it: accounts and packages the way the guide says, then the launcher with the settings of its unit. The copy is read-only to it, its network is removed before the factory starts, and it takes itself away after two hours. While it runs, nothing is written to that copy.

| Command (with sudo, on the computer that holds the copy) | What it answers |
|---|---|
| `miadi-host-rehearsal.sh run COPY WORK` | does the factory start from this copy. `COPY` is the carried folder, `WORK` a new folder on a disk with 6 GB free |
| `MIADI_REHEARSAL_BUILD=1 miadi-host-rehearsal.sh run COPY WORK` | can the app be built from it too. It needs 20 GB of memory free |
| `miadi-host-rehearsal.sh stop COPY WORK` | removes everything `run` made |

Guide: `factory/gaia-migration/MOVE-THE-FACTORY.md` in miadisabelle/workspace (jgwill/Miadi#861). Test: `sudo scripts/ops/miadi-host-carry.test.sh`.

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

## One build at a time

`next build` takes every core it is given. Two at once make both slower than one
after the other, and on 2026-12-02 a lane built its worktree five times while
the :3335 build ran (jgwill/Miadi#1178).

`miadi-refresh.sh` and `miadi-lane-build.sh` take the same lock before they
build: an `flock` on `/run/lock/miadi/next-build.lock` (`MIADI_BUILD_LOCK`
names another file). It is outside every checkout, so the shared checkout, every
worktree and every account meet at the same file. A caller that finds it held
says which build holds it, waits, and builds when that one ends:

```
⏳ Another build holds /run/lock/miadi/next-build.lock:
   lane build by mia (pid 128507) of /a/ws/jgwill/Miadi/<worktree> into .next-preview, at commit 98358d40, since 2026-12-02 15:28:23 EST
   Waiting for it to end. This build starts when it does.
✓ Build lock taken after 27s
```

`cat /run/lock/miadi/next-build.lock` answers "is a build running, and whose"
at any time. The file is empty when none is. The lock ends with the process that
holds it, so a killed build leaves nothing to clean up.

A `next build` typed by hand takes no lock. In a lane, use the script.

## The watchdog

`miadi-watchdog.sh` asks `/api/health` every two minutes (jgwill/Miadi#1021).

| What it meets | What it does |
|---|---|
| an answer | writes how fast it was |
| no answer at first, then one within 90 s | nothing: the site was slow |
| nobody listening for 30 s in a row | restarts: the site is stopped |
| no good answer for 90 s | restarts: the site is down |
| the same, in any mode but `prod` | writes it, restarts nothing |
| the same, while `miadi-refresh.sh` or `miadi-mode.sh dev` holds the server lock | leaves the server alone, and names the holder |

After a restart it waits up to 90 s for the answer before it writes
`[RECOVERED]` or `[CRITICAL]`. One cycle and 90 s is less than two cycles, so a
site that is down is restarted within two.

```bash
tail /var/log/miadi-watchdog.log            # a line per run
journalctl --user -u miadi-server -n 50     # a restart of the watchdog says its reason here
scripts/ops/miadi-watchdog.sh --look        # ask now, change nothing
node --test scripts/ops/miadi-watchdog.test.mjs
```

The timer runs the copy at `/etc/jgwill/miadi-watchdog.sh`, which root owns, so
a change made here is in service once a person installs it:

```bash
sudo scripts/ops/miadi-watchdog-install.sh install   # keeps the present one as miadi-watchdog.previous.sh
sudo scripts/ops/miadi-watchdog-install.sh back      # puts that one in service again
scripts/ops/miadi-watchdog-install.sh status         # which one is in service
```

A script that swaps a build in, or changes the mode, sources
`miadi-server-lock.sh` and calls `miadi_server_lock_acquire <its name>` before it
stops the server. `miadi-refresh.sh` and `miadi-mode.sh` do. The other restart
scripts do not: the watchdog waits 30 s before it calls a stopped server stopped.

## A lane's preview build

A lane builds its own worktree, never the shared checkout, and serves it on its
own port.

```bash
cd /a/ws/jgwill/Miadi/<worktree>
pnpm install --frozen-lockfile --prefer-offline   # a node_modules symlink fails Turbopack
for d in /a/src/Miadi-18/packages/*/dist; do       # dist is not in git
  rsync -a "$d/" "packages/$(basename "$(dirname "$d")")/dist/"
done
ln -s /a/src/Miadi-18/.env .env                    # not in git either
ln -s /a/src/Miadi-18/.env.local .env.local

scripts/ops/miadi-lane-build.sh                    # into .next-preview
MIADI_NEXT_DIST_DIR=.next-preview npx next start -H 127.0.0.1 -p 3363
```

`miadi-lane-build.sh` takes the build lock, runs
`nice -n 10 ionice -c3 npx next build` and records the duration.
`--dist-dir` names another output directory, and anything after `--` goes to
`next build`. Rebuild the `dist` of a package you changed from the worktree,
and not while the lock is held.

After a rebuild, stop the old listener by its pid (`ss -ltnp | grep :3363`).
Stopping its `npm` parent leaves `next-server` answering from the build that
was replaced.

## Build durations

Every build run by `miadi-refresh.sh` or `miadi-lane-build.sh`, passed or
failed, appends one line to `~/.local/state/miadi-delivery/builds.jsonl`:

| field | meaning |
|---|---|
| `start`, `end` | when the build ran, UTC |
| `compile_minutes` | Turbopack's own span (`run-turbopack` in `<dist>/trace-build`). `null` when the build left no trace |
| `next_build_minutes`, `wall_minutes` | all of `next build`, and the command as timed from outside |
| `dist_dir`, `project_dir`, `target_dir` | where it built, and where the artifact went when `--build-dir` was used |
| `commit`, `tracked_changes` | the commit built, and whether tracked files differed from it |
| `kind`, `exit`, `lock_wait_seconds`, `user`, `host` | `refresh` or `lane`, the build's exit code, the wait for the lock |

```bash
jq -r '[.start, .kind, .compile_minutes, .exit, .project_dir] | @tsv' ~/.local/state/miadi-delivery/builds.jsonl
```

## Build directory (the default since 2026-12-02)

```bash
./miadi-refresh.sh                       # builds HEAD in /a/ws/jgwill/Miadi/3335-build
./miadi-refresh.sh --build-dir <path>    # builds in another checkout, used as it is
./miadi-refresh.sh --in-place            # builds in the project dir, uncommitted files included
```

On 2026-12-02 the same commit compiled in 66 min in the shared checkout and in
3 min in a clean worktree (jgwill/Miadi#1178). So a refresh that builds now
builds a clean checkout of the project dir's HEAD, `$MIADI_REFRESH_BUILD_DIR`
(default `/a/ws/jgwill/Miadi/3335-build`). The refresh creates it, moves it to
HEAD and discards what the previous refresh changed there, and links `.env` and
`.env.local`. Each package's `dist` there is the one a refresh built there. Then it:

1. runs the dependency update and install in both trees, because the server runs
   on the project dir's `node_modules` and the build reads the build dir's;
2. builds in the build dir, under the lock: the packages that changed (next
   section), then the site;
3. refuses to go on when the two trees hold different Next versions, or when an
   external package the artifact links to is missing from the project dir;
4. rewrites the build dir's path to the project dir's (Next writes it into
   `required-server-files.json` and `.js`, and nowhere else);
5. moves the artifact, without its cache, into the project dir as
   `.next-incoming`;
6. stops the server, swaps `.next-incoming` in as `.next` and starts it, as it
   does for a build made in place;
7. delivers the packages' newer `dist` to the project dir, where
   `miadi-connector`, `miadi-receptions` and the site's own `mct` run from it. A
   service that already runs keeps what it loaded until it is restarted.

Every refusal comes before the stop, so it costs no downtime. The cache stays in
the build dir, where the next build finds it.

**What ships is the committed HEAD.** The refresh lists the uncommitted paths
under `app/`, `components/`, `lib/` and `packages/` of the project dir that it
leaves out. `--in-place` ships them, as every build did before 2026-12-02.

Checked 2026-12-02: an artifact built in one worktree and moved into another by
this option was served by `next start` from the second (`/api/health` 200, five
pages 200, a static chunk 200).

## The packages are built first

The site reads its workspace packages from `packages/*/dist`, which git ignores.
Before `next build`, the refresh runs `miadi-package-builds.mjs` in the checkout
it builds in (jgwill/Miadi#1363). It builds each stale package, after the ones it
depends on, and says why:

```
→ Building 8 of 69 packages before the site:
  @miadi/inquiry-weave: src/index.ts is newer than its dist
  @miadi/connector: built from @miadi/inquiry-weave
  …
```

- **Stale** means a file under `src/` or `scripts/`, or a `tsconfig*.json`, is
  newer than everything in `dist/`, or there is no `dist/`, or a workspace package
  it depends on is rebuilt. The last one matters to the site: `@miadi/annotate-ui`
  and `@miadi/attention-ui` ship a stylesheet they copy from another package.
- **A package that does not build** stops the refresh before the site's build. The
  mode flag and the server are untouched, the package keeps its earlier `dist`, and
  the next refresh builds it again.
- **Nothing changed**: the check takes under a second. A change in
  `@miadi/inquiry-weave` rebuilds 8 packages, in `@miadi/episodic-memory-schema`
  24, four at a time.

After a merge, no `dist` has to be built by hand before a refresh.
`node scripts/ops/miadi-package-builds.mjs --project <checkout>` does the same in
any checkout. Test: `node --test scripts/ops/miadi-package-builds.test.mjs`.

## The build cache

- `experimental.turbopackGc: true` (`next.config.mjs`) lets Turbopack remove
  from its cache the work no build has reached for three days. Without it the
  cache only grew, and a build restores all of it before compiling.
- One previous build is kept, at `.next.prev`. No script moves `.next` aside
  as `.next.pre-<stamp>` any more: each of those kept a whole cache.
- Call sites that read a path known only at runtime carry
  `/*turbopackIgnore: true*/` as the first thing inside the call. Without it
  Turbopack traces the whole project for that call and warns "Dynamic filesystem
  access causes tracing of the whole project". A build that prints that warning
  again has a new call site to mark.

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

## The folder shared with a studio

A studio on another computer and this host's companions exchange files through `/srv/miadi/shared` (jgwill/Miadi#1461).
Two user services of the account that owns the folder and `/srv/miadi/events`:

| service | what it does | where the other host or the studio is named |
|---|---|---|
| `etc/miadi-shared-sync.user.{service,timer}` | runs `miadi-shared-sync.sh` every two minutes: the studio's folder both ways, this side's folders out | `sudo miadi-config set MIADI_SHARED_PEER <host>:/srv/miadi/shared` |
| `etc/miadi-shared-files.user.service` | runs `miadi-shared-files.mjs`: a file that has arrived whole becomes one fact, and reaches the companions' seats that asked for it | `MIADI_SHARED_STUDIOS` in the unit, `<folder>=studio:<name>` |

- Each unit's header holds its install, stop and log commands. The second needs `packages/hooks-core` and
  `packages/hooks-gateway` built in the checkout it runs from.
- Neither deletes a file. The copy keeps the newer of two files with one name, **on both sides**: a file that the studio
  replaces by one with an older date is put back there as it was. Give each version its own name.
- A file still being written is named `<name>.part`, and gets its name when it is whole. One with no notice is told when
  a second pass of the copy finds it the same at the studio.
- A long file that one pass cannot bring goes on at the next, and `journalctl --user -u miadi-shared-sync` says how far
  it is. `MIADI_SHARED_AT_MOST_S` (600) is the time one copy may take in one pass.
- Tests: `node --test scripts/ops/miadi-shared-files.test.mjs` and `scripts/ops/miadi-shared-sync.test.sh`. When a file is
  whole, and what the fact says: S9 of `rispecs/events/04-a-seat-hears-its-ceremony.spec.md`.

## The pull request events that the site did not hear

GitHub sends an event once. When the site or its tunnel does not answer, the event is lost for the companions that asked
for it. `miadi-github-catch-up.mjs` reads the pull requests that changed since its last look and records what the event
ledger does not hold (jgwill/Miadi#1461). Its units are `etc/miadi-github-catch-up.user.{service,timer}`, and the
service's header holds its install, stop and log commands. It reads GitHub with the `gh` of the account that runs it.

- With no subscription to a pull request, it asks GitHub nothing.
- Exit 1 means that something could not be read, named in the log. The next run looks at the same time again.
- Test: `node --test scripts/ops/miadi-github-catch-up.test.mjs`. What it finds and what it cannot: S10 of
  `rispecs/events/04-a-seat-hears-its-ceremony.spec.md`.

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

A refresh that builds the site builds the packages that changed first ("The
packages are built first", above), so nothing has to be rebuilt by hand.

```bash
git status --short                # name what will ship
pnpm install
scripts/ops/miadi-refresh.sh --no-update
scripts/verify-api-gate.sh        # FAIL=0
```

`--no-update` ships what the checkout holds. Omit it to also take the
newest first-party releases.
