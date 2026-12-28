#!/bin/bash
# Fixture test of miadi-shared-sync.sh. The "other host" is a folder here, so nothing goes over the network.
set -u; S="$(cd "$(dirname "$0")" && pwd)"/miadi-shared-sync.sh; W=$(mktemp -d "${TMPDIR:-/tmp}/shared-sync-test.XXXX"); trap 'rm -rf "$W"' EXIT; bad=0
ok(){ if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; bad=1; fi; }
A=$W/here; B=$W/there; mkdir -p "$A"/{from-jerry,from-orpheus,long-notes} "$B"/{from-jerry/piece,from-orpheus,long-notes} "$W/run"
export MIADI_SHARED_ROOT=$A MIADI_SHARED_PEER=$B XDG_RUNTIME_DIR=$W/run
echo one > "$B/from-jerry/piece/a b.mid"; touch -d '1 hour ago' "$B/from-jerry/piece/a b.mid"; echo half > $B/from-jerry/piece/long.wav.part; echo half > $B/from-jerry/piece/.hidden
echo answer > $A/from-orpheus/v3.abc; echo stray > $B/from-orpheus/only-there
bash "$S" > "$W/1.log" 2>&1; rc=$?
ok "a pass exits 0" "[ $rc = 0 ]"
ok "the studio's file is here, whole, with its own date" "[ \"\$(cat '$A/from-jerry/piece/a b.mid')\" = one ] && [ '$A/from-jerry/piece/a b.mid' -ot $A/from-orpheus/v3.abc ]"
ok "what is still written and what is hidden stay there" "[ ! -e $A/from-jerry/piece/long.wav.part ] && [ ! -e $A/from-jerry/piece/.hidden ]"
ok "this side's folders go out, and do not come back" "[ -e $B/from-orpheus/v3.abc ] && [ ! -e $A/from-orpheus/only-there ]"
bash "$S" > "$W/2.log" 2>&1; ok "a second pass copies nothing" "[ ! -s $W/2.log ]"
echo newer > "$A/from-jerry/piece/a b.mid"; bash "$S" > "$W/3.log" 2>&1
ok "the newer file wins, in both directions" "[ \"\$(cat '$B/from-jerry/piece/a b.mid')\" = newer ]"
rm "$A/from-jerry/piece/a b.mid"; bash "$S" > "$W/4.log" 2>&1; ok "nothing is deleted on the other side" "[ -e '$B/from-jerry/piece/a b.mid' ]"
echo late > $B/from-jerry/late; ( flock 9; bash "$S" ) 9> $W/run/miadi-shared-sync.lock > "$W/5.log" 2>&1; rc=$?; ok "one pass at a time" "[ $rc = 0 ] && [ ! -e $A/from-jerry/late ]"
echo closed > $B/from-jerry/closed.wav; chmod 000 $B/from-jerry/closed.wav; echo open > $B/from-jerry/open.wav; echo reply > $A/from-orpheus/reply.abc; bash "$S" > "$W/5b.log" 2>&1; rc=$?
ok "one file that cannot be read stops neither the others nor what goes out" "[ -e $A/from-jerry/open.wav ] && [ -e $B/from-orpheus/reply.abc ]"
ok "and the pass says which folder is not whole" "[ $rc = 1 ] && grep -q 'not copied whole.*from-jerry (in, rsync 23)' $W/5b.log"
XDG_RUNTIME_DIR=$W/none bash "$S" > "$W/5c.log" 2>&1; rc=$?; ok "a lock that cannot be written is a failure, and is said" "[ $rc = 1 ] && grep -q 'nothing was copied' $W/5c.log"
rm -rf $B/from-jerry; bash "$S" > "$W/6.log" 2>&1; rc=$?; ok "a folder that is missing there is a failure, and is not made again" "[ $rc = 1 ] && [ ! -e $B/from-jerry ]"
mkdir $W/bin; printf '#!/bin/sh\nexit 0\n' > $W/bin/miadi-config; chmod +x $W/bin/miadi-config
env -u MIADI_SHARED_PEER PATH=$W/bin:$PATH bash "$S" > "$W/7.log" 2>&1; rc=$?; ok "without the other host it stops and names the setting" "[ $rc = 2 ] && grep -q 'miadi-config set MIADI_SHARED_PEER' $W/7.log"
printf '#!/bin/sh\n[ "$2" = MIADI_SHARED_PEER ] && echo %s\n' "$B" > $W/bin/miadi-config; mkdir $B/from-jerry; echo x > $B/from-jerry/x
env -u MIADI_SHARED_PEER PATH=$W/bin:$PATH bash "$S" > "$W/8.log" 2>&1; ok "the host's setting is read" "[ -e $A/from-jerry/x ]"
# What the copy looked at a second time, for the watcher (miadi-shared-files.mjs).
C=$W/two; mkdir -p $C/{here,there}/{from-jerry,from-orpheus,long-notes} $C/run $C/bin; export MIADI_SHARED_ROOT=$C/here MIADI_SHARED_PEER=$C/there XDG_RUNTIME_DIR=$C/run
mkdir "$C/there/from-jerry/piece"; echo one > "$C/there/from-jerry/piece/a é b.mid"; echo half > $C/there/from-jerry/take.wav; L=$C/here/.looked/from-jerry
bash "$S" > "$W/9.log" 2>&1; ok "a file that has just come is not in the list" "[ -s $L ] && ! grep -q mid $L"
came=$(date +%s%3N); sleep 0.1; echo 'half and more' > $C/there/from-jerry/take.wav; bash "$S" >> "$W/9.log" 2>&1
ok "found the same by the next pass, it is, under the time that pass began" "grep -qx 'piece/a é b.mid' $L && [ \$(head -1 $L) -gt $came ]"
ok "one that grew meanwhile is not, and its new content is here" "! grep -q take $L && grep -q more $C/here/from-jerry/take.wav"
ok "the list stays on this side" "[ ! -e $C/there/.looked ]"
# A file that one pass cannot bring. The other side is reached as over the network: ssh runs its command here.
printf '#!/bin/bash\nwhile [ "$1" = -o ]; do shift 2; done; shift; exec bash -c "$*"\n' > $C/bin/ssh; printf '#!/bin/bash\nexec %s --bwlimit=2000 "$@"\n' "$(command -v rsync)" > $C/bin/rsync; chmod +x $C/bin/*
export MIADI_SHARED_PEER=other:$C/there; head -c 9000000 /dev/urandom > $C/there/from-jerry/long.wav; echo reply > $C/here/from-orpheus/reply.abc
pass(){ PATH=$C/bin:$PATH MIADI_SHARED_AT_MOST_S=2 bash "$S" > "$W/10.log" 2>&1; }; part=$C/here/from-jerry/.partial/long.wav
pass; rc=$?; first=$(stat -c %s $part 2>/dev/null || echo 0); ok "what came of a long file is kept, and is not under its name" "[ $rc = 1 ] && [ $first -gt 1000000 ] && [ ! -e $C/here/from-jerry/long.wav ]"
ok "the log says how far it is" "grep -qE 'from-jerry/long.wav: [1-8] of 9 MB are here' $W/10.log && grep -q 'from-jerry (in, stopped after 2 s)' $W/10.log"
ok "what goes out does not wait for it" "[ -e $C/there/from-orpheus/reply.abc ]"
pass; ok "the next pass goes on from there" "[ -e $C/here/from-jerry/long.wav ] || [ \$(stat -c %s $part) -gt $first ]"
for i in 1 2 3 4 5 6 7 8; do pass && break; done; ok "it arrives whole after some passes, and nothing is left beside it" "cmp -s $C/there/from-jerry/long.wav $C/here/from-jerry/long.wav && [ ! -e $C/here/from-jerry/.partial ]"
[ $bad = 0 ] || tail -n4 "$W"/*.log; exit $bad
