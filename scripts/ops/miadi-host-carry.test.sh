#!/bin/bash
# Fixture test of miadi-host-carry.py, in /var/tmp. Needs root: sudo scripts/ops/miadi-host-carry.test.sh
set -u; T="$(cd "$(dirname "$0")" && pwd)"/miadi-host-carry.py; W=$(mktemp -d /var/tmp/carry-test.XXXX); trap 'kill $PY 2>/dev/null; umount $W/lay/root 2>/dev/null; rm -rf --one-file-system $W' EXIT
bad=0; ok(){ if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; bad=1; fi; }
mkdir -p $W/src/{keep,node_modules/x,.next,cache/deep,"odd [name]"} ; echo one >$W/src/keep/a; echo two >$W/src/keep/b; echo x >$W/src/node_modules/x/y; echo c >$W/src/cache/deep/c; echo s >$W/src/.env; chmod 600 $W/src/.env; chown 1007:1111 $W/src/keep/a; setfacl -m u:1212:r $W/src/keep/b; ln -s keep/a $W/src/link
/usr/bin/python3 - "$W/src/odd [name]/live.db" $W/ready <<'P' & 
import sqlite3,sys,time
c=sqlite3.connect(sys.argv[1]); c.execute("pragma journal_mode=wal"); c.execute("create table t(n)"); c.executemany("insert into t values(?)",[(i,) for i in range(500)]); c.commit(); open(sys.argv[2],"w").close(); time.sleep(600)
P
PY=$!; until [ -e $W/ready ]; do sleep 0.1; done
printf 'one\tcopy\t%s\tcache\tfixture\nabsent\tcopy\t%s/nope\t-\tnot here\nleft\tskip\t%s/src/cache\t-\trebuilt\n' $W/src $W $W > $W/m.tsv
export MIADI_CARRY_DEST=$W/dest MIADI_CARRY_MANIFEST=$W/m.tsv; D=$W/dest/root$W/src
$T carry --only one > $W/1.log 2>&1; ok "first carry exits 0" "[ $? = 0 ]"
ok "files, secret mode, owner kept" "[ \$(stat -c %u:%g $D/keep/a) = 1007:1111 ] && [ \$(stat -c %a $D/.env) = 600 ]"
ok "ACL kept" "getfacl -pn $D/keep/b | grep -q user:1212:r"
ok "symlink kept" "[ \$(readlink $D/link) = keep/a ]"
ok "builds and excludes left out" "[ -e $D/keep ] && [ ! -e $D/node_modules ] && [ ! -e $D/.next ] && [ ! -e $D/cache ]"
ok "live database snapshotted whole, no -wal" "[ \$(sqlite3 '$D/odd [name]/live.db' 'select count(*) from t' 2>/dev/null || /usr/bin/python3 -c \"import sqlite3;print(sqlite3.connect('$D/odd [name]/live.db').execute('select count(*) from t').fetchone()[0])\") = 500 ] && [ ! -e '$D/odd [name]/live.db-wal' ]"
sleep 1.1; : > $W/src/keep/a; rm $W/src/keep/b
$T carry --only one > $W/2.log 2>&1; R=$(ls -d $W/dest/replaced/*)
ok "an emptied source file is reported and its content kept" "grep -q '1 files that held data are empty' $W/2.log && [ \"\$(cat $R$W/src/keep/a)\" = one ]"
ok "a deleted file leaves the mirror and is kept aside" "[ ! -e $D/keep/b ] && [ \"\$(cat $R$W/src/keep/b)\" = two ]"
ok "database survives a second run" "[ -s '$D/odd [name]/live.db' ]"
L="$W/src/odd [name]/live.db"; M0=$(stat -c %Y "$L"); T0=$(stat -c %Y "$D/odd [name]/live.db")
/usr/bin/python3 -c "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);c.execute('insert into t values(1)');c.commit()" "$L"; touch -m -d @$M0 "$L"; sleep 1.1
$T carry --only one >/dev/null 2>&1; T1=$(stat -c %Y "$D/odd [name]/live.db")
ok "a snapshot that changed while its database kept its date is dated later, so the far host takes it" "[ \$(/usr/bin/python3 -c \"import sqlite3;print(sqlite3.connect('$D/odd [name]/live.db').execute('select count(*) from t').fetchone()[0])\") = 501 ] && [ $T1 -gt $T0 ]"
$T carry --only one >/dev/null 2>&1; ok "an unchanged snapshot keeps its date" "[ \$(stat -c %Y '$D/odd [name]/live.db') = $T1 ]"
$T carry --only absent > $W/3.log 2>&1; rc=$?; ok "a missing source exits 1 and says so" "[ $rc = 1 ] && grep -q MISSING $W/3.log"
$T check --root $W/dest/root > $W/4.log 2>&1; rc=$?; ok "check names the missing row, exits 1" "[ $rc = 1 ] && [ \$(grep -c ^MISSING $W/4.log) = 1 ]"
grep -v absent $W/m.tsv > $W/m2.tsv; MIADI_CARRY_MANIFEST=$W/m2.tsv $T check --root $W/dest/root > /dev/null 2>&1; ok "check exits 0 when all is there" "[ $? = 0 ]"
mkdir $W/dest/.scratch.old; truncate -s0 $D/.env; $T carry --only one >/dev/null 2>&1; ok "a mirror file emptied by a reset is copied again" "[ \"\$(cat $D/.env)\" = s ]"
mkdir -p $W/etc $W/disk/root/etc/miadi; echo "MIADI_CARRY_DEST=$W/from-etc" > $W/etc/miadi.env; echo "MIADI_CARRY_DEST=$W/from-disk" > $W/disk/root/etc/miadi/miadi.env; cp $T $W/disk/
ok "what a cut run left behind is cleared" "[ ! -e $W/dest/.scratch.old ]"
N=/no-such-disk.$$; mkdir $W/unplugged; echo "MIADI_CARRY_DEST=$N/copy" > $W/unplugged/miadi.env
env -u MIADI_CARRY_DEST MIADI_ETC=$W/unplugged $T carry --only one > $W/6.log 2>&1; rc=$?; ok "a destination from miadi.env whose disk is not mounted is refused and not created" "[ $rc = 1 ] && grep -q 'is not mounted' $W/6.log && [ ! -e $N ]"
ok "the settings read are miadi.env's" "[ \"\$(env -u MIADI_CARRY_DEST MIADI_ETC=$W/etc /usr/bin/python3 -B -c \"import importlib.util as u;s=u.spec_from_file_location('c','$T');m=u.module_from_spec(s);s.loader.exec_module(m);print(m.DEST)\")\" = $W/from-etc ]"
ok "on a bare computer they come from the carried disk" "[ \"\$(env -u MIADI_CARRY_DEST MIADI_ETC=$W/none /usr/bin/python3 -B -c \"import importlib.util as u;s=u.spec_from_file_location('c','$W/disk/miadi-host-carry.py');m=u.module_from_spec(s);s.loader.exec_module(m);print(m.DEST)\")\" = $W/from-disk ]"
env -u MIADI_CARRY_DEST MIADI_ETC=$W/none $T status > $W/5.log 2>&1; rc=$?; ok "with no setting anywhere it stops and names the variable" "[ $rc = 2 ] && grep -q 'miadi-config set MIADI_CARRY_DEST' $W/5.log"
mkdir $W/hollow; echo v > $W/hollow/f; printf 'hollow\tcopy\t%s/hollow\t-\ta disk\n' $W > $W/h.tsv; MIADI_CARRY_MANIFEST=$W/h.tsv $T carry --only hollow >/dev/null 2>&1; rm $W/hollow/f
MIADI_CARRY_MANIFEST=$W/h.tsv $T carry --only hollow > $W/7.log 2>&1; rc=$?; ok "a source emptied whole, as by an unmounted disk, keeps the earlier copy" "[ $rc = 1 ] && [ -s $W/dest/root$W/hollow/f ]"
mkdir -p $W/src/.next/cache $W/src/.next/node_modules; echo id > $W/src/.next/BUILD_ID; echo m > $W/src/.next/node_modules/m; echo c > $W/src/.next/cache/c; printf 'one\tcopy\t%s/src\tcache\tfixture\nbuild\tcopy\t%s/src/.next\tcache\tthe build\n' $W $W > $W/x.tsv
MIADI_CARRY_MANIFEST=$W/x.tsv $T carry --only build >/dev/null 2>&1; MIADI_CARRY_MANIFEST=$W/x.tsv $T carry --only one >/dev/null 2>&1; ok "a row that names a build carries it whole, without its cache, and the row around it leaves it there" "[ \"\$(cat $D/.next/BUILD_ID)\" = id ] && [ -e $D/.next/node_modules/m ] && [ ! -e $D/.next/cache ]"; rm -r $W/src/.next
mkdir $W/newer; /usr/bin/python3 -c "import os,sqlite3,sys;c=sqlite3.connect(sys.argv[1]);c.execute('pragma journal_mode=wal');c.create_function('octet_length',1,lambda v:len(v),deterministic=True);c.execute('create table t(n text check(octet_length(n)<9))');c.execute('insert into t values(?)',('x',));c.commit();os._exit(0)" $W/newer/n.db
printf 'newer\tcopy\t%s/newer\t-\ta newer SQLite\n' $W > $W/n.tsv; MIADI_CARRY_MANIFEST=$W/n.tsv $T carry --only newer > $W/8.log 2>&1; rc=$?; ok "a database that checks itself with octet_length is snapshotted" "[ $rc = 0 ] && grep -q '1 databases' $W/8.log"
# The far host, played by a local folder: drops ssh's options and host name, and runs the command.
printf '#!/bin/bash\nwhile [[ "$1" == -* ]]; do shift 2; done; shift; exec sh -c "$*"\n' > $W/ssh; chmod 755 $W/ssh
mkdir $W/near $W/big; echo n > $W/near/n; fallocate -l 300M $W/big/b
{ printf 'one\tcopy\t%s/src\tcache\tfixture\nnear\tnear\t%s/near\t-\tdisk only\n' $W $W; for d in a b g src srv home workspace opt etc usr/local var/lib root var/tmp; do printf 'x-%s\tskip\t/%s\t-\tnot in this test\n' ${d/\//-} $d; done; } > $W/d.tsv
far(){ env MIADI_CARRY_SLICES=1 MIADI_CARRY_SSH=$W/ssh MIADI_CARRY_REMOTE=far:$W/far MIADI_CARRY_WATCH=$W/watch "$@"; }
far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T daily --if-due > $W/10.log 2>&1; rc=$?
ok "a daily run ends complete, with copy rows and facts on the far host and near rows here only" "[ $rc = 0 ] && [ \"\$(cat $W/far/root$W/src/.env)\" = s ] && [ -s $W/far/facts/host.json ] && [ ! -e $W/far/root$W/near ] && [ -e $W/dest/root$W/near/n ] && [ -s $W/watch/complete ]"
ok "the far host's files are compared by checksum" "grep -qE '[1-9][0-9]* files read whole are identical on far, part 1 of 1\$' $W/10.log"
X=$W/far/root$W/src/.env; cp -p $X $W/good; printf 'Z\n' > $X; touch -r $W/good $X
# While this host's own file is another one than the copy here, nothing says which copy is good: it is only named.
cp -p $W/src/.env $W/own; printf 'L\n' > $W/src/.env
far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T offhost > $W/14.log 2>&1; rc=$?; ok "a far file that decayed with its size and date unchanged is found and named" "[ $rc = 1 ] && grep -q 'DIFFERS on far: root$W/src/.env' $W/14.log"
K=$(/usr/bin/python3 -c "import zlib,sys;print(zlib.crc32(sys.argv[1].encode())%1000)" root$W/src/.env); part(){ sed -i "s/\"slice\": [0-9]*/\"slice\": $1/" $W/dest/state/_offhost.json; far env MIADI_CARRY_SLICES=1000 MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T offhost > $W/$2.log 2>&1; }
part $((K + 500)) 15; ok "it is named again in a round whose share does not hold it" "grep -q 'DIFFERS on far: root$W/src/.env' $W/15.log"
cp -p $W/good $X; part $((K + 500)) 16; ok "and no longer once it is good" "[ $? = 0 ] && ! grep -q DIFFERS $W/16.log"
printf 'Z\n' > $X; touch -r $W/good $X; part $(( (K + 999) % 1000 )) 17; ok "the rounds go through the shares, so the one that holds a file finds it" "grep -q 'DIFFERS on far: root$W/src/.env' $W/17.log && grep -q '\"slice\": $K,' $W/dest/state/_offhost.json"
cp -p $W/own $W/src/.env; part $((K + 500)) 18; ok "once the copy here equals the file this host uses, the far one is sent whole again" "[ \"\$(cat $X)\" = s ] && grep -q 'identical now on far: root$W/src/.env' $W/18.log && grep -q '\"differ\": \[\]' $W/dest/state/_offhost.json"
part $((K + 500)) 19; ok "and it is not named after that" "! grep -q DIFFERS $W/19.log"
cp -p $W/good $X; far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T offhost > /dev/null 2>&1
# A database is copied through SQLite, which writes its own count and version in the header: the copy is never the file byte for byte.
DB="$W/src/odd [name]/live.db"; /usr/bin/python3 -c "import sqlite3,sys;sqlite3.connect(sys.argv[1]).execute('pragma wal_checkpoint(truncate)').fetchall()" "$DB"; $T carry --only one > /dev/null 2>&1
all(){ far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T offhost > $W/$1.log 2>&1; }; all 21; Y="$W/far/root$DB"; cp -p "$Y" $W/good.db
decay(){ printf 'Z' | dd of="$Y" bs=1 seek=5000 conv=notrunc 2> /dev/null; touch -r $W/good.db "$Y"; }; decay; all 22
ok "a far database that decayed is sent whole again, though the copy here has another header than the file in use" "! cmp -s '$DB' $W/good.db && cmp -s '$Y' $W/good.db && grep -qF 'identical now on far: root$DB' $W/22.log"
/usr/bin/python3 -c "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);c.execute('update t set n=7 where n=3');c.commit();c.execute('pragma wal_checkpoint(truncate)').fetchall()" "$DB"; decay; all 23
ok "and only named while the database in use has moved on" "! cmp -s '$Y' $W/good.db && grep -qF 'DIFFERS on far: root$DB' $W/23.log && ! grep -q 'identical now' $W/23.log"
cp -p $W/good.db "$Y"; $T carry --only one > /dev/null 2>&1; all 24
far env MIADI_CARRY_MANIFEST=$W/d.tsv $T daily --if-due > $W/11.log 2>&1; ok "in the same round again it ends at once" "grep -q 'complete already' $W/11.log && [ \$(wc -l < $W/11.log) = 1 ]"
due(){ env MIADI_CARRY_MANIFEST=$W/d.tsv /usr/bin/python3 -B - "$T" "$1" "$2" <<'P'
import datetime,importlib.util as u,sys,types
s=u.spec_from_file_location("c",sys.argv[1]); m=u.module_from_spec(s); s.loader.exec_module(m)
m.json=types.SimpleNamespace(load=lambda handle:{"finished":sys.argv[3]+"-05:00"})
print(m.due(datetime.datetime.fromisoformat(sys.argv[2]+"-05:00")) or "nothing")
P
}
ok "a copy from before the nightly hour asks for the full run" "[ \$(due 2026-12-19T14:00:00 2026-12-19T04:19:59) = full ]"
ok "a copy from before the last round asks for a round" "[ \$(due 2026-12-19T14:00:00 2026-12-19T12:19:59) = round ]"
ok "a copy from this round asks for nothing, after midnight too" "[ \$(due 2026-12-19T14:00:00 2026-12-19T12:20:01) = nothing ] && [ \$(due 2026-12-20T02:00:00 2026-12-20T00:20:01) = nothing ]"
ok "a run after a reset at 02:00 does not stand for the nightly one" "[ \$(due 2026-12-20T04:21:00 2026-12-20T02:30:00) = full ]"
C=$(/usr/bin/python3 -B -c "import importlib.util as u,sys;s=u.spec_from_file_location('c','$T');m=u.module_from_spec(s);s.loader.exec_module(m);print('%02d/%d:%02d:00'%(m.NIGHTLY[0]%m.EVERY,m.EVERY,m.NIGHTLY[1]))"); ok "the script and the timer name the same hours" "grep -q '^OnCalendar=\*-\*-\* $C\$' \$(dirname $T)/etc/miadi-host-carry.timer"
# A round between two nightly runs: a file changed, one added and one deleted reach both copies.
echo v1 > $W/src/changed; echo gone > $W/src/deleted; far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv $T daily > /dev/null 2>&1
echo v2 > $W/src/changed; rm $W/src/deleted; echo new > $W/src/added; touch $W/stamp
round(){ far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/d.tsv /usr/bin/python3 -B -c "import importlib.util as u,sys,types;s=u.spec_from_file_location('c','$T');m=u.module_from_spec(s);s.loader.exec_module(m);m.due=lambda:'round';sys.exit(m.cmd_daily(types.SimpleNamespace(if_due=True)))"; }
round > $W/18.log 2>&1; rc=$?; same=yes; for c in $W/dest $W/far; do [ "$(cat $c/root$W/src/changed)$(cat $c/root$W/src/added)" = v2new ] && [ ! -e $c/root$W/src/deleted ] || same=no; done
ok "a round brings a change, a new file and a deletion to both copies" "[ $rc = 0 ] && [ $same = yes ] && grep -q 'round run complete' $W/18.log"
ok "and leaves the near rows, the facts and the coverage to the nightly run" "! grep -qE 'near:|facts written|in the manifest' $W/18.log && [ $W/stamp -nt $W/dest/facts/host.json ]"
mkdir -p $W/lay/{up,work,root}; mount -t overlay overlay -o lowerdir=$W/dest/root,upperdir=$W/lay/up,workdir=$W/lay/work $W/lay/root
$T carry --only one > $W/19.log 2>&1; rc=$?; umount $W/lay/root; ok "nothing is written to a copy a rehearsal runs from" "[ $rc = 1 ] && grep -q 'a rehearsal runs from this copy' $W/19.log"
mount -t overlay overlay -o lowerdir=$W/far/root,upperdir=$W/lay/up,workdir=$W/lay/work $W/lay/root
far env MIADI_CARRY_MANIFEST=$W/d.tsv $T offhost > $W/20.log 2>&1; rc=$?; umount $W/lay/root; ok "nor to the far one" "[ $rc = 1 ] && grep -q 'a rehearsal runs from the copy on far' $W/20.log"
sed -i 's/"finished": "20/"finished": "19/' $W/dest/state/near.json; sed 's#^near\tnear\t.*#gone\tnear\t/nope\t-\tnot here#' $W/d.tsv > $W/g.tsv; rm $W/watch/complete
far env MIADI_CARRY_RESERVE_GB=0 MIADI_CARRY_MANIFEST=$W/g.tsv $T daily --if-due > $W/12.log 2>&1; rc=$?; ok "a failed row makes the day incomplete, named, and the later stages still run" "[ $rc = 1 ] && grep -q 'look at gone' $W/watch/last && grep -q 'in the manifest' $W/12.log && [ ! -e $W/watch/complete ]"
printf 'big\tcopy\t%s/big\t-\tlarge\none\tcopy\t%s/src\tcache\tfixture\n' $W $W > $W/b.tsv; echo newer > $W/src/link-target; export MIADI_CARRY_MANIFEST=$W/b.tsv; $T carry > /dev/null 2>&1
far env MIADI_CARRY_RESERVE_GB=900000 $T offhost > $W/13.log 2>&1; rc=$?; ok "a row that does not fit is named and left out, the next one is sent" "[ $rc = 1 ] && grep -q 'big: NOT SENT' $W/13.log && [ ! -e $W/far/root$W/big ] && [ \"\$(cat $W/far/root$W/src/link-target)\" = newer ]"
export MIADI_CARRY_MANIFEST=$W/m.tsv; P="$(dirname "$T")/etc/miadi-host-carry.profile.sh"
mkdir $W/w; echo 'carry: look at gone' > $W/w/last; touch $W/w/complete; said(){ MIADI_CARRY_WATCH=$W/w script -qec "bash --norc --noprofile -ic '. $P'" /dev/null 2>/dev/null; }
ok "a new terminal says nothing while the copy is recent" "[ -z \"\$(said | grep miadi:)\" ]"
touch -d '3 days ago' $W/w/complete; ok "after a day it says so and why" "said | grep -q 'look at gone'"
ok "a shell with no person in front of it stays silent" "[ -z \"\$(MIADI_CARRY_WATCH=$W/w bash -c '. $P' 2>&1)\" ]"
printf 'bad line\n' > $W/bad.tsv; MIADI_CARRY_MANIFEST=$W/bad.tsv $T check --root / >/dev/null 2>&1; ok "a malformed manifest is refused" "[ $? = 2 ]"
[ $bad = 0 ] || { tail -n 5 $W/*.log; }; exit $bad
