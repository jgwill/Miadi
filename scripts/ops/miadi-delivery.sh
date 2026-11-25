#!/usr/bin/env bash
# miadi-delivery.sh — every first-party release reaches each place that runs it.
#
# A publish puts a version on a registry. This sweep carries it to the places
# that run it, on gaia and on ilex, and lists what needs a decision in held.md.
# The daily timer runs it, and an agent runs it as the last step of any publish
# (skill: miadi-factory-delivery). Issue: jgwill/Miadi#724.
#
# Usage: miadi-delivery.sh [--dry-run] [--accept-uncommitted] [--no-post] [--only <part>]
#   --dry-run             report only, change nothing
#   --accept-uncommitted  ship the uncommitted app/ and packages/ paths named in the output.
#                         Without it the :3335 rebuild runs only when those paths are the
#                         ones the last build shipped (the timer never passes it).
#   --no-post             do not comment on the delivery issue when held.md changes
#   --only <part>         one part: kit ilex-kit app globals wheel gmtermux apt ironsilk unpublished
#   --install-timer       install and start the daily timer (etc/miadi-delivery.{service,timer})
#
# Moves (inside ranges and pins the factory owns):
#   kit        the kit plugins' MCP pins              the kit's scripts/kit-mcp-upgrade.sh
#   ilex-kit   ilex's kit checkout                    git merge --ff-only origin/main
#   app        :3335's first-party deps               miadi-refresh.sh, then the manifests are committed
#   globals    first-party npm CLIs                   gaia (mia, jgi) and ilex
#   wheel      the ilex wheel                         ~/scripts/mw-fw-upgrade.sh on ilex, detached
#   apt        installed miadi* debs on gaia          apt-get install --only-upgrade
#   ironsilk   jgi's conda; the daemon is miadi-tide   pip install ironsilk==<PyPI> in jgi's conda only;
#              (apt part), never a private venv          the daemon's ironsilk moves with the miadi-tide deb
# Holds (written to held.md, posted to the issue when the list changes):
#   range jumps, versions committed but not published, gmtermux ranges, a deb that
#   carries an older ironsilk, registry drift, an unreachable host, a failed step.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${MIADI_PROJECT_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
KIT="${MIADI_ORCHESTRATION_KIT_ROOT:-/workspace/repos/jgwill/miadi-orchestration-kit}"
ISSUE="${MIADI_DELIVERY_ISSUE:-jgwill/Miadi#724}"
ILEX="${MIADI_DELIVERY_ILEX_HOST:-ilex}"
# The venv miadi-tide builds behind /usr/bin/tide: the one the daemon runs (jgwill/Miadi#1081).
TIDE_DEB_VENV=/usr/lib/miadi-tide/tide-runtime
JGI_PIP="${MIADI_DELIVERY_JGI_PIP:-/home/jgi/anaconda3/bin/pip}"
STATE="${XDG_STATE_HOME:-$HOME/.local/state}/miadi-delivery"
SCOPE='^(@miadi/|@medicine-wheel/|mia-co$|passages$|coaiajs$)'

DRY=0 ACCEPT=0 POST=1 ONLY=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --accept-uncommitted) ACCEPT=1 ;;
    --no-post) POST=0 ;;
    --only) ONLY="$2"; shift ;;
    --install-timer)
      mkdir -p "$HOME/.config/systemd/user"
      for u in miadi-delivery.service miadi-delivery.timer; do install -m 0644 "$SCRIPT_DIR/etc/$u" "$HOME/.config/systemd/user/$u"; done
      systemctl --user daemon-reload && systemctl --user enable --now miadi-delivery.timer \
        && systemctl --user list-timers miadi-delivery.timer --no-pager; exit $? ;;
    -h|--help) sed -n '2,/^set -uo/p' "$0" | grep '^#' | cut -c3-; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done
mkdir -p "$STATE"

HELD=()
FAILED=0
say()  { printf '%-10s %s\n' "$1" "$2"; }
hold() { HELD+=("**$1**: $2"); printf '%-10s HELD %s\n' "$1" "$2"; }
fail() { FAILED=1; hold "$1" "FAILED $2"; }
want() { [ -z "$ONLY" ] || [ "$ONLY" = "$1" ]; }
ilex() { timeout 120 ssh -o BatchMode=yes -o ConnectTimeout=10 "$ILEX" "bash -lc $(printf '%q' "$1")"; }

# semver helpers: gt A B, sat RANGE V (^, ~, exact), maxsat RANGE V1 V2 ...
SEMVER='
const p=v=>{const m=String(v).match(/(\d+)\.(\d+)\.(\d+)(-[\w.]+)?/);return m?[+m[1],+m[2],+m[3],m[4]||""]:null};
const cmp=(a,b)=>{a=p(a);b=p(b);for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]-b[i];if(a[3]===b[3])return 0;return a[3]===""?1:b[3]===""?-1:(a[3]<b[3]?-1:1)};
const sat=(r,v)=>{r=String(r).trim();const b=r.replace(/^[\^~=]/,"");const x=p(b),y=p(v);if(!x||!y)return false;
 if(cmp(v,b)<0)return false;if(r[0]==="^"){if(x[0]>0)return y[0]===x[0];if(x[1]>0)return y[0]===0&&y[1]===x[1];return cmp(v,b)===0}
 if(r[0]==="~")return y[0]===x[0]&&y[1]===x[1];return cmp(v,b)===0};
const [op,...a]=process.argv.slice(1);
if(op==="gt")process.exit(cmp(a[0],a[1])>0?0:1);
if(op==="sat")process.exit(sat(a[0],a[1])?0:1);'
gt()  { node -e "$SEMVER" gt "$1" "$2"; }
sat() { node -e "$SEMVER" sat "$1" "$2"; }

declare -A LATEST
latest() {
  if [ -z "${LATEST[$1]+x}" ]; then LATEST[$1]=$(npm view "$1" version --prefer-online 2>/dev/null </dev/null); fi
  printf '%s' "${LATEST[$1]}"
}
# "name version" for every first-party global in an `npm ls -g --json` on stdin
first_party_globals() {
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const d=(JSON.parse(s||"{}").dependencies)||{};
    for(const[k,v]of Object.entries(d))if(new RegExp(process.argv[1]).test(k))console.log(k,v.version)})' "$SCOPE"
}

# --- kit: the plugins' MCP pins ---------------------------------------------
part_kit() {
  local out rc
  if [ "$DRY" = 1 ]; then out=$("$KIT/scripts/kit-mcp-upgrade.sh" --dry-run 2>&1); rc=$?
  else out=$("$KIT/scripts/kit-mcp-upgrade.sh" --ref "$ISSUE" --ref jgwill/miadi-orchestration-kit#64 2>&1); rc=$?; fi
  printf '%s\n' "$out" | grep -E "moves|ERROR|plugin |committed|pushed|shadows.*not|Every pin" | while read -r l; do say kit "$l"; done
  [ $rc = 0 ] || fail kit "kit-mcp-upgrade.sh exited $rc: $(printf '%s\n' "$out" | grep ERROR | head -1)"
  [ "$DRY" = 1 ] || [ $rc != 0 ] || say kit "pins current"
}

# --- ilex-kit: the checkout ilex loads the plugins from ----------------------
part_ilex_kit() {
  local out
  out=$(ilex 'K=$MIADI_ORCHESTRATION_KIT_ROOT; git -C "$K" fetch -q origin && echo "behind $(git -C "$K" rev-list --count HEAD..origin/main) ahead $(git -C "$K" rev-list --count origin/main..HEAD)"') \
    || { hold ilex-kit "ilex unreachable or its kit checkout cannot fetch"; return; }
  say ilex-kit "$out"
  case "$out" in "behind 0 "*) return ;; esac
  case "$out" in *"ahead 0") ;; *) hold ilex-kit "ilex's kit checkout has commits origin lacks: $out"; return ;; esac
  [ "$DRY" = 1 ] && return
  ilex 'git -C "$MIADI_ORCHESTRATION_KIT_ROOT" merge -q --ff-only origin/main && git -C "$MIADI_ORCHESTRATION_KIT_ROOT" log -1 --format="now %h %s"' \
    | while read -r l; do say ilex-kit "$l"; done || fail ilex-kit "fast-forward refused"
}

# --- app: :3335 -----------------------------------------------------------
part_app() {
  cd "$PROJECT_DIR" || { fail app "no $PROJECT_DIR"; return; }
  local stale=() jump=() n r inst lat
  while read -r n r inst; do
    lat=$(latest "$n"); [ -n "$lat" ] || continue
    [ "$inst" = "$lat" ] && continue
    if sat "$r" "$lat"; then stale+=("$n $inst->$lat"); else jump+=("$n $r ($lat published)"); fi
  done < <(node -e 'const j=require("./package.json"),fs=require("fs");const d={...j.dependencies,...j.devDependencies};
    for(const[k,r]of Object.entries(d)){if(!new RegExp(process.argv[1]).test(k)||String(r).startsWith("workspace:"))continue;
      let v="-";try{v=JSON.parse(fs.readFileSync("node_modules/"+k+"/package.json","utf8")).version}catch(e){}console.log(k,r,v)}' "$SCOPE")
  [ ${#jump[@]} -eq 0 ] || hold app "range jump, needs miadi-refresh.sh --latest and a test: ${jump[*]}"
  if [ ${#stale[@]} -eq 0 ]; then say app "first-party deps current"; return; fi
  say app "${#stale[@]} behind inside their ranges: ${stale[*]}"
  [ "$DRY" = 1 ] && return

  local manifests ships baseline="$STATE/app-uncommitted.txt"
  manifests=$(git status --porcelain -- package.json pnpm-lock.yaml 'packages/*/package.json')
  [ -z "$manifests" ] || { hold app "manifests already carry uncommitted changes, refresh not run: $(echo $manifests)"; return; }
  ships=$(git status --porcelain -- app packages | sort)
  if [ -n "$ships" ]; then
    say app "a prod build ships $(printf '%s\n' "$ships" | wc -l) uncommitted paths under app/ and packages/ (list: $STATE/app-uncommitted.now)"
    printf '%s\n' "$ships" > "$STATE/app-uncommitted.now"
    if [ "$ACCEPT" = 0 ] && ! cmp -s "$STATE/app-uncommitted.now" "$baseline"; then
      hold app "uncommitted paths under app/ or packages/ changed since the last build, refresh not run: $(diff <(cat "$baseline" 2>/dev/null) "$STATE/app-uncommitted.now" | grep '^>' | cut -c3- | head -8 | tr '\n' ' ')"
      return
    fi
  fi
  local log="$STATE/refresh-$(date +%y%m%d%H%M).log"
  if ! "$SCRIPT_DIR/miadi-refresh.sh" > "$log" 2>&1; then fail app "miadi-refresh.sh failed, log $log: $(tail -2 "$log" | tr '\n' ' ')"; return; fi
  say app "$(grep -E '✓ (Healthy|Build complete)' "$log" | tr '\n' ' ')"
  printf '%s\n' "$ships" > "$baseline"
  local changed
  changed=$(git status --porcelain -- package.json pnpm-lock.yaml 'packages/*/package.json' | awk '{print $2}')
  [ -n "$changed" ] || return
  # shellcheck disable=SC2086
  if git commit -q -m "deps: first-party packages at their published versions (${#stale[@]} moved) #${ISSUE##*#}" \
       -m "$(printf '%s\n' "${stale[@]}")" -m "miadi-refresh.sh rebuilt and restarted :3335." -m "Ref: $ISSUE" -- $changed; then
    say app "committed $(git rev-parse --short HEAD)"
    git push -q origin HEAD 2>/dev/null || { git pull -q --no-rebase --no-edit origin "$(git rev-parse --abbrev-ref HEAD)" && git push -q origin HEAD; } \
      && say app "pushed" || hold app "the manifests commit is not pushed: origin conflicts"
  else fail app "commit of $changed failed"; fi
}

# --- globals: first-party npm CLIs ----------------------------------------
globals_on() {  # <label> <npm ls json> <install command prefix>
  local label=$1 json=$2 prefix=$3 n v lat stale=()
  while read -r n v; do
    [ -n "$n" ] || continue
    lat=$(latest "$n"); [ -n "$lat" ] && [ "$v" != "$lat" ] && gt "$lat" "$v" && stale+=("$n@$lat")
  done < <(printf '%s' "$json" | first_party_globals)
  if [ "$label" = ilex ]; then local s=(); for n in "${stale[@]}"; do case "$n" in @medicine-wheel/app@*|@medicine-wheel/mcp@*) ;; *) s+=("$n");; esac; done; stale=("${s[@]}"); fi
  if [ ${#stale[@]} -eq 0 ]; then say globals "$label current"; return; fi
  say globals "$label behind: ${stale[*]}"
  [ "$DRY" = 1 ] && return
  local out
  out=$($prefix "npm i -g --prefer-online ${stale[*]}" 2>&1) && say globals "$label installed ${#stale[@]}" \
    || fail globals "$label npm i -g failed: $(printf '%s\n' "$out" | grep -m1 -E 'ERR|error')"
}
gaia_mia() { bash -lc "$1"; }
gaia_jgi() { sudo -n -u jgi -i bash -lc "$1"; }
part_globals() {
  globals_on gaia:mia "$(npm ls -g --depth=0 --json 2>/dev/null)" gaia_mia
  local j; j=$(gaia_jgi 'npm ls -g --depth=0 --json 2>/dev/null') && globals_on gaia:jgi "$j" gaia_jgi || hold globals "gaia:jgi not reachable through sudo -n"
  j=$(ilex 'npm ls -g --depth=0 --json 2>/dev/null') && globals_on ilex "$j" ilex || hold globals "ilex unreachable"
}

# --- wheel: the ilex medicine wheel ----------------------------------------
part_wheel() {
  local v lat; lat=$(latest @medicine-wheel/app)
  v=$(ilex 'npm ls -g --depth=0 --json 2>/dev/null' | first_party_globals | awk '$1=="@medicine-wheel/app"{print $2}') || { hold wheel "ilex unreachable"; return; }
  if [ "$v" = "$lat" ]; then say wheel "ilex @medicine-wheel/app $v current"; return; fi
  say wheel "ilex @medicine-wheel/app $v, registry $lat"
  [ "$DRY" = 1 ] && return
  [ -n "$(latest @medicine-wheel/mcp)" ] || { hold wheel "@medicine-wheel/mcp not on the registry yet"; return; }
  local dry; dry=$(ilex '~/scripts/mw-fw-upgrade.sh --dry-run' 2>&1) || { hold wheel "mw-fw-upgrade.sh --dry-run refused: $(printf '%s\n' "$dry" | tail -1)"; return; }
  ilex 'mkdir -p ~/.cache/miadi-workbench && cd ~ && nohup setsid ./scripts/mw-fw-upgrade.sh > ~/.cache/miadi-workbench/upgrade-$(date +%y%m%d%H%M).out 2>&1 < /dev/null &' >/dev/null 2>&1
  say wheel "mw-fw-upgrade.sh started on ilex, detached; the next sweep reads its version"
}

# --- gmtermux: what the ilex portals run -------------------------------------
part_gmtermux() {
  local out
  out=$(ilex 'cd ~ && node -e "const j=require(\"./package.json\");for(const[k,r]of Object.entries(j.dependencies||{}))if(/^@miadi\\//.test(k)){let v=\"-\";try{v=require(\"./node_modules/\"+k+\"/package.json\").version}catch(e){}console.log(k,r,v)}"') \
    || { hold gmtermux "ilex unreachable"; return; }
  local n r v lat inside=() jump=()
  while read -r n r v; do
    [ -n "$n" ] || continue
    lat=$(latest "$n"); [ -n "$lat" ] && [ "$v" != "$lat" ] || continue
    if sat "$r" "$lat"; then inside+=("$n $v->$lat"); else jump+=("$n $r ($lat)"); fi
  done <<< "$out"
  [ ${#inside[@]} -eq 0 ] && [ ${#jump[@]} -eq 0 ] && { say gmtermux "@miadi/* current"; return; }
  hold gmtermux "miadisabelle/gmtermux behind, deliver with gmtermux-ilex-delivery. Inside ranges: ${inside[*]:-none}. Range jumps: ${jump[*]:-none}"
}

# --- apt: miadi* debs on gaia ----------------------------------------------
part_apt() {
  sudo -n apt-get update -qq >/dev/null 2>&1
  local p inst cand src up=()
  for p in $(dpkg-query -W -f '${db:Status-Abbrev} ${Package}\n' 'miadi*' 2>/dev/null | awk '$1=="ii"{print $2}'); do
    inst=$(dpkg-query -W -f '${Version}' "$p"); cand=$(apt-cache policy "$p" | awk '/Candidate/{print $2}')
    dpkg --compare-versions "$cand" gt "$inst" && up+=("$p") && say apt "$p $inst -> $cand"
  done
  for src in "$KIT"/packages/miadi/deb/*/DEBIAN/control; do
    p=$(awk '/^Package:/{print $2}' "$src"); inst=$(awk '/^Version:/{print $2}' "$src")
    cand=$(apt-cache policy "$p" 2>/dev/null | awk '/Candidate/{print $2}')
    [ -n "$cand" ] && [ "$cand" != "(none)" ] && dpkg --compare-versions "$inst" gt "$cand" \
      && hold apt "$p $inst is in the kit but apt serves $cand: build and publish it (kit packages/miadi/deb/AGENTS.md)"
  done
  local deb pypi carried
  pypi=$(curl -s https://pypi.org/pypi/ironsilk/json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).info.version)}catch(e){}})')
  cand=$(apt-cache policy miadi-tide 2>/dev/null | awk '/Candidate/{print $2}')
  deb="$KIT/packages/miadi/deb/dist/miadi-tide_${cand}_amd64.deb"
  if [ -f "$deb" ] && [ -n "$pypi" ]; then
    carried=$(dpkg-deb --fsys-tarfile "$deb" | tar -t | sed -n 's#.*/ironsilk-\([0-9.]*\)-py3.*#\1#p' | head -1)
    [ "$carried" = "$pypi" ] || hold apt "miadi-tide $cand carries ironsilk $carried, PyPI has $pypi: bump miadi-tide, build, test, publish"
  fi
  # miadi-chronicle-client's MCP servers follow the episode kit plugin's pins. kit-mcp-upgrade.sh moves
  # the plugin; the deb drifted behind it unseen twice (jgwill/miadi-orchestration-kit#94).
  local spec drift=()
  for spec in $(grep -oE '@(miadi|medicine-wheel)/[a-z-]+@[0-9][0-9.]*' "$KIT/claude/miadi-chronicle-episode-kit/.mcp.json" 2>/dev/null | sort -u); do
    grep -qxF "$spec" "$KIT/packages/miadi/deb/prep/miadi-chronicle-client.packages" || drift+=("$spec")
  done
  [ ${#drift[@]} -eq 0 ] || hold apt "miadi-chronicle-client does not pin the plugin's ${drift[*]}: move prep/miadi-chronicle-client.packages, bump, build, test, publish"
  [ ${#up[@]} -eq 0 ] && { say apt "installed miadi* debs current"; return; }
  [ "$DRY" = 1 ] && return
  sudo -n apt-get install -y -qq --only-upgrade --no-install-recommends "${up[@]}" >/dev/null 2>&1 \
    && say apt "upgraded ${up[*]}" || fail apt "apt-get install --only-upgrade ${up[*]} failed"
}

# --- ironsilk: the tide runtime ----------------------------------------------
part_ironsilk() {
  local pypi local_v d j
  pypi=$(curl -s https://pypi.org/pypi/ironsilk/json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).info.version)}catch(e){}})')
  [ -n "$pypi" ] || { hold ironsilk "PyPI unreachable"; return; }
  local_v=$(sed -n 's/^version = "\(.*\)"/\1/p' "$PROJECT_DIR/runtime/tide-runtime/pyproject.toml")
  gt "$local_v" "$pypi" && hold ironsilk "$local_v is committed in runtime/tide-runtime, PyPI has $pypi: publish it (runtime/tide-runtime/RELEASE.md, upload as jgi)"
  # The daemon runs miadi-tide's venv, which only the deb moves: bump miadi-tide (the apt part holds
  # it when the deb carries an older ironsilk). A pip install into another venv is a second install
  # that drifts from the deb. On 2026-11-25 a user unit in ~/.config/systemd/user still ran
  # ~/.local/share/tide-runtime/venv, and this part upgraded that venv instead (jgwill/Miadi#1081).
  local unit exec_path
  d=$("$TIDE_DEB_VENV/bin/python" -c 'import tide_runtime as t; print(t.__version__)' 2>/dev/null)
  j=$(sudo -n -u jgi "$JGI_PIP" show ironsilk 2>/dev/null | awk '/^Version/{print $2}')
  unit=$(systemctl --user show tide-runtime.service -p FragmentPath --value 2>/dev/null)
  exec_path=$(systemctl --user show tide-runtime.service -p ExecStart --value 2>/dev/null | sed -n 's/.*path=\([^ ;]*\).*/\1/p')
  say ironsilk "PyPI $pypi, miadi-tide venv ${d:-none}, jgi conda ${j:-none}, daemon runs ${exec_path:-nothing} ($unit)"
  if [ -n "$exec_path" ] && [ "$exec_path" != /usr/bin/tide ]; then
    hold ironsilk "tide-runtime.service runs $exec_path from $unit, not miadi-tide's /usr/bin/tide: move that unit aside, daemon-reload, enable the packaged one"
  fi
  if [ -n "$d" ] && gt "$pypi" "$d"; then
    hold ironsilk "miadi-tide's venv has ironsilk $d, PyPI has $pypi: bump miadi-tide, build, test, publish, apt upgrade (kit packages/miadi/deb/AGENTS.md)"
  fi
  [ "$DRY" = 1 ] && return
  if [ -n "$j" ] && gt "$pypi" "$j"; then
    sudo -n -u jgi "$JGI_PIP" install -q -U --no-cache-dir "ironsilk==$pypi" && say ironsilk "jgi conda $pypi" || fail ironsilk "jgi conda upgrade failed"
  fi
}

# --- unpublished: versions committed but not on npm, and registry drift --------
part_unpublished() {
  local f n v lat
  for f in "$PROJECT_DIR"/packages/*/package.json "$PROJECT_DIR"/packages/*/js/package.json; do
    read -r n v < <(node -e 'const j=require(process.argv[1]);if(!j.private&&j.name)console.log(j.name,j.version)' "$f")
    [ -n "${n:-}" ] || continue
    lat=$(latest "$n")
    if [ -z "$lat" ]; then hold unpublished "$n $v has never been published: publish it or mark it private"
    elif gt "$v" "$lat"; then hold unpublished "$n $v is committed, npm has $lat: publish it (packages/AGENTS.md)"; fi
    n=""
  done
  node "$SCRIPT_DIR/verify-published-deps.mjs" 2>/dev/null | grep '⚠' | head -10 | while read -r l; do echo "$l"; done > "$STATE/drift.txt"
  while read -r l; do [ -n "$l" ] && hold unpublished "drift: $l"; done < "$STATE/drift.txt"
  say unpublished "checked $(ls "$PROJECT_DIR"/packages/*/package.json | wc -l) packages"
}

# One function, so bash has read all of it before it runs: an edit to this file
# during a run cannot shift what the run executes next.
main() {
echo "miadi-delivery $(date --iso-8601=seconds) $([ "$DRY" = 1 ] && echo dry-run)"
want kit         && part_kit
want ilex-kit    && part_ilex_kit
want app         && part_app
want globals     && part_globals
want wheel       && part_wheel
want gmtermux    && part_gmtermux
want apt         && part_apt
want ironsilk    && part_ironsilk
want unpublished && part_unpublished

# held.md: one place a person reads; posted to the issue when it changes.
if [ -z "$ONLY" ]; then
  { echo "# Held by the delivery sweep, $(date '+%F %H:%M') on $(hostname)"; echo
    if [ ${#HELD[@]} -eq 0 ]; then echo "Nothing held. Every release has reached the places that run it."
    else printf -- '- %s\n' "${HELD[@]}"; fi; } > "$STATE/held.md"
  sum=$(sed 1d "$STATE/held.md" | sha256sum | cut -c1-16)
  if [ "$DRY" = 0 ] && [ "$POST" = 1 ] && [ "$sum" != "$(cat "$STATE/held.posted" 2>/dev/null)" ]; then
    { echo "<!-- miadi-delivery -->"; cat "$STATE/held.md"; echo; echo "Written by \`scripts/ops/miadi-delivery.sh\`. Each line needs a decision or a release the sweep does not make by itself."; } \
      | gh issue comment "${ISSUE##*#}" -R "${ISSUE%#*}" --body-file - >/dev/null && echo "$sum" > "$STATE/held.posted" && echo "posted held list to $ISSUE"
  fi
  echo "held: ${#HELD[@]} ($STATE/held.md)"
fi
}
main; exit $FAILED
