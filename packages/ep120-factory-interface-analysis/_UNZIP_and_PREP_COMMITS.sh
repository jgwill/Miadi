

PTO_PATH="$MIADI_SRC/packages/app"
if [ "$(realpath .)" != "$PTO_PATH" ]; then
    cd $PTO_PATH
fi
_ZIP_FN="miadi-factory-interface-analysis.zip"
_PTO_REL_ISSUE="jgwill/Miadi#757"
unzip -o $_ZIP_FN && rm $_ZIP_FN && git add . && \
	echo "* $_PTO_REL_ISSUE" && \
	sleep 3 && \
	cx . 


