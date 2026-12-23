#!/bin/bash
# Every launch alias of fn_miadi.sh loads the plugins teams/launches.json names in the orchestration kit, each
# once, and each folder holds a plugin (jgwill/Miadi#1267). It starts no agent: `claude` is a function here.
#   scripts/fn_miadi-launches.test.sh        MIADI_ORCHESTRATION_KIT_ROOT names the kit to read
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export MIADI_ORCHESTRATION_KIT_ROOT="${MIADI_ORCHESTRATION_KIT_ROOT:-/workspace/repos/jgwill/miadi-orchestration-kit}"
export KIT_CLAUDE="$MIADI_ORCHESTRATION_KIT_ROOT/claude" MIADI_SRC="$(dirname "$here")"
launches="$MIADI_ORCHESTRATION_KIT_ROOT/teams/launches.json"
[ -f "$launches" ] || { echo "no $launches"; exit 2; }
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
{
	echo 'shopt -s expand_aliases'
	echo 'claude() { printf "%s|%s" "$LAUNCH" "$MIADI_LAUNCH_ALIAS"; while [ $# -gt 0 ]; do [ "$1" = --plugin-dir ] && printf "|%s" "$2"; shift; done; echo; }'
	echo 'claudeyolo() { MIADI_LAUNCH_ALIAS="${MIADI_LAUNCH_ALIAS:-claudeyolo}" claude "$@" --dangerously-skip-permissions; }'
	echo "source $here/fn_miadi.sh >/dev/null 2>&1"
	echo 'unset MIADI_LAUNCH_ALIAS'
	jq -r '(.launches[].name), (.same_as | keys[]), "miaclaudeyolo"' "$launches" | while read -r name; do
		printf 'LAUNCH=%s\n%s\n' "$name" "$name"
	done
} >"$work/run.sh"
# The kit under test, not the paths fn_miadi.sh writes whole for the shared checkout.
bash "$work/run.sh" | sed "s#/workspace/repos/jgwill/miadi-orchestration-kit/claude#$KIT_CLAUDE#g" >"$work/got"
python3 - "$launches" "$work/got" <<'PY'
import json, os, sys
data, kit, bad = json.load(open(sys.argv[1])), os.environ["KIT_CLAUDE"], []
want = {l["name"]: l["plugins"] for l in data["launches"]}
want.update({name: want[of] for name, of in data["same_as"].items()})
got = {}
for line in open(sys.argv[2]):
    name, alias, *dirs = line.rstrip("\n").split("|")
    got[name] = [os.path.relpath(d, kit) for d in dirs]
    if len(set(dirs)) != len(dirs):
        bad.append(f"{name} loads a plugin twice: {got[name]}")
    bad += [f"{name} loads {d}, which holds no plugin" for d in dirs if not os.path.isfile(f"{d}/.claude-plugin/plugin.json")]
    if not alias:
        bad.append(f"{name} carries no MIADI_LAUNCH_ALIAS")
bad += [f"{name}: launches.json says {plugins}, the alias loads {got.get(name)}" for name, plugins in want.items() if got.get(name) != plugins]
print("\n".join(bad) or f"ok: {len(got)} launches, each plugin once, as teams/launches.json says")
sys.exit(bool(bad))
PY
