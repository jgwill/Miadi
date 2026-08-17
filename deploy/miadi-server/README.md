# `deploy/miadi-server`

The Miadi Platform server as a **user-scope systemd unit**, rendered from this repo.

The installed copies under `~/.config` are generated. Edit the templates here and
re-run `./install.sh`; never hand-edit what is installed. `./status.sh` reports it
when the two have drifted apart.

## Files

| file | what it is |
|---|---|
| `_lib.sh` | sourced helpers: profile loading, path computation, `uctl`/`ujournal`, `wait_health` |
| `miadi-server.sh` | **template** for the `ExecStart` wrapper — reads the mode file, runs `pnpm dev` or `pnpm start` |
| `miadi-server.service.in` | **template** for the unit |
| `profile.env.example` | copy to `profile.env` to override defaults |
| `install.sh` | render both templates, enable, restart, wait for health |
| `restart.sh` | restart (optionally switching mode) and wait for health |
| `status.sh` | read-only: unit state, mode, template drift, health |

## Install

```bash
cd deploy/miadi-server
./install.sh --dry-run          # see exactly what would be written
./install.sh                    # write, enable, restart, health-check
```

With a profile:

```bash
cp profile.env.example profile.env   # edit it
./install.sh                          # profile.env is picked up automatically
./install.sh --profile /path/to/other.env
```

On a fresh host the built-in defaults already produce a working install —
project dir = repo root, port 3335, current user, node from `command -v node`.

## Day to day

```bash
./status.sh              # is it up, which mode, has anything drifted
./status.sh --log 100    # ... plus journal
./restart.sh             # restart and wait for health
./restart.sh --mode dev  # switch to `pnpm dev` and restart
./restart.sh --stop      # stop
```

`status.sh` exits non-zero when the installed wrapper or unit no longer matches
the templates, so it works as a check in a pipeline.

## What gets written

```
$XDG_CONFIG_HOME/jgwill/miadi-server.sh          # ExecStart wrapper
$XDG_CONFIG_HOME/jgwill/miadi/mode               # dev | prod
$XDG_CONFIG_HOME/systemd/user/miadi-server.service
```

Defaults reproduce the verified live topology on **gaia / user `mia`**: cwd
`/usr/local/src/mightyeagle`, port `3335`, health at `/api/health`.

## Running as another user

Set `MIADI_USER` in the profile. `uctl`/`ujournal` then wrap every call in
`sudo -u <user>` with that user's `XDG_RUNTIME_DIR`, so the unit stays user-scope
rather than becoming a system unit.
