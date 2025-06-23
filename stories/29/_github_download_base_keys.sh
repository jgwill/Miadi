
# these are the keys that I think the Workflow API creates, it download them so we can observe their content
for k in github:events:queue github:subscribers:issue_comment github:subscribers:issues github:subscribers:pull_request github:subscribers:push github:subscribers:workflow.completed github:subscribers:workflow.started github:subscribers:workflow.updated;do tgg $k;done

echo "Now downloads what is related to workflow runs which I am discovering is different than github webhooks"
for k in $(tushell scan-keys --pattern 'workflow*' -S);do 
	tgg $k
done


