for d in  \
	/src/coaia-spiral \
	/src/mcp-coaia-sequential-thinking/ \
	/src/mcp-structural-sequential-thinking/ \
	/src/coaia-memory 
	do 
	(cd $d && b=$(git branch|awk '{print $2}') && r=$(cat .git/config|grep github|awk '{print $3}') && echo "$b"$'\t\t'"$r  $d")
done
