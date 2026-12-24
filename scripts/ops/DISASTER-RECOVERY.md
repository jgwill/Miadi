# Disaster recovery: Miadi data outside the repository

Scope: `/srv/miadi`, `/srv/git` and `/etc/miadi` (the host's Miadi values) on gaia. Issue: jgwill/Miadi#646.
Script: `scripts/ops/miadi-data-backup.sh`.

This file also exists inside every archive (`_backup/DISASTER-RECOVERY.md`), beside
the archives in `$MIADI_BACKUP_DEST/`, and in Dropbox at `$MIADI_BACKUP_REMOTE/`.

`MIADI_BACKUP_DEST` and `MIADI_BACKUP_REMOTE` are this host's values, in `/etc/miadi/miadi.env`
(`miadi-config show MIADI_BACKUP_DEST MIADI_BACKUP_REMOTE`). A login shell has them. With gaia gone, they are in
`factory/gaia-migration/MOVE-THE-FACTORY.md` of miadisabelle/workspace (private).

## What exists

| copy | where | when | kept |
|---|---|---|---|
| local | `$MIADI_BACKUP_DEST/miadi-srv.<user>.<host>.<yymmddHHMM>.tar.gz` | daily 03:30, `miadi-data-backup.timer` | newest 7 |
| offsite | Dropbox `$MIADI_BACKUP_REMOTE/` | Sundays 04:30, `miadi-data-backup-offsite.timer` | newest 4 |

| what stays in the house | `$MIADI_BACKUP_DEST/miadi-srv-house.<user>.<host>.<yymmddHHMM>.tar.gz` | with the local one | newest 7 |

Worst-case loss: 1 day of changes while `/g` survives, 7 days when only Dropbox does.

**What stays in the house** is a list of folders and files, `MIADI_BACKUP_HOUSE` (absolute, with `:` between them, or the word `none`). A person said that these do not leave. They are not in the other archives and **never in Dropbox**: when `/srv` and `/g` are both lost, this script has no copy of them. `offsite` sends nothing while the setting is absent, while a listed path is not where the list says, or when the archive holds one of them. Bring them back with `miadi-data-backup.sh restore house <dir>`, after the other archive. Do not send, copy or attach them anywhere to save time.

Beside each archive:

- `<archive>.sha256` is written last. An archive without it, or with an empty one, never finished verification. Do not restore from it. `status` lists it as UNVERIFIED, and `miadi-data-backup.sh reseal <archive>` reads the archive whole and writes its sidecars again when it is sound.
- `<archive>.manifest.txt.gz` is the `tar -tv` listing of every member. Find a file without opening the archive: `zgrep 'miadi-chronicle/2026-09' <archive>.manifest.txt.gz`.
- `<archive>.info.txt` records sizes, member count, sha256, the Miadi commit, and which SQLite files were snapshotted or copied raw. Its `left_out` lines name what the backup's account could not read. Those paths are **not in the archive**, and `_backup/left-out.txt` inside it says the same. This script makes no other copy of them.

Inside each archive, paths are relative to `/`: `srv/miadi/...`, `srv/git/...`, and
`_backup/` (this file, `BACKUP-INFO.txt`, `sqlite.txt`, `left-out.txt`, `in-the-house.txt`).

SQLite databases (SwarmClaw's, in WAL mode) are stored as consistent snapshots at
their original paths, without `-wal` or `-shm` files. They need no extra step.

## Not in these archives

Everything below is carried daily by `miadi-host-carry.py` to an external disk and to a second host. To start the factory on another computer, follow `factory/gaia-migration/MOVE-THE-FACTORY.md` in miadisabelle/workspace (private), not Scenario D alone (jgwill/Miadi#861).

- `/a/src/Miadi` itself. Committed work is on GitHub. Uncommitted work is `scripts/backup-miadi.sh`, jgwill/Miadi#247.
- `/etc/jgwill` (launcher, mode flag, ngrok config). The launcher is frozen in `scripts/ops/etc/`.
- `~/.config/systemd/user`, the repository `.env`, Redis data, Docker images, home directories.
- `~/.dropbox_uploader`, the token `droxul` uses. On a new host, run `droxul` once and follow its prompt, or download archives through the Dropbox web interface.

## Rules for an agent doing a restore

1. **Freeze and report first.** State what is lost and which archives exist, then wait for the human's word before changing anything.
2. **Never extract into `/srv/miadi` or `/srv/git`.** Extract into an empty directory on the same disk (`/srv/tmp/restore-<yymmdd>`), compare, then move. The script refuses the live paths.
3. **Stop the writers before moving data into place:** the SwarmClaw container (`docker ps`, name `swarmclaw-swarmclaw-1`) and the Miadi service (`systemctl --user stop miadi-server`). Start them again afterwards.
4. **Restore as root to keep ownership.** Files belong to `mia`, `jgi` and `root`, and `episodes/` carries a setgid bit and an ACL for `bears`. Extracted as `mia`, every file becomes `mia`'s, and ACLs must be left out: tar run as non-root with `--acls` cannot write a read-only file that carries an ACL. The first drill lost 1,530 git objects that way. The script drops those flags on its own when not root.
5. **Keep damaged data.** Move a damaged tree aside (`mv /srv/miadi /srv/miadi.damaged-<yymmdd>`). Delete it only on the human's word.
6. **The archives contain secrets** (`swarmclaw/.env.local`, `swarmclaw/home/.codex/auth.json`, `swarmclaw/home/.pi/agent/auth.json`, several `.env` files). Do not extract them anywhere shared or copy them off the host.

## Step 1: find the newest good archive

```bash
cd /a/src/Miadi/scripts/ops
./miadi-data-backup.sh status             # last runs, local archives, age check
./miadi-data-backup.sh status --remote    # adds the Dropbox listing
```

If the repository is gone too:

```bash
ls -l $MIADI_BACKUP_DEST/
droxul list $MIADI_BACKUP_REMOTE
gh api repos/jgwill/Miadi/contents/scripts/ops/miadi-data-backup.sh --jq .content | base64 -d > miadi-data-backup.sh
```

## Step 2: verify it

```bash
./miadi-data-backup.sh verify $MIADI_BACKUP_DEST/<archive>.tar.gz
```

Without the script:

```bash
cd $MIADI_BACKUP_DEST
sha256sum -c <archive>.tar.gz.sha256
pigz -dc <archive>.tar.gz | tar -t | wc -l     # must equal members= in <archive>.tar.gz.info.txt
```

## Scenario A: one file or folder is deleted or damaged

```bash
A=$MIADI_BACKUP_DEST/<archive>.tar.gz
P=srv/miadi/episodes/miadi-chronicle/<episode-folder>      # path inside the archive, no leading /
zgrep "$P" "$A.manifest.txt.gz" | head                     # confirm it is there
mkdir -p /srv/tmp/restore-<yymmdd>
sudo tar -xpzf "$A" --acls --xattrs --same-owner -C /srv/tmp/restore-<yymmdd> "$P"   # as root: owners and ACLs kept
# tar -xpzf "$A" -C /srv/tmp/restore-<yymmdd> "$P"                                  # as mia: no --acls (rule 4)
diff -r "/srv/tmp/restore-<yymmdd>/$P" "/$P"
```

Show the diff to the human. Copy back what they confirm with `rsync -a` (as root to keep owners).

## Scenario B: `/srv` is lost or corrupted, `/g` is intact

1. Mount the replacement disk at `/srv` if the disk failed.
2. Extract the newest archive as root:
   ```bash
   sudo /a/src/Miadi/scripts/ops/miadi-data-backup.sh restore latest /srv/tmp/restore-<yymmdd>
   ```
   Then what stays in the house, when `status` lists an archive of it:
   ```bash
   sudo /a/src/Miadi/scripts/ops/miadi-data-backup.sh restore house /srv/tmp/house-<yymmdd>
   sudo cp -a /srv/tmp/house-<yymmdd>/srv/. /srv/tmp/restore-<yymmdd>/srv/
   ```
3. Stop the writers (rule 3).
4. Move each tree into place, keeping any damaged copy (rule 5):
   ```bash
   sudo mv /srv/miadi /srv/miadi.damaged-<yymmdd>     # only if it still exists
   sudo mv /srv/tmp/restore-<yymmdd>/srv/miadi /srv/miadi
   sudo mv /srv/git /srv/git.damaged-<yymmdd>         # only if it still exists
   sudo mv /srv/tmp/restore-<yymmdd>/srv/git /srv/git
   sudo apt install miadi                             # if /usr/share/miadi/env.sh is missing
   sudo install -m 0644 /srv/tmp/restore-<yymmdd>/etc/miadi/miadi.env /etc/miadi/miadi.env
   ```
5. Check:
   ```bash
   ls -ld /srv/miadi/episodes                         # drwxrwsr-x+ mia bears
   git -C /srv/git/jgwill/episodes.git fsck --connectivity-only
   ls /srv/miadi/episodes/miadi-chronicle | tail -3
   ```
6. Start the writers, then `curl -s http://localhost:3335/api/health` and `scripts/verify-api-gate.sh` (must report `FAIL=0`).
7. Changes made after the archive was taken are lost. For `episodes.git` and `mw-data.git`, push from any clone that holds newer commits.

## Scenario C: `/g` is lost, `/srv` is intact

Nothing needs restoring. Dropbox holds the offsite copies meanwhile. On the replacement disk:

```bash
sudo mkdir -p $MIADI_BACKUP_DEST && sudo chown mia:bears $MIADI_BACKUP_DEST && sudo chmod 2750 $MIADI_BACKUP_DEST
/a/src/Miadi/scripts/ops/miadi-data-backup.sh all
```

## Scenario D: gaia is lost (`/srv` and `/g` both gone)

Use the second host's copy first (`factory/gaia-migration/MOVE-THE-FACTORY.md` in miadisabelle/workspace): it holds the home folders and services too. The steps below recover `/srv` alone, from Dropbox, when that copy is gone as well.

1. Clone the repository: `git clone git@github.com:jgwill/Miadi.git /a/src/Miadi`.
2. As the user that holds the Dropbox token (`mia`), download the newest archive:
   ```bash
   droxul list $MIADI_BACKUP_REMOTE
   mkdir -p /srv/tmp/dl && cd /srv/tmp/dl
   droxul download $MIADI_BACKUP_REMOTE/<archive>.tar.gz
   droxul download $MIADI_BACKUP_REMOTE/<archive>.tar.gz.sha256
   droxul download $MIADI_BACKUP_REMOTE/<archive>.tar.gz.info.txt
   ```
3. Verify and extract as root, so owners are kept:
   ```bash
   sudo /a/src/Miadi/scripts/ops/miadi-data-backup.sh restore /srv/tmp/dl/<archive>.tar.gz /srv/tmp/restore-<yymmdd>
   ```
   Users `mia` and `jgi` and group `bears` must exist first, or tar falls back to numeric ids.
4. Continue with Scenario B from step 3.

Running `restore latest <dir>` as `mia` also works when `/g` is empty: it downloads from
Dropbox into `<dir>.download/`. Files then belong to `mia`.

## Health checks

```bash
/a/src/Miadi/scripts/ops/miadi-data-backup.sh status   # exit 1 = no verified local archive within 36 h
systemctl --user list-timers 'miadi-data-backup*'
journalctl --user -u miadi-data-backup -n 50
journalctl --user -u miadi-data-backup-offsite -n 50
cat $MIADI_BACKUP_DEST/.state/local.last $MIADI_BACKUP_DEST/.state/offsite.last
```

## Schedule on a new host

```bash
/a/src/Miadi/scripts/ops/miadi-data-backup.sh install   # copies etc/miadi-data-backup*.{service,timer}, enables both timers
loginctl enable-linger mia                              # timers run without a login session
```

Settings are environment variables, listed in the script header.
