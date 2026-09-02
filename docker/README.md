# `docker/` — Miadi's containerised infrastructure

This directory holds the images and compose stack Miadi runs its own
infrastructure on. It exists because the app's Redis data was moved off the
hosted Upstash database and onto a local `miadi-redis` container
(jgwill/Miadi#639).

```
docker/
├── compose.yml          the data plane: miadi-redis + miadi-redis-http
├── .env.example         secrets and ports template (copy to .env)
├── redis/               the store
│   ├── Dockerfile       redis:8-alpine + our config + entrypoint
│   ├── redis.conf       persistence, memory policy, port 6335
│   └── entrypoint.sh    renders secrets into the runtime config
└── redis-http/          the Upstash REST dialect, spoken over miadi-redis
    ├── Dockerfile
    ├── package.json
    └── server.js
```

## Running it

```bash
cd docker
cp .env.example .env
sed -i "s|^MIADI_REDIS_PASSWORD=.*|MIADI_REDIS_PASSWORD=$(openssl rand -hex 32)|" .env
sed -i "s|^MIADI_REDIS_REST_TOKEN=.*|MIADI_REDIS_REST_TOKEN=$(openssl rand -hex 32)|" .env
docker compose up -d --build
curl -s http://127.0.0.1:6336/health
```

| service | host address | purpose |
|---|---|---|
| `miadi-redis` | `127.0.0.1:6335` | the store, native Redis protocol |
| `miadi-redis-http` | `127.0.0.1:6336` | Upstash REST dialect for the app |

Both are bound to loopback. Neither is reachable from the network.

## Why there are two containers

93 files in this repository import `@upstash/redis` and speak Upstash's HTTP
dialect rather than the Redis wire protocol. Rewriting them to a TCP client
would have been a 93-file change across every stateful path in the app, with
no way to verify it short of exercising all of them.

`miadi-redis-http` answers that dialect instead, so migrating off Upstash was
a change to environment variables and nothing else. The gateway is ours rather
than a pulled image because it sits in the path of every Redis call the app
makes, and the contract it honours is subtle: `@upstash/redis` defaults to
`responseEncoding: "base64"` and expects *raw* Redis reply shapes — `HGETALL`
as a flat array, `SCAN` as `[cursor, [keys]]` — which the client assembles
itself. `scripts/ops/miadi-redis-parity-check.mjs` holds that contract in
place by running the same battery through the real client against both
endpoints and comparing.

## Port numbering

`6335` mirrors the app's `3335` so the pair reads as one stack, and keeps this
instance clear of any stock `6379` Redis on the host. `6336` is the REST
gateway beside it. Both are overridable in `.env`.

## Resource ceilings

| container | CPU | memory | Redis `maxmemory` |
|---|---|---|---|
| `miadi-redis` | 0.50 | 512 MB | 384 MB |
| `miadi-redis-http` | 0.50 | 256 MB | — |

The dataset is about 32 MB. These ceilings exist because this host also runs
the app, a Postgres, a Kafka broker and nine other containers, and Redis has
no business competing with any of them. `maxmemory` is held below the
container limit so Redis refuses writes before the kernel OOM-kills it, and
`maxmemory-policy` is `noeviction` — mirroring the source Upstash database.
These are application keys, not cache; silently evicting them is data loss.

## Persistence and backup

`miadi-redis` writes both an AOF and RDB snapshots to the named volume
`miadi-redis-data`. To take a copy:

```bash
docker exec miadi-redis redis-cli -p 6335 -a "$MIADI_REDIS_PASSWORD" --no-auth-warning BGSAVE
docker run --rm -v miadi-redis-data:/data -v "$PWD:/out" alpine \
    tar czf /out/miadi-redis-$(date +%Y%m%d).tar.gz -C /data .
```

## What self-hosting costs, stated plainly

Upstash was a managed service and effectively never presented a restart window
to the app. `miadi-redis` will: an upgrade, a host reboot or a `docker restart`
takes it away for a few seconds.

The gateway holds requests through that window rather than failing them —
ioredis queues commands while the connection is down, so a short restart is
invisible to callers. Measured during a review on 2026-09-02, a `GET` issued
across a `docker restart miadi-redis` returned `200` after 3.2s instead of
erroring. `SRH_COMMAND_TIMEOUT_MS` (default 30s) bounds that, so a *long*
outage fails callers instead of hanging them forever.

This is a trade-off, not a defect: prefer restarting `miadi-redis` in a low
traffic window, and expect API routes to be slow rather than broken while it
comes back. The gateway itself does not need restarting — it reconnects and
its `/health` returns to `ok` on its own.

## Migrating data in

```bash
./scripts/ops/miadi-redis-migrate.sh --dry-run
./scripts/ops/miadi-redis-migrate.sh
```

SCAN → `DUMP` + `PTTL` → `RESTORE ... REPLACE`, with a type-aware fallback for
any key `RESTORE` refuses, and a full TYPE-histogram parity check at the end.
Re-runnable. See the header of `scripts/ops/miadi-redis-migrate.mjs`.

## Reaching it from other machines

Because the gateway speaks HTTP rather than the Redis wire protocol, it fits
`tailscale serve` the same way the seven services already running on this host
do. `scripts/ops/miadi-redis-tailscale-autostart.sh` publishes it:

```bash
TAILSCALE_API_TOKEN=tskey-api-... ./scripts/ops/miadi-redis-tailscale-autostart.sh
# → https://red.tail3b11eb.ts.net
```

`red` is three letters and unique at the first keystroke on this tailnet, where
`m` already forks between `miadi` and `mw`.

Another tailnet host then uses the same client the app does:

```
KV_REST_API_URL="https://red.tail3b11eb.ts.net"
KV_REST_API_TOKEN="<MIADI_REDIS_REST_TOKEN from docker/.env>"
```

The installer differs from its siblings in one way that matters. They publish an
API; this publishes the application's entire state behind one bearer token. So
it refuses to advertise until it has proven the gateway returns 401 to an
unauthenticated read, and after publishing it re-proves that through the tailnet
URL — pulling the service back off if the proxy did not preserve it. Making the
installer fail closed is more reliable than remembering to check.

Two things it does not do. Tailscale ACLs decide *who* on the tailnet may reach
`svc:red`; the bearer token is the second lock, not the first. And the gateway
holds a single Redis connection, so throughput under several hosts at once is
unmeasured — see the review note in jgwill/Miadi#639.

The native Redis port `6335` is not published this way: `tailscale serve` is
HTTP-oriented and 6335 is raw TCP. It stays loopback-only.

## Distributing the whole app

The app itself is not containerised yet. This stack is arranged so that adding
it is additive rather than a rearrangement:

1. **Addresses are service names, not host ports.** `miadi-redis-http` reaches
   the store at `redis://default:***@miadi-redis:6335`, not `127.0.0.1`. An app
   container joining `miadi-net` reaches the gateway at
   `http://miadi-redis-http:8080` with no change to anything here. The
   published loopback ports exist only for the app while it still runs on the
   host.
2. **The network is named, not generated.** `miadi-net` is declared with an
   explicit `name:`, so a second compose file can attach to it as `external`.
3. **The reserved slot is `docker/app/` plus `docker/compose.app.yml`.** The
   app image is built from the repository root (it needs `app/`, `lib/`,
   `components/`, `packages/`), so its Dockerfile takes `context: ..` while
   living in `docker/app/`. The overlay is then run as:

   ```bash
   docker compose -f compose.yml -f compose.app.yml up -d
   ```

   Keeping it a separate file means the data plane can still be brought up
   alone for local development against a host-run `next dev`.
4. **What that image will need to carry.** The app reads a large `.env` at
   runtime; a distributable image must take configuration through the
   environment rather than a baked file, and the Upstash values are now the
   only external service left in the Redis path — which is the point of this
   work. A container cannot ship a dependency on someone else's cloud.

Nothing in `compose.yml` needs to change when that arrives.
