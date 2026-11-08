#!/usr/bin/env bash
# test_milestone_chain_helpers.sh
# Tests for handlers/milestone_chain_helpers.sh: the C10 guard (an empty root
# PDE is a failure) and the C3 memory resolve that follows "✅ Root PDE".
#
# Run: bash .github-hooks/tests/test_milestone_chain_helpers.sh
# Exit 0 = all assertions passed. Ref: jgwill/Miadi#239

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOKS_DIR="$(dirname "$SCRIPT_DIR")"
HELPER="$HOOKS_DIR/handlers/milestone_chain_helpers.sh"
MILESTONE_HOOK="$HOOKS_DIR/milestone"

PASS=0
FAIL=0
_ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# shellcheck source=/dev/null
source "$HELPER"

EMPTY=11111111-1111-4111-8111-111111111111
FULL=22222222-2222-4222-8222-222222222222
MISSING=33333333-3333-4333-8333-333333333333
WS="$TMP/ws"
mkdir -p "$WS/.pde/2609301742--$EMPTY" "$WS/.pde/2609301744--$FULL"
echo '{"result":{"directions":{"east":[],"south":[],"west":[],"north":[]},"actionStack":[],"ambiguities":[]}}' \
  > "$WS/.pde/2609301742--$EMPTY/pde-$EMPTY.json"
echo '{"result":{"directions":{"east":[{"text":"a"}],"south":[],"west":[],"north":[]},"actionStack":[],"ambiguities":[]}}' \
  > "$WS/.pde/2609301744--$FULL/pde-$FULL.json"

echo "▶ C10 guard"
if ! pde_has_content "$WS" "$EMPTY"; then _ok "empty directions and actions count as no content"; else _fail "empty PDE was accepted"; fi
if pde_has_content "$WS" "$FULL"; then _ok "one direction item counts as content"; else _fail "non-empty PDE was refused"; fi
if ! pde_has_content "$WS" "$MISSING"; then _ok "a missing record counts as no content"; else _fail "missing PDE was accepted"; fi

echo "▶ episodes named in a description"
ROOT="$TMP/chronicle"
mkdir -p "$ROOT/2026-09-27-episode-548-before-choosing-a-broker" \
         "$ROOT/2026-06-10-episode-045-miaco-loop" \
         "$ROOT/2026-01-01-episode-077-one" "$ROOT/2026-02-02-episode-077-two"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_named_in "The teams: T2 is led by the episode 548 session.")
[ "$got" = "2026-09-27-episode-548-before-choosing-a-broker" ] && _ok "'episode 548' resolves to its folder" || _fail "'episode 548' gave: $got"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_named_in "Part of miadi-chronicle://548.")
[ "$got" = "2026-09-27-episode-548-before-choosing-a-broker" ] && _ok "'miadi-chronicle://548' resolves to its folder" || _fail "'miadi-chronicle://548' gave: $got"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_named_in "see ep45 and 2026-09-27-episode-548-before-choosing-a-broker")
[ "$(printf '%s\n' "$got" | wc -l)" -eq 2 ] && _ok "ep45 (zero-padded folder) and a full folder name both resolve" || _fail "ep45 + folder gave: $got"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_named_in "episode 77 is on disk twice")
[ -z "$got" ] && _ok "a number matching two folders resolves to none" || _fail "ambiguous number gave: $got"
got=$(MIADI_CHRONICLE_ROOT="$ROOT" episodes_named_in "step 548 of the plan, keep 45 items")
[ -z "$got" ] && _ok "numbers not introduced by episode/ep are ignored" || _fail "stray numbers gave: $got"
got=$(MIADI_CHRONICLE_ROOT="" episodes_named_in "episode 548")
[ -z "$got" ] && _ok "no MIADI_CHRONICLE_ROOT, no episodes" || _fail "without a root gave: $got"

echo "▶ C3 memory resolve"
FAKE="$TMP/fake-miaco"
cat > "$FAKE" <<EOF
#!/usr/bin/env bash
printf 'MW_API_URL=%s\n' "\$MW_API_URL" > "$TMP/fake.env"
printf '%s\n' "\$@" > "$TMP/fake.args"
d=\$(find "$WS/.pde" -maxdepth 1 -type d -name "*$FULL")
echo '{"items":[{"status":"answered"},{"status":"inferred"},{"status":"inferred"},{"status":"open"}]}' > "\$d/memory-resolution.json"
EOF
chmod +x "$FAKE"
BEFORE_MW="${MW_API_URL-<unset>}"
MIADI_CHRONICLE_MW_URL="http://127.0.0.1:8040" run_pde_memory_resolve "$FAKE" "$WS" "$FULL" ep-a ep-b
grep -qx "MW_API_URL=http://127.0.0.1:8040" "$TMP/fake.env" && _ok "MW_API_URL comes from MIADI_CHRONICLE_MW_URL" || _fail "MW_API_URL was: $(cat "$TMP/fake.env")"
[ "$(tr '\n' ' ' < "$TMP/fake.args")" = "memory resolve --pde $FULL -e claude -w $WS --within ep-a ep-b " ] \
  && _ok "resolve arguments: --pde, engine claude, workdir, --within" || _fail "arguments were: $(tr '\n' ' ' < "$TMP/fake.args")"
[ "${MW_API_URL-<unset>}" = "$BEFORE_MW" ] && _ok "the caller's MW_API_URL is left as it was" || _fail "MW_API_URL changed in the caller: ${MW_API_URL-<unset>}"
( unset MIADI_CHRONICLE_MW_URL; run_pde_memory_resolve "$FAKE" "$WS" "$FULL" 2>/dev/null ); rc=$?
[ "$rc" -eq 2 ] && _ok "no MIADI_CHRONICLE_MW_URL refuses with exit 2" || _fail "without a wheel exit was $rc"
[ "$(pde_memory_counts "$WS" "$FULL")" = "answered=1 inferred=2 open=1" ] && _ok "counts read from memory-resolution.json" || _fail "counts were: $(pde_memory_counts "$WS" "$FULL")"

echo "▶ milestone hook wiring"
grep -q 'handlers/milestone_chain_helpers.sh' "$MILESTONE_HOOK" && _ok "hook sources the helpers" || _fail "hook does not source the helpers"
guard_line=$(grep -n 'pde_has_content "\$WORKSPACE_PATH" "\$OWNED_UUID"' "$MILESTONE_HOOK" | head -1 | cut -d: -f1)
reset_line=$(grep -n '"action\\":\\"reset-root' "$MILESTONE_HOOK" | head -1 | cut -d: -f1)
[ -n "$guard_line" ] && [ -n "$reset_line" ] && [ "$guard_line" -lt "$reset_line" ] \
  && _ok "the guard is checked before reset-root" || _fail "guard line $guard_line, reset-root line $reset_line"
root_line=$(grep -n '✅ Root PDE: \$OWNED_UUID' "$MILESTONE_HOOK" | head -1 | cut -d: -f1)
step_line=$(grep -n 'milestone_memory_step "\$MIACO_BIN"' "$MILESTONE_HOOK" | head -1 | cut -d: -f1)
[ -n "$root_line" ] && [ -n "$step_line" ] && [ "$step_line" -gt "$root_line" ] \
  && _ok "memory resolve runs after '✅ Root PDE'" || _fail "Root PDE line $root_line, step line $step_line"

echo ""
echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
