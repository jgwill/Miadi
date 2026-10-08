

# this is meant to contains stuff that regards Miadi and are currently located into `/opt/binscripts/scripts/fn_*` whatever fuck they are, if they relate to miadi-factory we would change `/opt/binscripts/load.sh` to 'source $MIADI_SRC/scripts/fn_miadi.sh' and we might subdivide and have a functions folder organize really well etc....
# Also, there so much into `/opt/binscripts/etc/bash_env_common` regarding 'MIADI_*' export variable that we'll have to think one day to migrate in here... I'll want a new aliases  in `/opt/binscripts/etc/bash_aliases_common` when that happen 'vimiadienv' so that it edits and does what aliases such as 'vienv' and 'vialias' does....
#

# ── Forge ────────────────────────────────────────────────────────────────────
# miadi_forge [status|open|close] — read or flip Forge:Open through /api/forge-state.
# A closed forge shows Forge:Closed.Content on /forge and stops GitHub STC events
# from steering the stcbot seat (lib/stc/steering.ts). The route asks for the
# forge_toggle permission: the writer token holds it.
# Token: MIADI_FORGE_TOKEN, else MIADI_API_TOKEN_WRITER, else the repo .env.
# Base: MIADI_API_BASE, else http://127.0.0.1:3335.
miadi_forge() {
	local action="${1:-status}" base="${MIADI_API_BASE:-http://127.0.0.1:3335}" tok body
	tok="${MIADI_FORGE_TOKEN:-${MIADI_API_TOKEN_WRITER:-}}"
	if [ -z "$tok" ]; then
		local env_file
		env_file="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/.env"
		[ -f "$env_file" ] && tok=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$env_file" | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
	fi
	case "$action" in
		status) body="" ;;
		open)   body='{"state":true}' ;;
		close)  body='{"state":false}' ;;
		*) echo "usage: miadi_forge [status|open|close]" >&2; return 2 ;;
	esac
	if [ -z "$body" ]; then
		curl -sS "$base/api/forge-state" -H "Authorization: Bearer $tok"
	else
		curl -sS -X POST "$base/api/forge-state" -H "Authorization: Bearer $tok" \
			-H "Content-Type: application/json" -d "$body"
	fi
	echo
}
alias forgestatus='miadi_forge status'
alias forgeopen='miadi_forge open'
alias forgeclose='miadi_forge close'
