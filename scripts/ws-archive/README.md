# ws-archive: where idle worktrees go

`/a` is a small fast disk. `/g` is a large slow one. Worktrees are used on `/a`, then moved to `/g` once idle, and left behind as a symlink.

| stage | where | rule |
|---|---|---|
| active | `/a/ws/<owner>/<repo>/<branch>` | a worktree someone works in |
| idle | `/g/arch/ws_retire-after-90d__<YYMMDD>/<owner>/<repo>/<branch>` | no file changed for 7 days and no live process (cwd or open files) |
| retired | deleted | 90 days after the date in the batch folder name. A person decides, nothing deletes automatically |

The batch folder name carries the rule and the date it was made. There is no other doc file in it.

The old path `/a/ws/<owner>/<repo>/<branch>` becomes a symlink to the new place, so paths written in notes, scripts or `.git` files still resolve. `git worktree list` keeps working.

## node_modules

- `node_modules` is never copied to `/g` and never backed up. It is deleted from `/a/ws` together with the original when a worktree moves.
- A worktree that stays under `/a/ws` loses its `node_modules` once no file in it has been touched for 30 days (`modules --delete`).
- Reinstall when a worktree is brought back or worked on again.

## Use

```bash
scripts/ws-archive/ws-archive.sh list 7 > /tmp/idle.txt   # read-only: what would move
scripts/ws-archive/ws-archive.sh copy /tmp/idle.txt       # one rsync run into the dated batch folder, without node_modules
scripts/ws-archive/ws-archive.sh swap /tmp/idle.txt       # verify each copy, replace the original by a symlink
scripts/ws-archive/ws-archive.sh modules                  # node_modules of worktrees idle over 30 days (add --delete to remove)
scripts/ws-archive/ws-archive.sh batches                  # batches and the date each may retire
```

`copy`, `swap` and `modules --delete` need `sudo -n` (they keep file owners and remove files other accounts own, and `list` needs it to see other accounts' processes). `swap` leaves a worktree in place when a process now uses it or when its copy differs from the original. `copy` can be interrupted and rerun, `swap` only deletes what it has just verified.

## Notes for the next instance

- A worktree with a live process or tmux session is a relation. Leave it where it is.
- Bring one back: `rm /a/ws/<owner>/<repo>/<branch> && sudo rsync -aH /g/arch/<batch>/<owner>/<repo>/<branch>/ /a/ws/<owner>/<repo>/<branch>/`, then remove the archived copy and reinstall.
- After a batch is retired, its symlinks dangle. Remove them with `find /a/ws -xtype l -lname '/g/arch/ws_retire-after-*'`.
- New worktrees follow `/a/ws/<owner>/<repo>/<branch>`. A worktree placed elsewhere (for example `/a/ws/<owner>/<repo>-<branch>`) still moves, because the script finds worktrees by their `.git`.
