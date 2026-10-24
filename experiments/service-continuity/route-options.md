# Public notice route options

Tracking: [jgwill/Miadi#855](https://github.com/jgwill/Miadi/issues/855).
This is a shortlist for discussion, not a deployment choice. It uses the
[dated access observations](observations-2026-10-24.md); today's Cloudflare
ingress and account ownership remain unverified.

The minimum public goal is a truthful notice when the main app or `gaia` is
unavailable. A stronger goal is to show it on the *same* Miadi hostname. A
second strong goal is for the notice to survive loss of `hu` as well. These are
different requirements and should be tested separately.

| Candidate | Covers | Remaining limit / prerequisite |
|---|---|---|
| **Independent static status hostname** on Cloudflare Pages | A prepublished notice remains addressable without either machine. Cloudflare [supports custom subdomains for Pages](https://developers.cloudflare.com/pages/configuration/custom-domains/). | Visitors need to know the alternate address. It does not by itself make the main hostname show the notice. The status and main hostname still share Cloudflare as a provider. Snapshot publication and staleness need owners. |
| **Worker in front of the main hostname** | A [Worker Route](https://developers.cloudflare.com/workers/configuration/routing/routes/) can run before a proxied origin; a [Worker Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) can make a Worker the origin. Either could be designed to return an approved notice when the application path fails. | Requires an exact, nonrecursive origin route and a tested failure response. The current tunnel/DNS ingress must be inventoried first. Cloudflare's [origin-error guidance](https://developers.cloudflare.com/workers/observability/errors/) calls for explicit handling of failed fetches. No response behavior for the observed HTTP `530` has been proven here. |
| **Cloudflare Load Balancing** with an independently reachable `hu` origin | [Health checks and failover](https://developers.cloudflare.com/load-balancing/) can move requests between origins, if a usable backup endpoint is exposed. | It is an add-on and adds origin, health, access, and routing configuration. This is broader than a status-only first experiment. It does not help if both origins are down unless the fallback is hosted elsewhere. |
| **Replica of the existing Tunnel on `hu`** | [Tunnel replicas](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-availability/deploy-replicas/) add connector availability for one tunnel. | Cloudflare sends traffic to all connectors associated with that tunnel. A replica alone is not a primary-app-versus-notice selector when the hosts serve different content. Do not count it as the fallback design without an explicit routing test. |

## Proposed experiment order

1. Confirm the actual `miadi.` DNS record, tunnel/Worker route, ingress, route
   owner, and what can be changed or rolled back. [jgwill/gaia#83](https://github.com/jgwill/gaia/issues/83)
   is historical evidence, not a current configuration readback.
2. Publish a fixture-only status hostname in a test zone or preview address,
   then observe it from outside both hosts while each host is independently
   unavailable. Keep the local BusyBox fixture as an operator and origin test.
3. Decide whether the main hostname must show the notice automatically. If
   yes, prototype a Worker or health-routed switch with a separate origin
   address and explicit behavior for timeout, bad status, and stale snapshot.
4. Review content and controls with Story and Stewardship, then have Evaluation
   witness the failure cases before any production route changes.

**Working recommendation:** start with an independently hosted, static status
address plus the local operator guide on `hu`. This covers the two-host-loss
case for a minimal public message without running a second Miadi instance.
Treat the same-hostname notice as a later routing decision after the current
Cloudflare topology is known. This is an engineering inference from the stated
failure goals and the provider's documented routing options, not a claim that
the account currently has any of these products configured.
