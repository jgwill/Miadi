#!/usr/bin/env bash
# The tide runtime's own test and build environment, kept across reboots (jgwill/Miadi#1299).
#
#   scripts/dev-env.sh test [pytest args]   run the suite against this checkout
#   scripts/dev-env.sh build                make build (the wheel and sdist in dist/)
#   scripts/dev-env.sh bin                  print the venv's bin folder: PATH="$(scripts/dev-env.sh bin):$PATH"
#   scripts/dev-env.sh python [args]        the venv's python
#
# The venv lives in ${TIDE_DEV_VENV:-~/.cache/miadi/tide-runtime-dev} and holds this checkout installed
# editable with its dev extras, plus build and twine. It is made on first use and made again when
# pyproject.toml changes other than its version. A scratch venv under /tmp went with the reboot of 2026-12-14 20:24, in the
# middle of a release. The Python is ${TIDE_DEV_PYTHON:-the newest python3.13, 3.12 or 3.11 found}:
# ironsilk needs 3.11 or later, and a conda python3 earlier on PATH can be 3.10.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
venv=${TIDE_DEV_VENV:-${XDG_CACHE_HOME:-$HOME/.cache}/miadi/tide-runtime-dev}

pick_python() {
	if [ -n "${TIDE_DEV_PYTHON:-}" ]; then echo "$TIDE_DEV_PYTHON"; return; fi
	for candidate in python3.13 python3.12 python3.11 /usr/bin/python3.13 /usr/bin/python3.12 /usr/bin/python3.11 python3; do
		path=$(command -v "$candidate" 2>/dev/null) || continue
		if "$path" -c 'import sys; sys.exit(sys.version_info < (3, 11))' 2>/dev/null; then echo "$path"; return; fi
	done
	echo "dev-env: no python 3.11 or later; set TIDE_DEV_PYTHON" >&2
	exit 1
}

ensure() {
	stamp=$(grep -v '^version' "$here/pyproject.toml" | sha256sum | cut -c1-16)  # a version bump keeps it
	if [ -x "$venv/bin/python" ] && [ "$(cat "$venv/.stamp" 2>/dev/null)" = "$stamp" ] \
		&& "$venv/bin/python" -c 'import tide_runtime, pytest, build' 2>/dev/null; then
		return
	fi
	python=$(pick_python)
	echo "dev-env: making $venv with $("$python" -V 2>&1) for $here" >&2
	rm -rf "$venv"
	mkdir -p "$(dirname "$venv")"
	"$python" -m venv "$venv"
	"$venv/bin/python" -m pip install --quiet --upgrade pip
	"$venv/bin/python" -m pip install --quiet -e "$here[dev,controller,daemon,telegram]" build twine
	echo "$stamp" > "$venv/.stamp"
}

command=${1:-test}
[ $# -gt 0 ] && shift
ensure
case "$command" in
	test) cd "$here" && exec "$venv/bin/python" -m pytest -q -p no:cacheprovider "${@:-tests/}" ;;
	build) cd "$here" && PATH="$venv/bin:$PATH" exec make build ;;
	bin) echo "$venv/bin" ;;
	python) exec "$venv/bin/python" "$@" ;;
	*) echo "usage: $0 test [pytest args] | build | bin | python [args]" >&2; exit 2 ;;
esac
