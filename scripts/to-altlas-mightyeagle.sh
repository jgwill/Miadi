tdir="/a/src/coaia-agent/mightyeagle"
paths="skills rispecs/hermes-navigator rispecs/hermes-agent-runtime rispecs/miadi-code/miadi-agent"

for p in $paths; do
	tar cf - $p | (cd $tdir; tar xf -)
done

