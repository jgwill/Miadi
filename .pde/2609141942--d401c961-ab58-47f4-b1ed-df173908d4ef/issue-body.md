## Context

- `/srv/miadi` (5.9 GiB) and `/srv/git` (1.7 GiB), 24,880 files, hold data the platform reads at runtime that no clone of jgwill/Miadi can rebuild:
  - the chronicle and studio (`MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle`, `MIADI_STUDIO_DIR=/srv/miadi/episodes/miadi-studio`)
  - voice audio (`/srv/miadi/voice-audio`, written by `packages/voice/src/audio-store.ts`)
  - SwarmClaw state and secrets, moved out of the repo in jgwill/Miadi#626 (`/srv/miadi/swarmclaw`)
  - bare repositories `episodes.git` and `mw-data.git` under `/srv/git/jgwill/`
- Both sit on one NVMe partition (`/dev/nvme1n1p2`, 77 % used). No scheduled job copies them. `systemctl --user list-timers` and `crontab -l` show no backup.
- The backups that exist are manual and cover other things. `scripts/backup-miadi.sh` archives the `/src/Miadi` workspace (jgwill/Miadi#247) and only prints its `droxul upload` line. `/srv/git/git_episodes_2608130758.tar.gz` is a one-off. Dropbox `/BackupsRoot/Gaia2607/` holds hand-made `miadi.mia.gaia.*.tar.gz`, the newest from 2026-08-19.
- Measured 2026-09-14: 1,035 files and 858 MB changed in 7 days. About 4.3 GB of the 7.6 GB is audio and video (mp4, wav, mp3, m4a, ogg), so compression gains little.
- The `swarmclaw-swarmclaw-1` container keeps SQLite databases in WAL mode under `/srv/miadi/swarmclaw/data`. A plain file copy of a live WAL database can be inconsistent.
- `/srv/miadi/episodes` is setgid with a POSIX ACL (`drwxrwsr-x+ mia:bears`). Ownership mixes `mia`, `jgi` and `root`.
- Secret-bearing files are inside the scope: `swarmclaw/.env.local`, `swarmclaw/data/.env.generated`, `swarmclaw/home/.codex/auth.json`, `swarmclaw/home/.pi/agent/auth.json`, `episodes/.env.ep343`, and two `.env` files inside episode folders.
- Capacity: `/g` is a separate disk (`/dev/sdb5`, HDD) with 1.4 TB free. Dropbox has 314 GB free. `droxul` (dropbox_uploader) is authenticated for `mia` and uploads in 50 MB chunks.
- No restore procedure is written anywhere.

## Desired State

- A daily archive of `/srv/miadi` and `/srv/git` exists in `/g/miadi-backups/`, named `miadi-srv.<user>.<host>.<yymmddHHMM>.tar.gz`. Each one is verified by full decompression, member count and sha256, and has a manifest beside it. The newest 7 are kept.
- A weekly copy of the newest verified archive exists in Dropbox at `/BackupsRoot/Gaia2607/miadi-srv/`. Its size is checked against the local file after upload. The newest 4 are kept.
- Every SQLite database inside an archive is a consistent snapshot taken with SQLite's online backup API, stored at its original path.
- Both jobs run from systemd user timers on gaia and call `scripts/ops/miadi-data-backup.sh`.
- `scripts/ops/DISASTER-RECOVERY.md` lets an agent with no prior context find the newest good archive, verify it, and restore one path or all of `/srv/miadi` and `/srv/git`. A copy travels inside every archive and sits beside the archives on `/g` and in Dropbox.
- `miadi-data-backup.sh status` reports the last good local and offsite runs and exits non-zero when the newest local archive is older than 36 hours.

### Decisions, recorded so they can be revisited

- **D1 tar.gz through pigz, not zstd.** Stock `tar` restores it on any host.
- **D2 Full daily archive, not an rsync mirror.** tar keeps ownership, ACLs and the SQLite snapshot substitution. An rsync run as `mia` keeps neither ownership nor the substitution. Seven archives use about 50 GB of 1.4 TB.
- **D3 Dropbox weekly, not daily.** 858 MB changes per week. A daily 7 GB upload adds little over a weekly one.
- **D4 The Dropbox copy is not encrypted**, the same as the existing `/BackupsRoot/Gaia2607` archives. A key kept on gaia would be lost with gaia, and the offsite copy exists for exactly that case. Revisit when a key custodian exists off this host.
- **D5 Bare git repos are copied crash-consistent.** Git objects are immutable and refs are replaced by rename, so a copy taken during a push loses at most that push.

## Action Steps

- [ ] `scripts/ops/miadi-data-backup.sh` with `local`, `offsite`, `all`, `status`, `verify`, `restore`, `install`
- [ ] SQLite snapshots substituted for live database files inside the archive
- [ ] systemd units in `scripts/ops/etc/`: local daily at 03:30, offsite Sundays at 04:30
- [ ] `scripts/ops/DISASTER-RECOVERY.md`, and the new script listed in `scripts/ops/README.md`
- [ ] First run: local archive and Dropbox upload, with exit codes, sizes and checksums posted here
- [ ] Restore drill: extract into a scratch directory, compare against the source, `git fsck` a bare repo, integrity-check a snapshot
- [ ] Timers enabled, with their next run times posted here

## Structural Tension

The chronicle, voice audio, SwarmClaw state and the bare episode repositories exist as a single copy on one NVMe partition, with no schedule and no written restore path. The desired state is two verified copies on separate media, refreshed on a schedule, with a procedure any agent can follow.

## Related

- jgwill/Miadi#247: backup of the `/a/src/Miadi` workspace itself (uncommitted work). Not covered by this issue.
- jgwill/Miadi#626: SwarmClaw state and secrets moved to `/srv/miadi/swarmclaw`
- `scripts/backup-miadi.sh`, `scripts/ops/README.md`, `scripts/ops/etc/tide-store-prune.timer` (timer pattern this follows)
- PDE: `.pde/2609141942--d401c961-ab58-47f4-b1ed-df173908d4ef/`
