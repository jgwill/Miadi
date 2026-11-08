# Continuity access observations — 2026-10-24

Tracking: [jgwill/Miadi#855](https://github.com/jgwill/Miadi/issues/855).
These are point-in-time observations from `hu`, not a diagnosis of the main
machine or a claim that the same responses persist.

| Access path | Observation | What it establishes |
|---|---|---|
| Local fixture, `127.0.0.1:18085/` | `200 OK`, `Content-type: text/html` | BusyBox served the prebuilt page on loopback without the Miadi app. The process was stopped after the check. |
| Local fixture, `127.0.0.1:18085/status.json` | `200 OK`, no `Content-Type` header | Static bytes are reachable, but this BusyBox setup does not yet provide a well-typed JSON status endpoint. |
| `https://miadi.sanctuaireagentique.com/` | HTTP `530`, `server: cloudflare` | The documented main domain did not show the Miadi app or a continuity notice from this host at the time of the request. |
| `https://miadi.sanctuaireagentique.com/api/health` | HTTP `530` through IPv6 and IPv4; TLS verification result `0` | The public health path had the same front-door response on both address families. The response does not identify the failing origin component. |
| Historical ngrok address, `/` and `/api/health` | HTTP `404` | The older address did not provide the app or health response in these requests. Its present ownership and configuration are unverified. |
| Factory Chimera `get_capabilities` | Connector internal error on repeated attempts | Live Factory circle and handoff data could not be read through this connector. Guillaume reports that the main Factory machine serves it; deployment and cause remain to verify. |
| Local orchestration-kit checkout | `teams/README.md` and `teams/teams.json` readable | T1–T8 team guidance survives locally as a snapshot. It does not reveal live accountable-circle or episode talking-circle state. |
| GitHub connector | Issue #855 and draft PR #856 readable and writable | The shared inquiry can continue in GitHub while Factory Chimera is inaccessible. |

The public requests used unauthenticated `curl` with an eight-second limit and
discarded response bodies. No service, DNS, tunnel, or routing configuration was
changed. The fixture used no production data.

## After Guillaume reported booting Gaia

At about 2026-10-24 21:50 UTC, unauthenticated requests from `hu` to the Miadi
root and `/api/health` each returned HTTP `200` through Cloudflare over IPv6.
This is later than the `530` responses above and establishes recovery of those
public paths at that moment. It does not establish the current ingress design
or behavior during a future outage. Factory Chimera's capability handshake
also succeeded. Restored session state was not verified, and no session was
resumed or modified. The [bootstrap issue #858](https://github.com/jgwill/Miadi/issues/858)
provides a route through the related work.

## Route records found after the requests

[jgwill/gaia#83](https://github.com/jgwill/gaia/issues/83) records that, on
2026-09-08, the `sanctuaireagentique.com` zone was served by a Cloudflare Tunnel
on `gaia`, with ingress maintained in the Cloudflare dashboard. The checked-in
[`gaia` operations README](https://github.com/jgwill/gaia/blob/main/linux_migration/sanctuaireagentique.com/README.md)
lists `chronicle.` and `swarm.` but not `miadi.`. Later
[jgwill/Miadi#731](https://github.com/jgwill/Miadi/issues/731) reports the
`miadi.` front working on 2026-10-06. The README's route table is therefore
insufficient to establish today's `miadi.` ingress or its tunnel membership.

**Inference to test:** if today's `miadi.` entry point still depends on a
connector running only on `gaia`, that connector cannot serve a notice from
`hu` when `gaia` is unavailable. A separate route or independently reachable
origin would be needed. Confirm current ingress and ownership before choosing
the mechanism.

## Next observations needed

1. Identify who controls the main domain and inspect its current dashboard
   ingress and tunnel connectors. The Cloudflare header and older route table
   do not prove today's origin topology.
2. Observe the public domain and any proposed status address from an independent
   network, then compare with a direct, authorized main-host health check.
3. Verify how an approved snapshot reaches the fallback host, its age, and the
   explicit behavior when either origin is unavailable.
4. Resolve which Factory capabilities need an offline reference and how pending
   handoffs are reconciled when the connector returns.
