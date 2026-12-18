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
[ $bad = 0 ] || tail -n4 $W/*.log; exit $bad
