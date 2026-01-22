session_id="84ad8cf1-54a7-445c-ac7f-a27475105c68"
session_name="milestone-session-dedup-continuation-260116"
session_title="🎯 Milestone Session Tracking: From 4 Duplicates to Continuous Context"
session_user="jgi"
if [ "$USER" != "$session_user" ];then 
	echo "You need to be connected to user $session_user to resume this session"
else
cd /src && \
	claude --resume $session_id $@

		
fi
