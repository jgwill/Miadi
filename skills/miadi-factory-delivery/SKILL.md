---
name: miadi-factory-delivery
description: Carry every first-party Miadi release (npm @miadi/*, @medicine-wheel/*, mia-co, passages; PyPI ironsilk; apt miadi*) to every place that runs it on gaia and ilex. Those places are the :3335 app, the kit plugins' MCP pins, global CLIs (gaia mia and jgi, ilex), the ilex wheel, the tide daemon, gmtermux and the apt hosts. One sweep does it, scripts/ops/miadi-delivery.sh, and a daily timer runs it. Load BEFORE a request to put a PR into production or finish a release, AFTER any publish (npm, PyPI, apt), at the end of any task that published, when a held list arrives on jgwill/Miadi#724, or when a host runs an older version than the registry. Triggers on "pnpm publish", "published", "twine upload", "apt publish", "finish the cycle", "miadi-delivery", "held.md", "kit pin", "plugin .mcp.json", "bump the plugin", "kit-mcp-upgrade".
---

# Miadi factory delivery: a release is finished when every place runs it

Earned 2026-10-04 (jgwill/Miadi#724). A survey compared each first-party release with the places
that run it, and most releases had never reached them:
- :3335 ran all 27 `@medicine-wheel/*` packages at 0.17.0 while 0.17.4 was published.
- The episode kit pinned the wheel MCP at 4.17.0.
- ironsilk 0.9.37 was committed and installed, but was not on PyPI.
- The apt repository served `miadi` 0.3.1 while gaia ran 0.2.0.
- 28 global CLIs across gaia and ilex were behind.
- gmtermux's ranges stopped three minors short.

Each publishing session had finished at the registry. Finishing everything after that depended on
the session remembering every consumer. `scripts/ops/miadi-refresh.sh` was called the daily entry
point, but nothing ran it.

`medicine-wheel-upstream-delivery` ends with `mw-fw-upgrade.sh`, and `gmtermux-ilex-delivery` ends
with `gmtermux-upgrade.sh`. The sweep is that last step for everything else, and it calls those two.

## A production request includes finishing the release

Earned 2026-10-31, jgwill/Miadi#889: a production request was reported done after the repository build shipped, while the agent knowingly left the published connector tarball reporting an older runtime version. Calling the needed patch release “separate” handed ordinary release work back to the person.

1. Read the PR **and its source issue**, collect the original lane's unfinished requirements, and distinguish an implemented slice from the requested end result. Continue the existing accountable lane rather than treating its omissions as completion.
2. Verify the actual registry artifact, not only its manifest version. If an immutable published version contains the defect being released, choose the next unused compatible patch, update the manifest/runtime constant together, test, and publish it in the same release loop. Do not attempt to overwrite the old version, and do not invent another permission gate when the person has asked you to finish production delivery.
3. Publish by the owner's rules, inspect the downloaded tarball and rewritten dependencies, prove a clean consumer can load it, and carry that exact version to the service and every affected consumer. A patched repository build under the broken tarball's version is an intermediate state, not the final release.
4. Follow through on the source issue's engineering work and leave measurable receipts. Stop only at a concrete failed instrument or a real human-owned decision. A person's approval of the **exact text of a review V2**, for example, still gates that publication; it does not gate finishing the package release or staging the candidate.
5. Never finish with an actionable release step merely labelled “separate” or “next”. Perform it, or name the measured blocker and the authority genuinely needed. Do not expand this into publishing unrelated packages or making unrelated product decisions.

The skill is discoverable through the repository's existing `.agents/skills/miadi-factory-delivery` link. A release correction belongs here, where the next production request will load it, not only in the release receipt.

## The consumers

| part | where | moved by the sweep | held when |
|---|---|---|---|
| `kit` | MCP pins in the kit's `claude/*/.mcp.json` | the kit's `scripts/kit-mcp-upgrade.sh`: moves the pin, bumps `plugin.json` and `marketplace.json`, proves the servers with the pin variables unset, commits by path, pushes | a pin ahead of the registry |
| `ilex-kit` | ilex's kit checkout | `git merge --ff-only origin/main` | ilex has commits origin lacks |
| `app` | :3335's first-party deps | `miadi-refresh.sh`, then the manifests are committed with `#724` | a range jump, or uncommitted `app/` and `packages/` paths that changed since the last build |
| `globals` | npm CLIs for gaia mia, gaia jgi and ilex | `npm i -g <pkg>@<latest>` | never |
| `wheel` | ilex `@medicine-wheel/app` and `mcp` | `mw-fw-upgrade.sh` on ilex, detached | its dry run refuses |
| `gmtermux` | ilex portals | nothing | always when behind. Deliver with `gmtermux-ilex-delivery` |
| `apt` | gaia's installed `miadi*` debs | `apt-get install --only-upgrade` | a kit deb source newer than apt, or `miadi-tide` carrying an older ironsilk |
| `ironsilk` | jgi's conda. The daemon runs the `miadi-tide` deb's venv, `/usr/lib/miadi-tide/tide-runtime` behind `/usr/bin/tide`, moved by the `apt` row | `pip install ironsilk==<PyPI>` in jgi's conda only | a version committed in `runtime/tide-runtime` but not on PyPI, a deb venv older than PyPI, or a daemon that runs anything but `/usr/bin/tide` |
| `unpublished` | `packages/*` | nothing | a version committed but not published, never published, or a ⚠ from `verify-published-deps.mjs` |

## An ironsilk release ends in the deb, never in a venv

Earned 2026-11-25 (jgwill/Miadi#1081). After publishing ironsilk 0.9.88 the agent ran
`pip install` into `~/.local/share/tide-runtime/venv`, as `runtime/tide-runtime/RELEASE.md` and the
`ironsilk` row said then. That venv ran only because a 2026-09-25 user unit in
`~/.config/systemd/user/tide-runtime.service` overrode the one `miadi-tide` ships, so the daemon and
the deb ran two installs that drift apart. Guillaume named it: "you are currently duplicating
install and cause future issues of versions".

1. Publish ironsilk to PyPI (RELEASE.md, upload as jgi).
2. Bump `miadi-tide` in the kit: `Version:` in `DEBIAN/control` and the Termux pin, then
   `MIADI_SRC=<checkout at the release commit> bash build.sh miadi-tide`, `test-install.sh` on
   22.04 and 24.04, `apt-publish.sh`, commit by path, push.
3. `sudo apt-get install --only-upgrade miadi-tide`, restart `tide-runtime.service`, and read
   `tide doctor --require-daemon`: `READY package=<version>`.
4. Prove which binary the daemon runs, not the version a venv reports:
   `systemctl --user show tide-runtime.service -p FragmentPath -p ExecStart` names
   `/usr/lib/systemd/user/tide-runtime.service` and `/usr/bin/tide`. The sweep holds any other.

Deprecated on 2026-11-25, never to be used again for a Factory host: a private venv for the daemon
(`~/.local/share/tide-runtime/venv`, deleted), a user unit at `~/.config/systemd/user/tide-runtime.service`
or `tide-store-prune.*` (they override the deb's units of the same name; removed),
`scripts/ops/etc/tide-runtime.user.service` (removed), jgi's conda `tide` (ironsilk removed), and
`pip install ironsilk` into anything a service runs. Services name `/usr/bin/tide` (`TIDE_BIN`,
`WITNESS_TIDE_BIN`). From ironsilk 0.9.89, `tide service install` refuses where the packaged unit
exists and `tide doctor` warns on a user unit that overrides it.

## Ilex: Eury is not the legacy gmtermux checkout

Ilex's `$HOME` is now `jgwill/eury`; legacy gmtermux lives in `$HOME/../home-old`.
Eury's successor apps are `/opt/eury/apps/{episodes,studio}` on Gaia and
`$HOME/apps/{episodes,studio}` on Ilex (jgwill/eury#7). The `gmtermux` row above
does not prove these Eury consumers are current; report their delivery separately
until the sweep explicitly covers them.

Load gmtermux's `.claude/skills/gmtermux-ilex-delivery/SKILL.md` before legacy delivery:
it distinguishes the owners and gates restarts during cutover. Eury's episode stack
uses `~/bin/ensure-eury-episodes.sh`; its HTTPS front can own `:3768`, so never
restart legacy portals merely because an Episode UI or Eury dependency changed.

## After a publish

**1. Publish by the owner's rules.**
- npm: `packages/AGENTS.md`.
- The wheel suite: `medicine-wheel-upstream-delivery`.
- ironsilk: `runtime/tide-runtime/RELEASE.md`. Upload as jgi, whose `~/.pypirc` holds the account.
- Debs: kit `packages/miadi/deb/AGENTS.md`.

Wait for the registry to show the version. A successful exit code is not enough.

**2. Dry run, and read each line.**

```bash
scripts/ops/miadi-delivery.sh --dry-run > $LOG 2>&1; echo exit=$?
```

**3. Run it.** The `app` line names the uncommitted `app/` and `packages/` paths a prod build would
ship. Name them to the person. When they are the paths you mean to ship, add `--accept-uncommitted`.

```bash
scripts/ops/miadi-delivery.sh --accept-uncommitted > $LOG 2>&1; echo exit=$?
```

**4. Treat every HELD line as work.** A range jump, a gmtermux move, an unpublished version or a
stale deb is done with its own skill in the same session. Then run the sweep again. Hand a line to
the person only when it is theirs to decide:
- a refusal on a checkout that holds their uncommitted edits
- a name
- a deletion

**5. Prove the change, not the connection.**
- Kit: the tool-call probe in `chronicle-episode-kit-plugin` step 5.
- :3335: the page or API you changed.
- gmtermux: its skill's step 4.

## The timer

`miadi-delivery.timer` (user unit) runs the sweep daily at 05:30, after the 03:30 backup. Install it
with `scripts/ops/miadi-delivery.sh --install-timer`. The timer never passes `--accept-uncommitted`.
It writes its held list to `~/.local/state/miadi-delivery/held.md` and comments it on
jgwill/Miadi#724 whenever the list changes. The comment carries the marker `<!-- miadi-delivery -->`.

## Facts that cost a wrong answer on 2026-10-04

- ilex's `MIADI_*` variables exist only in a login shell. `ssh ilex '<cmd>'` sees none of them.
  Use `ssh ilex 'bash -lc "<cmd>"'`. Without that, the agent reported "no kit checkout on ilex" while
  `$MIADI_ORCHESTRATION_KIT_ROOT` was `/data/data/com.termux/files/repos/jgwill/miadi-orchestration-kit`.
- ironsilk is the PyPI name of `runtime/tide-runtime`. It is not a host. The hosts are gaia and ilex.
- An exported pin variable (`MWCV`) replaces the kit plugin's default on that host only. The kit
  script proves with those variables unset.
- `npx` keeps one install per spec under `~/.npm/_npx/`. A new dependency version reaches a server
  only through a new version of the server package.

## What this does not cover

- What the episode kit is and its door law: `chronicle-episode-kit-plugin`.
- Publishing itself: `packages/AGENTS.md`, `miadi-package-truth`, `medicine-wheel-upstream-delivery`.
- Service modes and the guarded rebuild: `miadi-service-ops` and `scripts/ops/README.md`.
