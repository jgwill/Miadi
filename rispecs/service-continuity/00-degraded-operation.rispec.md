# Degraded operation: a small continuity surface

**State:** inquiry and local experiment, 2026-10-24
**Issue:** [jgwill/Miadi#855](https://github.com/jgwill/Miadi/issues/855)
**Claim boundary:** observations below describe this checkout and this host on the stated date. The proposed design and audience content are hypotheses until tested and approved.

## Intent

Let the main Miadi service be suspended, restarted, or lost without also losing the ability to explain the situation, find recovery guidance, and carry a small approved set of information to visitors. The complementary host should stay simple enough to operate with fewer resources. This is a continuity experiment, not a second Miadi deployment.

## Desired state

An operator can stop the main application deliberately and still reach a dated, minimal public notice and a private recovery guide. If the main host is unreachable, an independently routed surface can deliver the same approved notice from its last verified snapshot. The notice states what is known, when it was last checked, and where to return for updates. The operator can identify the source and age of each snapshot without running Next.js, Redis, the Chronicle wheel, pnpm, or the orchestration kit.

The system explicitly distinguishes an application stop, a host loss, a public routing failure, and loss of the fallback host. Each state has a tested visitor view and an operator action. Any published material is reviewed for consent and access before it enters the small public snapshot.

## Current reality and evidence

- Port `3335` is the single Miadi application surface. The service lifecycle and public/tailnet entry points are documented in [`scripts/ops/README.md`](../../scripts/ops/README.md). Its current installed configuration and route ownership still need a live inventory.
- [`scripts/ops/DISASTER-RECOVERY.md`](../../scripts/ops/DISASTER-RECOVERY.md) and [#646](https://github.com/jgwill/Miadi/issues/646) describe verified data archives and a restore path. Those archives contain private material and are unsuitable as a public fallback payload. They restore data; they do not keep a notice online during an outage.
- [jgwill/gaia#83](https://github.com/jgwill/gaia/issues/83) records a 2026-09-08 Cloudflare Tunnel on `gaia` and dashboard-maintained ingress for the zone. The checked-in route table omits `miadi.` even though [#731](https://github.com/jgwill/Miadi/issues/731) later observed that front working. The current `miadi.` route and whether its connector can survive loss of `gaia` need direct verification.
- [#731](https://github.com/jgwill/Miadi/issues/731) addresses disruption during a production refresh. [#724](https://github.com/jgwill/Miadi/issues/724) tracks delivery across packages, the platform, the kit, and other consumers. Neither establishes an independent public continuity surface.
- On this host (`hu`) on 2026-10-24, `free -h` reported 7.6 GiB RAM and about 3.1 GiB available; `df -h /` reported 32 GiB free at 93% use. This supports a small snapshot and server experiment, but gives no basis for a full duplicate application or media archive.
- The local `jgwill/miadi-orchestration-kit` checkout was clean against its locally recorded `origin/main` at commit `508ca5a` (2026-10-23). Its current GitHub head and the freshness of other local repositories and installed packages have **not** been verified.
- The Factory Chimera capability handshake returned an internal error during this survey. No talking-circle record or handoff was created through it. [#816](https://github.com/jgwill/Miadi/issues/816) documents the five accountable circles and the rule of one accountable circle per handoff.

### Deferred prerequisite: Codex session observability

Guillaume reports that the Codex session-observability plugin from `jgwill/miadi-orchestration-kit` is not configured on this host and that any existing configuration may be old. This is a user report, not a verified finding. Before an experiment depends on it, schedule a separate check of the installed plugin and configuration, the upgrade path and cadence, and the delivery owner. Relate that upgrade decision to [#724](https://github.com/jgwill/Miadi/issues/724). This brief records the topic without inspecting or changing the host configuration.

### What remains readable without the Factory connector

Guillaume reports that the machine serving the main Factory also serves the connector. Its capability handshake still returned an internal error on a later attempt. This establishes the observed access failure; the connector's deployment and the precise cause remain unverified. Record each unavailable capability as it is encountered rather than assuming that all Factory data is lost.

The local orchestration-kit checkout has [`teams/README.md`](https://github.com/jgwill/miadi-orchestration-kit/blob/main/teams/README.md) and [`teams/teams.json`](https://github.com/jgwill/miadi-orchestration-kit/blob/main/teams/teams.json). The JSON is a versioned rule set for assigning agent sessions to **T1–T8 teams**; the README names their practices and leads. T1 owns session continuity and observability, T7 is the operator desk, and T8 holds shared application/package development and delivery. These files remain readable from this host when the Factory connector fails, subject to checkout freshness. They are not a mirror of the **five accountable circles** (Story, Stewardship, Engineering, Evaluation, Continuity) or their live handoffs.

Episode **talking circles** are a third kind of record. The kit's [`chronicle-episode` practice](https://github.com/jgwill/miadi-orchestration-kit/blob/main/skills/chronicle-episode/SKILL.md) describes how to reach their ceremonies and turns through the Miadi app and chronicle wheel. Keeping that practice locally does not make the live rooms readable when those services are unavailable.

The kit also contains [`codex/miadi-session-observability`](https://github.com/jgwill/miadi-orchestration-kit/tree/main/codex/miadi-session-observability). Its [2026-10-22 cutover record](https://github.com/jgwill/miadi-orchestration-kit/blob/main/codex/miadi-session-observability-cutover-2026-10-22.md) verifies an installation for `mia` on `gaia`; it does not establish this host's installed state. If the connector is unavailable, a local issue or draft handoff can name its intended circle and remain explicitly **pending synchronization**. On recovery, reconcile it against the live circle records before claiming that a circle received it.

## Failure levels to test

| State | What may remain available | Required dependency and honest result |
|---|---|---|
| Main app process stopped, main host alive | A separate small server or static file service | It must start and serve without port `3335`, the Next build, or package resolution. Public traffic reaches it only if routing has an explicit switch or alternate address. |
| Main host unreachable, `hu` alive | Snapshot and operator guide already on `hu` | A public route controlled outside the main host must point to `hu`. A same-host process cannot satisfy this state. Show snapshot age; do not imply live platform data. |
| Public domain or routing unavailable | Local and tailnet/operator paths may survive | A separately addressable status route may be useful, but its ownership and availability must be checked. A notice cannot appear at a domain that no client can resolve or reach. |
| `hu` also unavailable | Only another independent location or previously cached material | Decide whether this is an accepted limit or merits a third, smaller status location. Do not claim two-host resilience until this is tested from outside both hosts. |

## Small information set

**Public candidate:** a short status statement; affected capabilities; time of last human or measured confirmation; next expected update if known; one approved contact or alternate channel; links to approved read-only material. The first experiment can use fixtures with no personal or Chronicle content. A public snapshot must have a version, source, publication decision, expiry/staleness rule, and a clear fallback sentence for unknown state.

**Private operator set:** a compact dependency map; the exact service and routing owners; last verified source and installed-version inventory; access route to backup manifests and the recovery runbook; safe restart/rollback references; a record of what was actually tested. This is an index and procedure, not a copy of secret-bearing backup archives. No credential values or raw private data belong in a public bundle.

## Proposed boundary

```mermaid
flowchart LR
  Visitor --> PublicRoute[Public route: owner to verify]
  PublicRoute --> App[Main Miadi :3335]
  PublicRoute -. declared failover or alternate address .-> Notice[Small independent notice service]
  Snapshot[Approved, versioned snapshot] --> Notice
  Operator --> Guide[Local recovery guide and source inventory]
  Guide --> Backups[Verified backup manifests and restore runbook]
  Guide --> Kit[Orchestration kit recipes when available]
```

The notice service should consume a prebuilt static payload and have its own start mechanism. Snapshot preparation may use Miadi packages while the platform is healthy; reading and serving the result must not require them. The kit may hold reusable coordination recipes, after its current state is checked, but it should not be a boot dependency for the notice or operator guide.

## Experiment path and proof

1. **Inventory without changes:** identify actual public DNS/tunnel/front configuration, independent route control, local repositories and package versions, data required for the public payload, and the operator's access path. Record when each fact was checked.
2. **Build an isolated fixture:** a local static notice on a separate port with no production data. Verify it starts after a simulated failure of the app process and when network access to package registries is absent.
3. **Exercise four states:** test process stop with a fixture or nonproduction service; test main-host unreachability from an external observer; test public-route failure; test fallback-host unreachability. Record the actual HTTP result, text, timestamps, and operator path. No production service is stopped for this inquiry.
4. **Review information:** Stewardship approves publication and access rules; Story reviews visitor wording; Continuity verifies the source inventory and runbook; Evaluation accepts the evidence; Engineering owns the minimal service and routing interface.
5. **Production decision:** choose an alternate status address, controlled switch for the main domain, or both only after ownership, failure behavior, and rollback are documented and rehearsed.

The first proof is a reproducible local fixture and a table of observed outcomes for all four states. A working backup archive or a successful local HTTP response alone is insufficient evidence of public failover.

**First local observation (2026-10-24):** [`experiments/service-continuity`](../../experiments/service-continuity/README.md) serves a clearly marked fixture through the host's BusyBox on loopback. HTML and JSON files both answered `200 OK`; the JSON file lacked a `Content-Type` header. This proves a small server can run locally without the app process, but no main-service stop, route switch, or external observer was exercised.

**Public access observation (2026-10-24):** the [access ledger](../../experiments/service-continuity/observations-2026-10-24.md) records HTTP `530` from the documented main domain through Cloudflare, and `404` from the historical ngrok address, as seen from `hu`. This is a time-bound access result, not an origin diagnosis or proof of failover behavior.

The [public route shortlist](../../experiments/service-continuity/route-options.md) separates an independent status address from automatic notice delivery on the main hostname. The first is the smaller experiment; the second needs current ingress ownership and an explicit route test. Neither is deployed by this brief.

The [source ledger](../../experiments/service-continuity/source-ledger.md) records the four reviews supplied for this inquiry and distinguishes public outage continuity from protected session suspension and later return. [#857](https://github.com/jgwill/Miadi/issues/857) carries that second experiment: an explicit session record, drift check and human disposition before any resume, branch or closure. Review claims about exact context preservation are design hypotheses, not proof from the fixture. A Storymind-inspired beat can be drafted offline while the Author's Desk is unavailable; it is not part of the public notice payload.

## Talking-circle route

Use [#855](https://github.com/jgwill/Miadi/issues/855) as the common record. Keep one accountable circle per bounded follow-up, with references back to the issue and this brief:

| Circle | Question to carry |
|---|---|
| Engineering | What independent service and route switch can meet the first two failure states with this host's resources? |
| Continuity | What source inventory and operator guide remain usable with the app, package manager, and kit unavailable? |
| Stewardship | Which status and read-only material may be published, by whom, and for how long before it becomes stale? |
| Story | What should a visitor understand and be able to do when the main experience is paused? |
| Evaluation | Which external observations prove the notice and recovery path survive each failure state? |

Open decisions: who controls the public route; whether a separate status address is required; which information is essential; who can declare an incident resolved; whether loss of both hosts needs a third location. Circle records remain pending while the Factory connector is unavailable.
