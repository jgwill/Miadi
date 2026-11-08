#!/usr/bin/env python
"""Version bump utility for the ironsilk package."""

import re
import sys
from pathlib import Path

PYPROJECT = Path("pyproject.toml")
# The second place the version is declared. Keeping them in step is the whole
# job of update_version(); the release gate asserts they agree.
INIT = Path("tide_runtime/__init__.py")


def parse_version(version_str: str) -> tuple[int, int, int]:
    """Parse version string into major, minor, patch."""
    match = re.match(r"(\d+)\.(\d+)\.(\d+)", version_str.strip())
    if not match:
        raise ValueError(f"Invalid version format: {version_str}")
    return int(match.group(1)), int(match.group(2)), int(match.group(3))


def bump_patch(major: int, minor: int, patch: int) -> str:
    """Bump patch version."""
    return f"{major}.{minor}.{patch + 1}"


def bump_minor(major: int, minor: int, patch: int) -> str:
    """Bump minor version and reset patch."""
    return f"{major}.{minor + 1}.0"


def bump_major(major: int, minor: int, patch: int) -> str:
    """Bump major version and reset minor/patch."""
    return f"{major + 1}.0.0"


def get_current_version() -> str:
    """Extract current version from pyproject.toml."""
    content = PYPROJECT.read_text()
    match = re.search(r'version\s*=\s*"([^"]+)"', content)
    if not match:
        raise ValueError("Could not find version in pyproject.toml")
    return match.group(1)


def update_version(new_version: str) -> None:
    """Update the version in BOTH places that declare it.

    pyproject.toml alone was not enough, and the proof is on PyPI: the published
    0.9.32 wheel carries ``__version__ = "0.9.31"`` because this function only
    ever rewrote the manifest. ``tests/test_release_gate.py`` exists to catch
    exactly that disagreement and did catch it — after the release.

    Both writes happen or neither does. A bump that updates one file and fails on
    the second leaves the tree in the state it is being fixed for.
    """
    pyproject_content = PYPROJECT.read_text()
    new_pyproject = re.sub(
        r'(version\s*=\s*)"([^"]+)"',
        rf'\1"{new_version}"',
        pyproject_content
    )
    if new_pyproject == pyproject_content:
        raise ValueError("Failed to update version in pyproject.toml")

    init_content = INIT.read_text()
    new_init = re.sub(
        r'(__version__\s*=\s*)"([^"]+)"',
        rf'\1"{new_version}"',
        init_content
    )
    if new_init == init_content:
        raise ValueError(f"Failed to update __version__ in {INIT}")

    PYPROJECT.write_text(new_pyproject)
    INIT.write_text(new_init)
    print(f"✅ Updated version to {new_version} in {PYPROJECT} and {INIT}")


def main():
    if len(sys.argv) < 2:
        print("Usage: bump.py [major|minor|patch]")
        print("  bump.py patch  - increment patch version")
        print("  bump.py minor  - increment minor version, reset patch")
        print("  bump.py major  - increment major version, reset minor/patch")
        sys.exit(1)

    bump_type = sys.argv[1].lower()
    if bump_type not in ("major", "minor", "patch"):
        print(f"Invalid bump type: {bump_type}")
        sys.exit(1)

    current = get_current_version()
    major, minor, patch = parse_version(current)

    if bump_type == "patch":
        new_version = bump_patch(major, minor, patch)
    elif bump_type == "minor":
        new_version = bump_minor(major, minor, patch)
    else:  # major
        new_version = bump_major(major, minor, patch)

    print(f"📈 Bumping version from {current} to {new_version}")
    update_version(new_version)


if __name__ == "__main__":
    main()
