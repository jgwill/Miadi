# Frozen captures of files the running system actually execs

These are **not** the canonical scripts — `scripts/ops/` is. These are byte copies
of files that live outside any repository and that the live system depends on, so
a cutover can be *diffed* rather than guessed at, and so a machine rebuilt from
this repo alone is not missing the piece nobody wrote down.

A capture is dated by the mtime of the original when it was first frozen. It is
re-taken whenever the original moves.

| file | original | why it is here |
|---|---|---|
| `miadi-server.legacy-jgwill-260611.sh` | `/etc/jgwill/miadi-server.sh` | What `miadi-server.service` actually execs. `scripts/ops/miadi-autostart.sh` generates a launcher at `/etc/miadi`, and this host has never had that cutover — so the live launcher predates its own generator and is not byte-identical to it. |
| `tailscale-vip-ensure.legacy-jgwill-260614.sh` | `/etc/jgwill/tailscale-vip-ensure.sh` | **The only thing keeping the Tailscale Services up.** Re-applies `svc:miadi → 127.0.0.1:3335` and `svc:trading → 127.0.0.1:8888` every 120 s via `tailscale-vip-ensure.timer`. |
| `miadi-watchdog.legacy-jgwill-260601.sh` | `/etc/jgwill/miadi-watchdog.sh`, until `../miadi-watchdog-install.sh install` is run | The first watchdog, which restarted :3335 on one answer slower than 8 s (jgwill/Miadi#1021). Its replacement is `../miadi-watchdog.sh`. |
| `miadi-watchdog.user.service`, `miadi-watchdog.user.timer` | `~/.config/systemd/user/miadi-watchdog.{service,timer}` of the service owner | The units that run it every two minutes. Both versions of the script run under them unchanged. |

## Two things this directory exists to stop

**A freeze can go stale and become a landmine.** The launcher capture was taken
2026-07-29 at 18:46 and the security fix landed at 18:58 — twelve minutes later.
For a day the repo's frozen copy carried `export HOSTNAME=0.0.0.0` while the live
file carried `127.0.0.1`, so restoring "the known-good copy from git" would have
silently re-opened the wildcard bind that commit 585334e5 exists to close. It is
re-frozen and byte-identical now. **A capture is a claim about the present; verify
it with `diff` before trusting it, and re-take it after anything edits the
original.**

**The load-bearing file can have no repo ancestor at all.** `grep -rn
tailscale-vip-ensure` across this repository returned zero hits until today, while
`tailscale-svc-miadi.service` — the unit that *is* generated from here — has been
`inactive/dead` with `ExecMainStatus=1` since 2026-07-14. The VIP stayed up for
sixteen days anyway, because the ensure timer was quietly carrying it. Nothing was
broken and nothing said so; the ecosystem was telling the truth in a place nobody
could read.

## Verify a capture is current

```bash
diff scripts/ops/etc/miadi-server.legacy-jgwill-260611.sh        /etc/jgwill/miadi-server.sh
diff scripts/ops/etc/tailscale-vip-ensure.legacy-jgwill-260614.sh /etc/jgwill/tailscale-vip-ensure.sh
```

Both must be silent. If either differs, the original moved — re-freeze and say in
the commit what changed and why, because that difference is a change to the live
system that no review saw.

Neither of these two originals needs root: both are `mia`-owned. The watchdog's
script and units are root's. The port and hostname are still
declared twice — once here, once in the systemd unit — which is what
`chart_1785429174820` (due 2026-08-21) exists to resolve; the migration proposal is
drafted at `miadisabelle/workspace:.mino/drafts/260730-service-ops-migration/`.

🌸: A copy kept to be safe with, that quietly stopped matching what it copied, is
more dangerous than no copy at all — it is trusted twice.
