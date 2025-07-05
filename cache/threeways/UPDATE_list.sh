#!/bin/bash
#
#@stcgoal Exported list of changes and a file we can load somewhere....
#
#
TLID=$(tlid min)
NEW_LIST=__list.$TLID.txt

conda activate Miadi-46 && \
	cp _list.txt /tmp/_list.txt.previous && \
tushell --env /src/Miadi-46/.env scan-keys -S > _list.txt && cp _list.txt $NEW_LIST && \
diff /tmp/_list.txt.previous $NEW_LIST > _diff_list.$TLID.txt && \
tushell --env /src/Miadi-46/.env post-memory --key lib:diff --file _diff_list.$TLID.txt && \
mkdir -m data;for k in $(cat _diff_list.2507051419.txt | awk '{print $2}');do echo "# $k";echo '```json';(cd data && if [ ! -e "$k.json" ];then  tushell --env /src/Miadi-46/.env get-memory --jkey "$k";else echo "$k already exported";fi)&>/dev/null && (cat "data/$k.json"|jq .value||cat "data/$k.json");echo '```  ';echo "  ";echo "----";echo "  ";done |tee _diff_list.2507051419.content.md


