# Adequate Networking — Relational Position

> Companion to `00-adequate-networking-master.spec.md`. The `.kin.md` carries
> *where this capability sits* relationally — who it descends from, what it
> serves, and which relations are still weak.

**Status**: 🌱 Running upstream, unadopted here — one participant (`ilex`) crossing
end to end; no mightyeagle package consumes it yet.

---

## 1. Ancestors (where this comes from)

| Ancestor | Location | What it gives Adequate Networking |
|---|---|---|
| `tailnet-gateway` | `jgwill/gaia` — `/opt/gaia/tailnet-gateway/` | the running implementation: gateway container, `peers.conf`, `services.conf`, `tailnet-names.sh`, per-peer forwarder units |
| Presence Without Routing | `jgwill/gaia` — `foundations/presence-without-routing/` | the naming-layer idea and its academic grounding; the twelve-year-old's version |
| Peripheral Bridging | `jgwill/gaia` — `foundations/distributed-remote-presence/` | the sibling question — how a remote agent gets *ears* in a room it isn't in |
| Episode 090 · Networking Ceremonies | `miadi-chronicle://2026-06-24-episode-090-networking-ceremonies` | the relational frame: witness · contributor · developer · user, and Wilson's relational accountability applied to networks |
| `nairobi/rispecs/` | that episode's `nairobi/` drop | the four codebase-agnostic specs this folder integrates against |

## 2. Lineage in the chronicle

| Episode | Relation |
|---|---|
| 090 — Networking Ceremonies | the ceremony that named the desired state **Adequate Networking** |
| 311 — Coûte factorisation logiciels / the relational software factory | episode 090's own `episode.yaml` names 311 as where its event-streaming branch receives completion: observability as stewardship, the wake-not-build architecture. Adequate Networking is the addressing layer that branch assumes. |
| 014 — Distributed Remote Presence | earlier ancestor of the *presence* question; grounded in `foundations/distributed-remote-presence/` |

## 3. Descendants (what this can serve, once adopted)

| Consumer | What it gains |
|---|---|
| `packages/hermes-conductor`, `runtime/tide-runtime` | reach into the Termux capture mesh by name rather than by host address |
| `packages/voice`, `packages/voice-mcp` | a published door with in-process bearer verification, addressable from any host |
| `packages/episodic-memory-schema` and anything holding shared state | carried identity — memory addressed by name, no longer pinned to the machine it started on |
| `rispecs/service-provisioning` | a naming precondition its doctor can verify before declaring a service reachable |

## 4. Siblings in this repo

- `rispecs/service-provisioning/` — provisions **what runs**; this folder governs
  **how it is reached**. Same host (`eury`), same episode-anchored style, and its
  doctor phase is the natural home for the precondition check named in § Path 5.
- `rispecs/tide-runtime/`, `rispecs/hermes-agent-runtime/` — the runtimes that
  would consume mesh reachability first.

## 5. Weak relations — named, not resolved

Wilson's relational accountability asks that thin relations be spoken rather than
implied. These are thin:

- **No mightyeagle package consumes this yet.** The capability runs upstream in
  `jgwill/gaia`; nothing in this repo declares a dependency on it. Until Phase 2
  inventories host-pinned reach, the relation is aspiration.
- **Cross-account authorship.** The work is William's, in the `gmusic` account;
  the only GitHub identity on this host that can see this repo is `Gerico1007`.
  Every artefact created from here carries that asymmetry.
- **Two repos, one truth.** The authoritative specs live in the chronicle
  (`nairobi/rispecs/`), the implementation in `jgwill/gaia`, and this reading in
  mightyeagle. Three places, and only the chronicle copy is normative. Copies
  drift; pointers do not.
- **Second network, one operator.** The gateway container is administered from the
  `mia` account. The `gmusic` account can read it and use it, and cannot repair
  it. A declaration this factory needs is a request, not a self-serve action.

## 6. Markers

From `/home/gmusic/.agents/skills/miadi-nairobi-semiotic-table/SKILL.md`:

- **`Adequate Networking`** — every participant reachable by its own name, across
  networks none is asked to give up. Membership at the naming layer, never routing.
- **`nairobi/`** — an episode subfolder holding William's own drop, written from
  the `gmusic` account; sibling to `salix/`; additive, never revising.

🌸 A capability's kin file is where it admits which of its relationships are still
a promise — and this one is honest: the door is open, and no one has walked through
it yet.
