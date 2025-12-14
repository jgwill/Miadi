. /opt/binscripts/load.sh
interval=60  # seconds between each sync
if [ "$1" != "" ];then interval=$1;fi

# This loop and add a notes to git - it comes from my iOS Shortcut Add notes to Miadi/NarrativeGroup database (resonance).
# INFO: It does not push the content to the repo.
for i in {1..22};do miadi get --key notes --json|jq -r .value.value>iphone-notes.txt && git add iphone-notes.txt&>/dev/null && git commit iphone-notes.txt -m "updated notes $(tlid min)" &>/dev/null && echo "Note updated $(tlid min)" && echo "  "  && cat iphone-notes.txt || echo -n ".";sleep $interval;done
