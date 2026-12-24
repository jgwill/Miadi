#!/bin/bash
# Fixture test of miadi-data-backup.sh, in /var/tmp. Nothing is sent to Dropbox.
export MIADI_BACKUP_DROXUL=/bin/false MIADI_BACKUP_REMOTE=/nowhere
set -u; B="$(cd "$(dirname "$0")" && pwd)"/miadi-data-backup.sh; W=$(mktemp -d /var/tmp/backup-test.XXXX); trap 'rm -rf $W' EXIT; bad=0
ok(){ if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; bad=1; fi; }
mkdir -p $W/src/a $W/dest; echo hello > $W/src/a/f; export MIADI_BACKUP_SOURCES=$W/src MIADI_BACKUP_DEST=$W/dest MIADI_BACKUP_NAMESPACE=fix
$B local > $W/1.log 2>&1; ok "local run exits 0" "[ $? = 0 ]"; A=$(ls $W/dest/*.tar.gz)
$B status > $W/2.log 2>&1; ok "a sealed archive is OK" "[ $? = 0 ] && ! grep -q UNVERIFIED $W/2.log"
$B verify $A > $W/3.log 2>&1; ok "verify passes" "[ $? = 0 ] && grep -q 'sha256 ok' $W/3.log"
env -u MIADI_BACKUP_DEST -u MIADI_BACKUP_REMOTE MIADI_ETC=$W/none $B status > $W/9.log 2>&1; rc=$?; ok "without a setting it stops and names the variable" "[ $rc = 1 ] && grep -q 'miadi-config set MIADI_BACKUP_DEST' $W/9.log"
env -u MIADI_BACKUP_DEST -u MIADI_BACKUP_REMOTE MIADI_ETC=$W/none $B restore $A $W/bare > $W/10.log 2>&1; rc=$?; ok "an archive given by path restores with no settings at all" "[ $rc = 0 ] && [ \"\$(cat $W/bare/${W#/}/src/a/f)\" = hello ]"
for x in sha256 info.txt manifest.txt.gz; do : > $A.$x; done
$B status > $W/4.log 2>&1; rc=$?; ok "emptied sidecars: named UNVERIFIED, status exits 1" "[ $rc = 1 ] && grep -q UNVERIFIED $W/4.log"
$B restore latest $W/out > $W/5.log 2>&1 < /dev/null; ok "restore latest does not choose it" "[ ! -e $W/out/${W#/}/src/a/f ]"
$B reseal $A > $W/6.log 2>&1; ok "reseal exits 0" "[ $? = 0 ]"
$B verify $A > $W/7.log 2>&1; ok "resealed archive verifies against its new checksum" "[ $? = 0 ] && grep -q 'sha256 ok' $W/7.log"
for x in sha256 info.txt manifest.txt.gz; do : > $A.$x; done; truncate -s -200 $A
$B reseal $A > $W/8.log 2>&1; rc=$?; ok "a cut-short archive is refused and stays unsealed" "[ $rc != 0 ] && [ ! -s $A.sha256 ]"
# Paths this account cannot read (jgwill/Miadi#1412). Root reads everything, so the cases need another account.
if [ "$(id -u)" != 0 ]; then
  export MIADI_BACKUP_SOURCES=$W/two MIADI_BACKUP_DEST=$W/dest2; T=$W/two; mkdir -p $T/open "$T/a private" $W/dest2
  echo hello > $T/open/f; echo no > "$T/a private/f"; echo no > $T/open/shut.db; chmod 000 "$T/a private" $T/open/shut.db
  $B local > $W/11.log 2>&1; rc=$?; ok "a private folder and a private file do not stop the backup" "[ $rc = 0 ]"; A=$(ls $W/dest2/*.tar.gz)
  ok "the log names both" "grep -q 'left out.*a private' $W/11.log && grep -q 'left out.*shut.db' $W/11.log"
  ok "the info file names both, and calls neither copied" "grep -q '^left_out=2' $A.info.txt && [ \$(grep -cP '^left_out\t' $A.info.txt) = 2 ] && ! grep -qP '^raw\t' $A.info.txt"
  $B status > $W/12.log 2>&1; rc=$?; ok "status is OK and names both" "[ $rc = 0 ] && grep -q 'OK: .*without 2 path' $W/12.log && [ \$(sed -n '/^OK/,\$p' $W/12.log | grep -c 'a private\|shut.db') = 2 ]"
  $B restore $A $W/out2 > $W/13.log 2>&1; ok "the rest is restored, and the list travels inside" "[ \"\$(cat $W/out2/${T#/}/open/f)\" = hello ] && [ ! -e '$W/out2/${T#/}/a private' ] && grep -q 'a private' $W/out2/_backup/left-out.txt"
  ok "no permission was changed" "[ \$(stat -c %a '$T/a private') = 0 ] && [ \$(stat -c %a $T/open/shut.db) = 0 ]"
  MIADI_BACKUP_NAMESPACE=many MIADI_BACKUP_MAX_LEFT_OUT=1 $B local > $W/14.log 2>&1; rc=$?; ok "more than the limit stops the run, and no archive is made" "[ $rc != 0 ] && grep -q 'cannot read 2 paths (limit 1)' $W/14.log && ! ls $W/dest2/many.* >/dev/null 2>&1"
  chmod 000 $T; MIADI_BACKUP_NAMESPACE=many $B local > $W/15.log 2>&1; rc=$?; ok "a source that cannot be read at all stops the run" "[ $rc != 0 ] && grep -q 'cannot be read by' $W/15.log && ! ls $W/dest2/many.* >/dev/null 2>&1"
  chmod 700 $T "$T/a private"
fi
# What stays in the house (jgwill/Miadi#1412). A stand-in for droxul keeps what it is sent in $W/remote.
cat > $W/droxul <<'SH'
#!/bin/bash
[ "$1" = -q ] && shift
case $1 in
  list) for f in "$REMOTE_DIR"/*; do [ -f "$f" ] && echo "[F] $(stat -c %s "$f") ${f##*/}"; done; exit 0 ;;
  upload) cp "$2" "$REMOTE_DIR/${3##*/}" ;;
  space) echo "Free: 999999 MB" ;;
  *) exit 1 ;;
esac
SH
chmod +x $W/droxul; mkdir -p $W/remote $W/dest3; H=$W/three; mkdir -p "$H/open" "$H/été a b/deep" "$H/été a b more"
export MIADI_BACKUP_DROXUL=$W/droxul REMOTE_DIR=$W/remote MIADI_BACKUP_SOURCES=$H MIADI_BACKUP_DEST=$W/dest3 MIADI_BACKUP_NAMESPACE=fix3 MIADI_ETC=$W/none
echo hello > $H/open/f; echo beside > "$H/été a b more/f"; echo private > "$H/été a b/deep/song"; echo one > $H/one.txt
/usr/bin/python3 -c 'import sqlite3,sys
for p in sys.argv[1:]:
    c=sqlite3.connect(p); c.execute("create table t(x)"); c.commit(); c.close()' "$H/été a b/in.db" $H/open/out.db
LIST="$H/été a b:$H/one.txt/"; remote(){ ls $W/remote | wc -l; }; in_tar(){ tar -tzf "$1" --quoting-style=literal; }
$B offsite > $W/16.log 2>&1; rc=$?; ok "offsite sends nothing while the list is not set" "[ $rc != 0 ] && grep -q 'MIADI_BACKUP_HOUSE is not set' $W/16.log && [ $(remote) = 0 ]"
MIADI_BACKUP_HOUSE=none $B local > $W/17.log 2>&1; rc=$?; OLD=$(ls $W/dest3/fix3.*.tar.gz); ok "with none, everything is in the one archive" "[ $rc = 0 ] && in_tar $OLD | grep -q deep/song && ! ls $W/dest3/fix3-house.* >/dev/null 2>&1"
export MIADI_BACKUP_HOUSE=$LIST
$B offsite > $W/18.log 2>&1; rc=$?; ok "an archive made before the list is refused" "[ $rc != 0 ] && grep -q 'members that stay in the house' $W/18.log && [ $(remote) = 0 ]"
$B status > $W/19.log 2>&1; rc=$?; ok "status says that what stays has no archive yet" "[ $rc = 1 ] && grep -q 'STALE: no verified archive of what stays' $W/19.log"
rm -f $W/dest3/fix3.*; $B local > $W/20.log 2>&1; rc=$?; A=$(ls $W/dest3/fix3.*.tar.gz); K=$(ls $W/dest3/fix3-house.*.tar.gz)
ok "two archives are made, and both verify" "[ $rc = 0 ] && $B verify $A >/dev/null 2>&1 && $B verify $K >/dev/null 2>&1"
ok "the first holds the rest and nothing of the list" "in_tar $A | grep -q open/out.db && in_tar $A | grep -q 'b more/f' && ! in_tar $A | grep -qE 'song|in\.db|one\.txt'"
ok "the second holds the list and nothing else" "in_tar $K | grep -q deep/song && in_tar $K | grep -q 'in.db' && in_tar $K | grep -q one.txt && ! in_tar $K | grep -qE 'open/|b more'"
ok "each names its own databases" "grep -q out.db $A.info.txt && ! grep -q 'snapshot.*in.db' $A.info.txt && grep -q 'snapshot.*in.db' $K.info.txt && ! grep -q out.db $K.info.txt"
$B status > $W/21.log 2>&1; rc=$?; ok "status is OK and lists both" "[ $rc = 0 ] && grep -q 'fix3-house' $W/21.log && grep -q '^OK' $W/21.log"
$B offsite > $W/22.log 2>&1; rc=$?; ok "offsite sends the first and never the second" "[ $rc = 0 ] && [ -f $W/remote/${A##*/} ] && ! ls $W/remote | grep -q house && ! tar -tzf $W/remote/${A##*/} | grep -qE 'song|one\.txt'"
$B restore latest $W/out3 > $W/23.log 2>&1; ok "restore says what is not in the archive" "[ -f $W/out3${H}/open/f ] && grep -q 'restore house' $W/23.log && grep -q 'one.txt' $W/23.log"
$B restore house $W/out4 > $W/24.log 2>&1; ok "restore house brings the list back, database included" "[ \"\$(cat '$W/out4$H/été a b/deep/song')\" = private ] && [ -s '$W/out4$H/été a b/in.db' ] && [ ! -e $W/out4$H/open ]"
rm -rf $W/remote/*; mv $H/one.txt $H/two.txt; $B offsite > $W/25.log 2>&1; rc=$?; ok "a listed file that moved stops offsite" "[ $rc != 0 ] && grep -q 'It may have moved' $W/25.log && [ $(remote) = 0 ]"
ln -s two.txt $H/one.txt; $B offsite > $W/26.log 2>&1; rc=$?; ok "a link left in its place does not hide the move" "[ $rc != 0 ] && grep -q 'It may have moved' $W/26.log && [ $(remote) = 0 ]"
for x in relative/path "$H/open/../two.txt" "$W/elsewhere" "$H"; do MIADI_BACKUP_HOUSE=$x $B offsite > $W/27.log 2>&1; rc=$?; ok "refused in the list: ${x/$W/…}" "[ $rc != 0 ] && grep -q 'not a plain path inside' $W/27.log && [ $(remote) = 0 ]"; done
[ $bad = 0 ] || tail -n4 $W/*.log; exit $bad
