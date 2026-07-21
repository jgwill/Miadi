# Mighty Eagle

MightyEagle is the phase in which `runtime/hermes-agent` stopped being a named
boundary and became a running herd. **This file is a map, not a source**: the
normative truth lives in `rispecs/miadi-code/miadi-agent/herd-runtime/`, and the
narrated, interactive presentation lives at `/docs/mighty-eagle`.

## The herd

| Member | Host | Runtime shape |
|---|---|---|
| 🦅 MightyEagle | eury (Linux, user `mia`) | hermes-agent daemon behind a systemd user unit; loopback webhook platform on `14141`; full tool tier on authenticated channels |
| 🌿 Yaupon | Ilex (Termux / Android 11, Pixel 2) | oneshot-first, no resident daemon; called over tailnet ssh on `8022` |

Both run the same pin: `06c72970` (`NousResearch/hermes-agent`, hermes
`v0.18.2` / `2026.7.7.2`), recorded parent-side at
`runtime/hermes-agent.miadi-pin`.

## Where the truth lives

| Concern | Normative source | Narrated route |
|---|---|---|
| Daemon install, unit, rollback | `rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md` (`jgwill/Miadi#496`) | `/docs/mighty-eagle/topology` |
| GitHub → daemon ingress | `…/herd-runtime/02-gateway-webhook-ingress.spec.md` (`jgwill/Miadi#456`) | `/docs/mighty-eagle/ingress` |
| Plugin tools + capability tiers | `…/herd-runtime/03-plugin-tool-surface.spec.md` (`jgwill/Miadi#349`) | `/docs/mighty-eagle/tools` |
| Receipted delegation + herdr routing | `…/herd-runtime/04-receipted-delegation.spec.md` (`jgwill/Miadi#497`) | `/docs/mighty-eagle/delegation` |
| Termux herd-mate runtime | `…/herd-runtime/05-yaupon-device-runtime.spec.md` (`jgwill/Miadi#498`) | `/docs/mighty-eagle/yaupon` |
| Load-bearing packages + 3 policies | `…/herd-runtime/06-package-substrate-map.spec.md` (`jgwill/Miadi#499`) | `/docs/mighty-eagle/substrate` |
| Herd avatar identity | `…/herd-runtime/07-herd-identity-visuals.md` | `/docs/mighty-eagle` (hub) |
| Submodule pin + fork policy | `rispecs/hermes-agent-runtime/01-submodule-fork-policy.spec.md` (`jgwill/Miadi#254`) | `/docs/mighty-eagle/trail` |
| Runtime identity + contracts | `rispecs/miadi-code/miadi-agent/{SPEC,STATUS,HANDOFF}.md` | `/docs/miadi-agent` |
| Episode memory register | `app/docs/memory/honcho-memory-register.md` (`jgwill/Miadi#501`, `jgwill/Miadi#502`) | — |

If a fact would have to change in two of those layers, it is in the wrong
place. Push it down to the rispec and link to it.

## Code in this repo

| Artifact | Path | Owning spec |
|---|---|---|
| Miadi plugin (8 tools, 2 tiers) | `runtime/hermes-plugins/miadi/` | spec `03` |
| Pinned runtime + pin record | `runtime/hermes-agent` · `runtime/hermes-agent.miadi-pin` | fork policy (`jgwill/Miadi#254`) |
| Receipted delegation caller | `scripts/ilex_oneshot.sh` | spec `04` |
| Reversible off-switch | `scripts/mightyeagle_rollback.sh` | spec `01` |
| Webhook dispatcher + engine resolution | `.github-hooks/handlers/mightyeagle_dispatch.sh` · `.github-hooks/handlers/resolve_engine_bin.sh` | spec `02` |

## Operating quick card

Five commands. This is deliberately not a runbook — spec `01` is the runbook.

| Command | Purpose | Full contract |
|---|---|---|
| `systemctl --user is-active hermes-gateway` | is the daemon up | spec `01` |
| `curl -s http://127.0.0.1:14141/health` | route liveness (`{"status": "ok", "platform": "webhook"}`) | spec `02` |
| `/miadi-status` (in a hermes session) | platform / conductor / medicine-wheel reachability | spec `03` |
| `scripts/mightyeagle_rollback.sh` | stand down, preserving re-arm capacity | spec `01` |
| `scripts/mightyeagle_rollback.sh --rearm` | bring it back | spec `01` |

## Issue trail

| Ref | Track | Summary |
|---|---|---|
| `jgwill/Miadi#250` | boundary | The meta anchor — runtime boundary at `runtime/hermes-agent`; still open, now populated. |
| `jgwill/Miadi#254` | boundary | Submodule fork policy Adopted; pin at `runtime/hermes-agent.miadi-pin`. |
| `jgwill/Miadi#258` | discipline | Untracked-file sync safety — the rule that let Yaupon install into a dirty Termux home byte-identically. |
| `jgwill/Miadi#493` | herd | ep141 — the episode this whole phase transcribes. |
| `jgwill/Miadi#496` | herd | Deployment topology (spec `01`). |
| `jgwill/Miadi#456` | herd | Gateway webhook ingress (spec `02`). |
| `jgwill/Miadi#349` | herd | Plugin tool surface and capability tiering (spec `03`). |
| `jgwill/Miadi#497` | herd | Receipted delegation and routing (spec `04`). |
| `jgwill/Miadi#498` | herd | Yaupon device runtime (spec `05`). |
| `jgwill/Miadi#499` | herd | Package substrate map (spec `06`). |
| `jgwill/Miadi#467` | discipline | Package dependency truth rules — why the substrate map names real versions. |
| `jgwill/Miadi#501` | platform | Episode-number collisions. |
| `jgwill/Miadi#502` | platform | Honcho memory register. |

---

## Deployment profiles (earlier scope · `jgwill/Miadi#230`)

Profiles named *what a host is responsible for*; the herd runtime names *what a
host runs and how it answers*. The profile vocabulary still applies to every
herd host — the two describe the same machines from different angles.

Issue: `jgwill/Miadi#230`
Companion Gaia issue: `jgwill/gaia#44`

### What was captured

The key idea from Mighty Eagle is now preserved as a simple RISE spec:

- `rispecs/miadi-profile-deployment/README.md`
- `rispecs/miadi-profile-deployment/00-miadi-profile-deployment-master.spec.md`

### Main concept

Miadi should support explicit **deployment profiles** instead of relying on one historical setup.

A deployment profile combines:
- host
- environment
- runtime kind
- responsibility boundaries

### Example profiles

- `vercel-production`
- `host-lab`
- `host-production`

### Companion example file

- `docs/mighty-eagle/miadi-deployment-profile.env.example`

### Why it matters

This gives a simple way to describe:
- what Vercel is responsible for
- what a self-hosted runtime is responsible for
- where `/workspace/repos/<owner>/<repo>` belongs
