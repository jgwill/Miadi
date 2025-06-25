namespace_root="Workspace.jgwill.Miadi:26.Story.DataPoints."

for k in $(tushell scan-keys --pattern $namespace_root'*' -S);
    do 
        if [ ! -e "$k.json" ];then
            tushell get-memory --jkey "$k" 
        fi
        
done
