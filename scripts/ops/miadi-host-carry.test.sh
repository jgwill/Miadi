#!/bin/bash
# Fixture test of miadi-host-carry.py, in /var/tmp. Needs root: sudo scripts/ops/miadi-host-carry.test.sh
set -u; T="$(cd "$(dirname "$0")" && pwd)"/miadi-host-carry.py; W=$(mktemp -d /var/tmp/carry-test.XXXX); trap 'kill $PY 2>/dev/null; rm -rf $W' EXIT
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
$T carry --only absent > $W/3.log 2>&1; rc=$?; ok "a missing source exits 1 and says so" "[ $rc = 1 ] && grep -q MISSING $W/3.log"
$T check --root $W/dest/root > $W/4.log 2>&1; rc=$?; ok "check names the missing row, exits 1" "[ $rc = 1 ] && [ \$(grep -c ^MISSING $W/4.log) = 1 ]"
grep -v absent $W/m.tsv > $W/m2.tsv; MIADI_CARRY_MANIFEST=$W/m2.tsv $T check --root $W/dest/root > /dev/null 2>&1; ok "check exits 0 when all is there" "[ $? = 0 ]"
truncate -s0 $D/.env; $T carry --only one >/dev/null 2>&1; ok "a mirror file emptied by a reset is copied again" "[ \"\$(cat $D/.env)\" = s ]"
mkdir -p $W/etc $W/disk/root/etc/miadi; echo "MIADI_CARRY_DEST=$W/from-etc" > $W/etc/miadi.env; echo "MIADI_CARRY_DEST=$W/from-disk" > $W/disk/root/etc/miadi/miadi.env; cp $T $W/disk/
N=/no-such-disk.$$; mkdir $W/unplugged; echo "MIADI_CARRY_DEST=$N/copy" > $W/unplugged/miadi.env
env -u MIADI_CARRY_DEST MIADI_ETC=$W/unplugged $T carry --only one > $W/6.log 2>&1; rc=$?; ok "a destination from miadi.env whose disk is not mounted is refused and not created" "[ $rc = 1 ] && grep -q 'is not mounted' $W/6.log && [ ! -e $N ]"
ok "the settings read are miadi.env's" "[ \"\$(env -u MIADI_CARRY_DEST MIADI_ETC=$W/etc /usr/bin/python3 -B -c \"import importlib.util as u;s=u.spec_from_file_location('c','$T');m=u.module_from_spec(s);s.loader.exec_module(m);print(m.DEST)\")\" = $W/from-etc ]"
ok "on a bare computer they come from the carried disk" "[ \"\$(env -u MIADI_CARRY_DEST MIADI_ETC=$W/none /usr/bin/python3 -B -c \"import importlib.util as u;s=u.spec_from_file_location('c','$W/disk/miadi-host-carry.py');m=u.module_from_spec(s);s.loader.exec_module(m);print(m.DEST)\")\" = $W/from-disk ]"
env -u MIADI_CARRY_DEST MIADI_ETC=$W/none $T status > $W/5.log 2>&1; rc=$?; ok "with no setting anywhere it stops and names the variable" "[ $rc = 2 ] && grep -q 'miadi-config set MIADI_CARRY_DEST' $W/5.log"
printf 'bad line\n' > $W/bad.tsv; MIADI_CARRY_MANIFEST=$W/bad.tsv $T check --root / >/dev/null 2>&1; ok "a malformed manifest is refused" "[ $? = 2 ]"
[ $bad = 0 ] || { tail -n 5 $W/*.log; }; exit $bad
