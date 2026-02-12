. _env.sh
#pre_session_id_PR_81__251015=08bcb8bf-7f89-4f0a-9581-815b57d10512
s=$pre_session_id_PR_81__251015
session_root_dir="$(pwd)/i"
ps="$session_root_dir/$s"

issue_id=137
owner=jgwill
repo=src
pre_pull_request_related=81
pull_request_id=87

ns="Workspace.$owner.$repo:$issue_id"

EAST_PRE_LAUNCHER_BASH_SCRIPT="PRE-LAUNCH__session_id_PR_81__251015.sh2miadi.sh"
EAST_POST_LAUNCHER_BASH_SCRIPT="POST-LAUNCH__session_id_PR_81__251015.sh2miadi.sh"

WEST_LAUNCHER_BASH_SCRIPT="LAUNCH__session_id_PR_81__251015.sh"

#. /opt/binscripts/load.sh

for f in $(cd $ps && ls *md);do
	thpmf "$ns:session:$s:docs:$f" "$ps/$f"
done


