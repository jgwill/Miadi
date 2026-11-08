# Local continuity notice fixture

Tracking: [jgwill/Miadi#855](https://github.com/jgwill/Miadi/issues/855).

The [source ledger](source-ledger.md) records the four user-supplied Miadi Reviews,
their distinct relevance to session return and the Author's Desk, and the
limits of using generated reviews as implementation evidence.

This is an isolated proof that `hu` can serve a small, prebuilt notice without the
Miadi application, Node, pnpm, Redis, or the Factory connector. It serves only
fixture text and binds to loopback. It does not switch traffic, report live
health, or copy Chronicle or backup data.

## Run

```sh
./experiments/service-continuity/serve-fixture.sh 18085
```

From another terminal:

```sh
curl -i http://127.0.0.1:18085/
curl -i http://127.0.0.1:18085/status.json
```

Stop with Ctrl-C. The script refuses port `3335` and privileged ports. It uses
the host's existing BusyBox `httpd` and an empty configuration (`/dev/null`),
with no dependency install or service manager change.

## What this proves

A successful local response proves only that the fixture can be served while
the Miadi application is irrelevant to the request. It does not prove that a
visitor can reach this host, that public DNS or a tunnel can switch, that a
snapshot is fresh and approved, or that the fixture survives a host failure.
Those observations belong in the experiment ledger before a production design
is chosen.

## Observation on `hu`, 2026-10-24

BusyBox v1.30.1 started the fixture on `127.0.0.1:18085`. A separate local
request received `200 OK` for `/` and `/status.json`; the HTML response carried
`Content-type: text/html`. The JSON response carried no `Content-Type` header,
so this exact setup is not yet a suitable machine-readable status endpoint.
The process was stopped after the smoke test. The main Miadi service was not
stopped, and no public route was tested. The first sandboxed bind and requests
were blocked by local isolation; the loopback test succeeded when run with the
host's permitted network access.
