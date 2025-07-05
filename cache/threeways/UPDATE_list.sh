#!/bin/bash
#
#@stcgoal Exported list of changes and a file we can load somewhere....
#
#
TUSHELL_ENV_FILE=/src/Miadi-46/.env
CONDA_ENV_NAME=Miadi-46
export T="tushell --env $TUSHELL_ENV_FILE "


TLID=$(tlid min)
CURRENT_LIST=_list.txt
if [ ! -e $CURRENT_LIST ];then touch $CURRENT_LIST;fi # so we dont crash later and start with nothing

NEW_LIST=__list.$TLID.txt
DIFF_LIST_FILENAME=_diff_list.$TLID.txt
DIFF_CONTENT=_diff_list.$TLID.content.md

TMP_PREVIOUS_LIST=/tmp/_list.txt.previous


LIB_PAYLOAD_PREFIX="lib:payload"

#LIB_DIFF_CONTENT_PAYLOAD="$LIB_DIFF_KEYNAME:$TLID:content"
LIB_DIFF_FULLKEYNAME="$LIB_PAYLOAD_PREFIX:$TLID:diffList"
LIB_DIFF_FULLKEYNAME_CONTENT="$LIB_PAYLOAD_PREFIX:$TLID:content"

LIB_DIFF_CONTENT_PAYLOAD_FILE=$DIFF_CONTENT


conda activate $CONDA_ENV_NAME && \
	cp $CURRENT_LIST $TMP_PREVIOUS_LIST && \
$T scan-keys -S > $CURRENT_LIST && cp $CURRENT_LIST $NEW_LIST && \
diff $TMP_PREVIOUS_LIST $NEW_LIST > $DIFF_LIST_FILENAME && \
echo "Posting diff from $DIFF_LIST_FILENAME  to key $LIB_DIFF_FULLKEYNAME " && $T post-memory --key "$LIB_DIFF_FULLKEYNAME" --file $DIFF_LIST_FILENAME && echo "Posted done" && \
mkdir -m data && \
echo "Entering the Loop to export the keys into $LIB_DIFF_CONTENT_PAYLOAD_FILE then to key $LIB_DIFF_FULLKEYNAME_CONTENT" && \
for k in $(cat $DIFF_LIST_FILENAME | awk '{print $2}');do echo "# $k";echo '```json';(cd data && if [ ! -e "$k.json" ];then  $T get-memory --jkey "$k";else echo "$k already exported";fi)&>/dev/null && (cat "data/$k.json"|jq .value||cat "data/$k.json");echo '```  ';echo "  ";echo "----";echo "  ";done |tee $LIB_DIFF_CONTENT_PAYLOAD_FILE && \
	$T post-memory --key "$LIB_DIFF_FULLKEYNAME_CONTENT" --file $LIB_DIFF_CONTENT_PAYLOAD_FILE 


