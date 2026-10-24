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

## Next observations needed

1. Identify who controls the main domain and what route or tunnel it currently
   uses. The Cloudflare header alone does not prove the origin topology.
2. Observe the public domain and any proposed status address from an independent
   network, then compare with a direct, authorized main-host health check.
3. Verify how an approved snapshot reaches the fallback host, its age, and the
   explicit behavior when either origin is unavailable.
4. Resolve which Factory capabilities need an offline reference and how pending
   handoffs are reconciled when the connector returns.
