#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PYTHON="${PYTHON:-python3}"
BUMP="${1:-patch}"

case "$BUMP" in
  major|minor|patch) ;;
  *)
    echo "Usage: ./release.sh [major|minor|patch]"
    exit 1
    ;;
esac

for MODULE in build twine; do
  "$PYTHON" -c "import ${MODULE}" >/dev/null 2>&1 || {
    echo "Missing Python module: ${MODULE}"
    echo "Install it with: $PYTHON -m pip install build twine"
    exit 1
  }
done

VERSION=$("$PYTHON" - "$BUMP" <<'PY'
from pathlib import Path
import re
import sys

bump = sys.argv[1]
pyproject = Path("pyproject.toml")
init_file = Path("src/miadi/__init__.py")

text = pyproject.read_text()
match = re.search(r'(?m)^(version\s*=\s*")(\d+)\.(\d+)\.(\d+)(")\s*$', text)
if not match:
    raise SystemExit("Could not find project version in pyproject.toml")

major, minor, patch = map(int, match.group(2, 3, 4))
if bump == "major":
    major, minor, patch = major + 1, 0, 0
elif bump == "minor":
    minor, patch = minor + 1, 0
else:
    patch += 1

version = f"{major}.{minor}.{patch}"
pyproject.write_text(
    re.sub(
        r'(?m)^(version\s*=\s*")\d+\.\d+\.\d+(")\s*$',
        rf'\g<1>{version}\2',
        text,
        count=1,
    )
)

if init_file.exists():
    init_text = init_file.read_text()
    init_file.write_text(
        re.sub(
            r'(?m)^(__version__\s*=\s*")\d+\.\d+\.\d+(")\s*$',
            rf'\g<1>{version}\2',
            init_text,
            count=1,
        )
    )

print(version)
PY
)

echo "Building miadi ${VERSION}"
rm -rf dist build src/*.egg-info
"$PYTHON" -m build

echo "Checking distribution"
"$PYTHON" -m twine check dist/*

echo "Uploading to PyPI"
"$PYTHON" -m twine upload --non-interactive dist/*

echo "Released miadi ${VERSION}"
