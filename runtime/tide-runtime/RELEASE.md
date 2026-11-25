# ironsilk Release Guide

Publishing the Tide Runtime-derived runtime to PyPI as the transitional
`ironsilk` package. The final product identity is not settled yet.

## Prerequisites

```bash
pip install build twine
```

## Quick Release

From the `runtime/tide-runtime/` directory:

```bash
./release.sh [major|minor|patch]
```

On gaia, `release.sh` stops at the upload: see "Publishing from gaia" below.

Default is `patch`. This will:
1. Clean previous builds
2. Bump version in `pyproject.toml`
3. Build distribution (wheel + sdist)
4. Upload to PyPI
5. Create and tag git commit with new version

## Manual Steps

If you prefer granular control:

```bash
# Bump version (patch/minor/major)
python bump.py patch

# Build without uploading
make build

# Test upload to TestPyPI
make upload-test

# Actually upload to PyPI
make upload
```

## Publishing from gaia: upload as jgi

On gaia the PyPI token that can publish `ironsilk` is jgi's (`/home/jgi/.pypirc`). mia's token
is refused with `403 Forbidden`, measured on 2026-09-28 while publishing 0.9.35. `./release.sh`
and `make upload` upload as the current user, so on gaia build as yourself and upload as jgi:

```bash
cd runtime/tide-runtime
python bump.py patch      # writes the version into pyproject.toml and tide_runtime/__init__.py
make build                # needs `python -m build`; a scratch venv with build installed works
sudo -u jgi -H /home/jgi/.local/bin/twine upload --non-interactive \
  dist/ironsilk-<version>-py3-none-any.whl dist/ironsilk-<version>.tar.gz

# The hashes PyPI serves must match the files you built:
curl -s https://pypi.org/pypi/ironsilk/<version>/json | jq -r '.urls[] | "\(.digests.sha256)  \(.filename)"'
sha256sum dist/ironsilk-<version>*
```

`https://pypi.org/pypi/ironsilk/json` can lag a few minutes behind the upload. The versioned URL
above answers first.

Then commit `pyproject.toml` and `tide_runtime/__init__.py` by path as `v<version>` with
`Ref: jgwill/Miadi#<issue>`, tag `v<version>`, and push the commit and the tag. The Miadi worktree
usually holds other seats' uncommitted work: never `git add .` or a bare `git commit`
(`/a/src/Miadi/AGENTS.md`, Git Discipline).

A host's tide daemon runs ironsilk from the `miadi-tide` deb (jgwill/miadi-orchestration-kit,
`packages/miadi/deb`): `/usr/bin/tide` runs the venv `/usr/lib/miadi-tide/tide-runtime`, which
`postinst` builds from the wheel the deb carries. The release reaches it only through a new deb:
bump `miadi-tide`'s `Version:` and the Termux pin, build with `MIADI_SRC` at the commit that holds
the version, test, publish, then upgrade it from apt (the kit's `packages/miadi/deb/AGENTS.md`):

```bash
sudo apt-get install --only-upgrade --no-install-recommends miadi-tide
systemctl --user restart tide-runtime.service
tide doctor --require-daemon       # last line: READY package=<version>
```

Never `pip install` ironsilk into another venv for the daemon. On 2026-11-25 gaia's daemon still
ran `~/.local/share/tide-runtime/venv` through a user unit left in `~/.config/systemd/user`, which
overrides the deb's unit; this guide said to upgrade that venv, so 0.9.88 went there first and the
deb stayed at 0.9.87 (jgwill/Miadi#1081). The user unit was moved aside
(`tide-runtime.service.retired-261125`) and the daemon runs `/usr/bin/tide`. Check which one runs:
`systemctl --user show tide-runtime.service -p FragmentPath -p ExecStart`. From ironsilk 0.9.89,
`tide service install` refuses on a host with the packaged unit (`--override` forces it), and
`tide doctor`'s `user_service` row warns when a user unit overrides it.

Deprecated, do not use for a Factory host's daemon: `~/.local/share/tide-runtime/venv` (deleted
on gaia 2026-11-25), `scripts/ops/etc/tide-runtime.user.service` (removed), jgi's conda `tide`
(ironsilk removed by Guillaume on 2026-11-25), and `pip install ironsilk` anywhere a service runs.

## Makefile Targets

| Command | Purpose |
|---------|---------|
| `make install` | Install package in development mode |
| `make install-dev` | Install with dev, controller, daemon, telegram extras |
| `make test` | Run pytest suite |
| `make build` | Build wheel and sdist |
| `make upload` | Upload to PyPI (requires credentials) |
| `make upload-test` | Upload to TestPyPI for testing |
| `make bump` | Bump patch version |
| `make clean` | Remove build artifacts |

## PyPI Credentials

The `twine` tool looks for credentials in:
- `~/.pypirc` — recommended for secure storage
- Environment variables: `PYPI_USERNAME`, `PYPI_PASSWORD`

Example `.pypirc`:
```ini
[distutils]
index-servers = pypi

[pypi]
repository = https://upload.pypi.org/legacy/
username = __token__
password = pypi-AgEIcHlwaS5vcmc...
```

## Verifying Installation

After release:

```bash
pip install --upgrade ironsilk
tide --help
tide doctor --release-target 0.9.7 --strict
```

## Package Name

- **PyPI package name**: `ironsilk`
- **Repository runtime path**: `runtime/tide-runtime`
- **CLI command**: `tide`
- **Import**: `import tide_runtime`
- **Python module**: `tide_runtime`
- **Canonical CLI**: `tide` is the only published console-script alias.
- **Moved now**: `runtime/tide-runtime` is now `runtime/tide-runtime`.
- **Deliberate migration decisions**: `tide_runtime` remains the Python import
  path for this release. Workspace/project config writes to `.miadi/tide.yaml`.
  `MIADI_HOME` and `~/.miadi/navigator` are the state-root contract.

The CLI entry point is defined in `pyproject.toml`:

```toml
[project.scripts]
tide = "tide_runtime.cli:main"
```
