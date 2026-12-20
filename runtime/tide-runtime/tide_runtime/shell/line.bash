# The shell hands tide its unsent line, whole and exact, when tide asks.
#
# tide used to read that line from the screen. A resize makes readline draw a long line again over its
# old drawing, so the screen held it twice, or held half of it, and after a reboot tide typed back what
# it had read. Only the shell knows its line: bash keeps it in READLINE_LINE.
#
# tide asks with Ctrl-X Ctrl-^, a key readline leaves unbound, after writing <lines>/<pid>.ask. Without
# that file the key does nothing. The answer goes to <lines>/<pid>.line, which tide deletes once read.
# After a restore tide gives the line back the same way, in <lines>/<pid>.put: never with Enter.
# <lines> is ~/.miadi/navigator/drafts/lines, 0700. See tide_runtime/shell_line.py.
#
# Sourced by interactive bash 4.3 or later inside tmux: /etc/profile.d/miadi-tide-line.sh (package
# miadi-tide) and jgwill/Miadi scripts/fn_miadi.sh. Sourcing it twice is harmless.

[[ $- == *i* && -n ${TMUX:-} && -n ${HOME:-} ]] || return 0
((BASH_VERSINFO[0] > 4 || (BASH_VERSINFO[0] == 4 && BASH_VERSINFO[1] >= 3))) || return 0

__tide_lines=${MIADI_HOME:-$HOME/.miadi/navigator}/drafts/lines

__tide_line() {
	local ask=
	{ read -r ask <"$__tide_lines/$$.ask"; } 2>/dev/null
	[[ -n $ask ]] || return 0
	if [[ $ask == *' put'* ]]; then # the words a restore gives back, taken whole; nothing is run
		IFS= read -r -d '' READLINE_LINE <"$__tide_lines/$$.put"
		local LC_ALL=C # bash 5.1 counts READLINE_POINT in bytes, and holds it at the line's end
		READLINE_POINT=${#READLINE_LINE}
	fi
	# The screen shows a stale drawing: clear it, and readline draws the line once, as Ctrl-L does.
	[[ $ask == *' repaint'* ]] && printf '\e[H\e[2J'
	printf '%s' "$READLINE_LINE" >|"$__tide_lines/$$.line" && printf '%s\n' "$ask" >|"$__tide_lines/$$.done"
} 2>/dev/null

# Say that this very process (its pid and start time, on this boot) answers the key, so tide never
# sends it to a shell that would not.
__tide_declare() {
	local stat= boot= map
	local -a field=()
	{ read -r stat <"/proc/$$/stat"; } 2>/dev/null
	{ read -r boot </proc/sys/kernel/random/boot_id; } 2>/dev/null
	IFS=' ' read -r -a field <<<"${stat##*) }"
	[[ ${field[19]:-} =~ ^[0-9]+$ ]] || return 0
	[[ -d $__tide_lines ]] || (umask 077 && mkdir -p "$__tide_lines") 2>/dev/null || return 0
	[[ -O $__tide_lines && ! -L $__tide_lines ]] || return 0
	for map in emacs-standard vi-insert vi-command; do
		bind -m "$map" -x '"\C-x\C-^": __tide_line' 2>/dev/null || return 0
	done
	printf '%s %s\n' "${field[19]}" "$boot" >|"$__tide_lines/$$.shell"
} 2>/dev/null

__tide_declare
unset -f __tide_declare
return 0
