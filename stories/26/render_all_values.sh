for f in $(ls *.json);do 
    ff=${f%.*}
    echo "## $ff  "
    cat $f|jq -r '.value'
    echo "  "
done



