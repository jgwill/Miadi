# /etc/profile.d/miadi-host-carry.sh: says in a new terminal that the factory's copy off this host
# has not completed for two days. Silent otherwise, and in any shell without a person in front of it.
# Installed by scripts/ops/miadi-host-carry.py (jgwill/Miadi#861).
case $- in *i*)
	_miadi_watch="${MIADI_CARRY_WATCH:-/var/lib/miadi-host-carry}"
	if [ -t 1 ] && [ -e "$_miadi_watch/complete" ] && [ -z "$(find "$_miadi_watch/complete" -mmin -2880 2>/dev/null)" ]; then
		echo "miadi: the factory's daily copy off this host has not completed since $(date -r "$_miadi_watch/complete" '+%Y-%m-%d %H:%M')."
		[ -r "$_miadi_watch/last" ] && sed 's/^/miadi:   /' "$_miadi_watch/last"
		echo "miadi:   journalctl -u miadi-host-carry, then sudo /usr/local/lib/miadi-host-carry/miadi-host-carry.py status"
	fi
	unset _miadi_watch
	;;
esac
