namespace_root="Workspace.jgwill.Miadi:26.Story.DataPoints."

for k in $(tushell scan-keys --pattern $namespace_root'*' -S);
    do 
        tushell get-memory --jkey "$k" 
done
