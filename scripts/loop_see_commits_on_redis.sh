for k in $(ths Workspace.jgwill.Miadi*commit*);do echo "------ $k --------";thg $k --json |jq -r .value.agentData.push.commit.message;echo "-----------------------";done
