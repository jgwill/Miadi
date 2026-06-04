# ironsilk Release Guide

Publishing the Hermes Navigator-derived runtime to PyPI as the transitional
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
- **Import**: `import hermes_navigator`
- **Python module**: `hermes_navigator`
- **Deleted/renamed now**: `hnavig` is not published as a console-script alias.
- **Moved now**: `runtime/hermes-navigator` is now `runtime/tide-runtime`.
- **Deliberate migration decisions**: `hermes_navigator`, `HNAVIG_HOME`,
  `HERMES_HOME`, and `~/.hermes` are not
  silently renamed in this release. Workspace/project config now writes to
  `.miadi/tide.yaml`; legacy root project configs remain compatibility inputs
  only. State-root direction is likely Miadi-owned (`~/.miadi` or equivalent),
  but the exact contract is still a decision surface.

The CLI entry point is defined in `pyproject.toml`:

```toml
[project.scripts]
tide = "hermes_navigator.cli:main"
```
