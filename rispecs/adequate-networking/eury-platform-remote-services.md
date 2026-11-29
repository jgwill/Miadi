# eury runs the platform on the household's services, by name

**Measured**: 2026-11-07, from `mia@eury`, in the session that wrote this file
**Issue**: miadisabelle/mightyeagle#16
**Episode**: Episode 90 (`miadi-chronicle://90`), where Adequate Networking is named
**Contract**: the episode's `nairobi/rispecs/` (read `app.specs.md` first); this folder's
`00-adequate-networking-master.spec.md` is the factory's reading of it

## What is true

eury serves this fork on port 3335 (`miadi-server.service`) and holds no data store of
its own. The app uses gaia's Redis, ilex's chronicle wheel and gaia's site across the
`tail3b11eb.ts.net` tailnet, addressed by name. The credentials in eury's `.env` are
the ones gaia uses, so a shared token that opens gaia opens eury.

This is the first package in this repository tested against a name published through
the gateway. Before this change every Redis route on eury answered 500.

## How eury reaches a tailnet it does not belong to

eury's own `tailscaled` is on a different tailnet. The `tailnet-gw` container in
`/opt/gaia/tailnet-gateway/` is the member of `tail3b11eb.ts.net`. A name is reachable
from eury when it has a line in that folder's `services.conf` (HTTPS, port 443) or
`peers.conf` (any TCP port):

```
name → /etc/hosts → loopback alias (127.0.100.x services, 127.0.101.x machines)
     → socat → SOCKS5 127.0.0.1:1055 inside tailnet-gw → the tailnet
```

Nothing routes, and no client needs a proxy flag: Node's `fetch`, `curl` and `ssh`
work unchanged. The rules for that folder are in its `CLAUDE.md`. Read them before
adding a line.

## What the platform uses from here

| service | eury reaches it at | `.env` names | proof, 2026-11-07 |
|---|---|---|---|
| gaia's Redis, Upstash REST dialect (`miadi-redis-http`, `svc:red`) | `https://red.tail3b11eb.ts.net` | `KV_REST_API_URL`, `UPSTASH_REST_API_URL`, `UPSTASH_REDIS_REST_URL` | `PING` → `PONG`, `DBSIZE` → 27468, no token → 401 |
| chronicle wheel on ilex | `http://127.0.0.1:8040`, ssh tunnel `ilex-tunnel@mw` | `MIADI_CHRONICLE_MW_URL` | `GET /api/nodes/chronicle:<episode>` → 200 |
| gaia's site (`svc:miadi`) | `https://miadi.tail3b11eb.ts.net` | `EH_API_URL` | 200 |
| stateloom | `https://loomino.tail3b11eb.ts.net` | `STATELOOM_CANVAS_URL`, `STATELOOM_BROWSER_BRIDGE_URL` | 200 |
| chronicle git remote | `ssh://mia@gaia.tail3b11eb.ts.net/srv/git/jgwill/episodes.git` | (git config of `/srv/miadi/episodes`) | push from eury succeeds |

Routes that answered 500 or 503 before the Redis change and 200 after:
`/api/stc/stats`, `/api/forge-state`, `/api/database-intelligence/health`.

### Not reached, and why that is acceptable

- **Native Redis, `127.0.0.1:6335`** (`REDIS_URL`, `KV_URL`, `REDIS_CLI`). Nothing
  listens there on eury. No code in `app/`, `lib/` or `packages/*/src` reads these
  names; the app's Redis code imports `@upstash/redis` and speaks the REST dialect
  (`docker/README.md`). If a script ever needs the native
  port here, `scripts/ops/miadi-tunnel.sh install gaia` holds 6335 and 6336 on eury's
  loopback over ssh.
- **`MW_TS_HOST=mw.tail3b11eb.ts.net`**. The gaia docker wheel has been offline since
  2026-07-29. The value is stale and answers nothing. The wheel of record is ilex:8040.

### Other host services reached the same way

- **gaia's PulseAudio, port 4714.** `~/.config/systemd/user/gaia-audio-tunnel.service`
  runs `~/.local/bin/gaia-audio-tunnel-runner.sh`, an ssh `-L 4714` to
  `mia@gaia.tail3b11eb.ts.net`. Until 2026-11-07 it targeted `gaia.jgwill.com`, which
  refuses port 22 from eury, and the unit restarted every 15 s. It is now **stopped and
  disabled** until remote audio is needed. A test run opened `127.0.0.1:4714` on eury,
  and gaia listens on 4714. To use it: `systemctl --user enable --now gaia-audio-tunnel`.

## Credentials

Compared by SHA-256 of each value on both hosts, never the value itself. Identical on
eury and gaia: `MIADI_API_TOKEN_WRITER`, `MIADI_API_TOKEN_READER`, `KV_REST_API_TOKEN`,
`KV_REST_API_READ_ONLY_TOKEN`, `UPSTASH_REDIS_REST_TOKEN`, `MIADI_TAILNET_LOGINS`,
`MIADI_TRUST_TAILNET_SERVICE`.

The writer token on a gated route with a non-loopback `Host` (`/api/stc/mentions`)
gives 200 on eury and 200 on gaia. Without it, both give 401.

**Personal sign-in at `/me` does not carry over yet.** A person is a `human` node on the
chronicle wheel, which eury shares. The secret that proves the person is a hashed
credential kept per host in `MIADI_IDENTITY_DIR` (default `/srv/miadi/identity`,
`lib/identity.ts`). gaia holds `credentials.jsonl`, `config.json` and
`account-proposals.jsonl` there. eury holds only `audit.jsonl` and `invitations.jsonl`.
So a personal token issued on gaia is refused on eury. Copying the file is not the
answer: a token revoked on gaia would keep working on eury. Deciding how the credential
store is shared between hosts is the open step toward signing in here with the same
personal token.

## What this means for anyone working on eury

- **A write on eury is a write on gaia's live data.** The eury site uses the write token
  on the same keyspace as gaia's site. For an eury that only reads, give
  `KV_REST_API_TOKEN` the value of `KV_REST_API_READ_ONLY_TOKEN`, and accept that writes
  then fail.
- **`.env` is gitignored, so these values exist only on eury.** Copying gaia's `.env`
  over eury's brings back `http://127.0.0.1:6336`, and every Redis route returns 500
  with `ECONNREFUSED 127.0.0.1:6336` in `journalctl --user -u miadi-server`. The copy
  from before the change is `.env.bak-261107-redis`.
- **Each Redis call crosses the tailnet.** It takes about 30 ms on a connection that is
  kept alive and about 120 ms when the TLS handshake is included.
- **An agent on eury can use gaia's store directly**, with the same token the app holds:

```bash
set -a; eval "$(grep -E '^(KV_REST_API_URL|KV_REST_API_TOKEN)=' .env | tail -2)"; set +a
curl -sS -H "Authorization: Bearer $KV_REST_API_TOKEN" "$KV_REST_API_URL/dbsize"
```

## Verify

```bash
cd /opt/gaia/tailnet-gateway && ./tailnet-names.sh test             # every forwarder
curl -sS -o /dev/null -w '%{http_code}\n' https://red.tail3b11eb.ts.net/health    # 200
curl -sS -o /dev/null -w '%{http_code}\n' https://red.tail3b11eb.ts.net/ping      # 401 without a token
for p in /api/stc/stats /api/forge-state /api/database-intelligence/health; do
  curl -sS -o /dev/null -w "$p %{http_code}\n" "http://127.0.0.1:3335$p"; done    # 200 each
systemctl --user is-active ilex-tunnel@mw                             # active
```

## Not verified

- Only the routes named above were exercised. The desired state is that the whole
  platform works on eury on these services. That is a goal, not a measurement: no
  sweep of every route has been run.
- Sign-in at `/me` with a personal token was not exercised on eury. Its reason for
  failing is read from the code and from the directory listing above.
