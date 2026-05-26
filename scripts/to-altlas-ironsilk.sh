tdir="/a/src/coaia-agent/miadi/ironsilk"
mkdir -p $tdir
paths="runtime rispecs/hermes-navigator rispecs/hermes-agent-runtime"

for p in $paths; do
	tar cf - $p | (cd $tdir; tar xf -)
done

