# Adequate Networking — Master Spec

**What this enables mightyeagle to create**: agents and services in this factory
address every household participant — hosts, phones, containers, memory services —
**by name**, across private networks that none of them is asked to leave.

**Chronicle anchor**: `miadi-chronicle://2026-06-24-episode-090-networking-ceremonies`
**Upstream implementation**: `jgwill/gaia` — `/opt/gaia/tailnet-gateway/`
**Written from**: `eury`, `gmusic` account, by Nairobi (William) — see § Authorship

---

## Desired Outcome Definition

A capability declared once, by name, is reachable by every ordinary tool in this
factory — `ssh`, `curl`, `git`, `rsync`, an MCP client, a bot's outbound call —
with no proxy flag, no per-caller configuration, and no change to the network
membership of the thing being reached.

The factory knows this outcome is achieved when a bot running on `eury` reaches a
Termux node on a phone by typing its short name, and when moving a service between
hosts requires no change at any caller.

## Structural Tension

**Current Reality.** `eury` belongs to one tailnet (`gerico1007.github` /
`ferret-harmonic.ts.net`). The household's own participants — miadi, iaip,
loomino, trading, honcho, and the Android node `ilex` — live on a second tailnet
(`tail3b11eb.ts.net`). Both use the same address range and `eury`'s routing table
is already committed, so no route between them can exist. Mightyeagle's runtime
has, until now, addressed peers as **host ports**, which pins every capability to
the machine it happens to run on.

**Desired State.** Reach by name. Membership unchanged on every side. A service's
identity travels with the service, not with its host.

**Natural Resolution.** Membership is granted **one layer above routing**, at
naming. A name points at a local stand-in; a proxy that genuinely belongs to the
second network resolves the real destination at connection time. Nothing routes.
Everything reaches.

Saltzer's 1982 distinction is what does the work: a **name** says *what you want*,
an **address** says *where it is*, a **route** says *how to get there*. This keeps
the name, replaces the address, and skips the route.

---

## The contract surface mightyeagle integrates against

Four codebase-agnostic RISE specifications already exist, written into the
chronicle. They are the authority; this folder is the factory's reading of them.

| spec | contract |
|---|---|
| `tailnet-presence.spec.md` | a host holds a second network membership in a userspace container — no interface, no route on the host; two loopback proxies are the only egress |
| `peer-lane.spec.md` | a **whole machine** is declared once and becomes reachable at its own port on a private loopback address; short name resolves, tools inherit it for free |
| `service-door.spec.md` | a **service** is published under a household name over HTTPS, and can carry its own network identity in its own repository |
| `client-name-resolution.spec.md` | the precedence law — a client's own configuration outranks the host address book, which outranks the network resolver |

Source of truth:
`miadi-chronicle://2026-06-24-episode-090-networking-ceremonies/nairobi/rispecs/`
(uncommitted at the time of writing — see `./STATUS.md`).

Read `app.specs.md` in that folder first; it names the reading order and the
quality bar.

---

## What the factory gains

### 1. Capabilities addressed by name, not by host port

Any mightyeagle package that currently reaches a peer as `127.0.0.1:<port>` or as
a machine-specific address can instead declare a name. The declaration is one line
in the gateway's peer or service file; every caller in the factory then resolves it
without being told anything.

### 2. Reachability into the Termux mesh

`ilex` — an Android capture node — is reachable from `eury` as `ssh ilex` while
living on a tailnet `eury` does not belong to. The same declaration shape extends
to `larix`, `tilia`, `abies` and any future node. This is the operational
precondition for a bot or runtime on `eury` driving capture, delivery or voice work
on a phone.

### 3. Memory and services that outlive one machine

`service-door.spec.md`'s *carried identity* means a service's household name is
declared in the service's own repository. Cloning it onto another machine and
supplying a key brings the same name back up — so state a package depends on stops
belonging to the host it started on.

### 4. Authority that survives the crossing

A token check enforced **in the service process** holds across the naming layer. A
check that trusts the arriving network disappears the moment a door is added. Any
mightyeagle service published this way keeps its own bearer verification.

---

## Preconditions before a package depends on this

1. The gateway container is running on the host and its two loopback proxies are
   available. It is the only egress; nothing else on the host routes to the second
   network.
2. The participant is **declared** — one line, one re-run of the installer,
   confirmed by the installer's own test command.
3. The calling account's client configuration does not pin the name elsewhere.
   Per `client-name-resolution.spec.md`, a per-user file outranks everything;
   check it first when a name misbehaves.
4. Any address written into factory code or documentation carries the identity
   that reported it. The same short name exists on both tailnets with different
   addresses; an address without its source is not a fact.

---

## Path

| Phase | What it establishes |
|---|---|
| 1 — **Read and adopt** | the four chronicle rispecs are read into the factory; this folder's kin file names what consumes them |
| 2 — **Inventory host-pinned reach** | every place a mightyeagle package addresses a peer by host address or bare port is listed |
| 3 — **Declare the mesh** | remaining Termux nodes get peer declarations, so the factory can reach the whole capture mesh by name |
| 4 — **Carried identity for factory services** | services this repo publishes gain sidecar identities in their own compose files |
| 5 — **Runtime precondition check** | the factory's own doctor verifies gateway, declaration and client-resolution before a capability claims a peer is reachable |

State of each phase lives in `./STATUS.md`, never here.

---

## Anti-patterns this arrangement refuses

- **Routing where naming will do.** A declaration covering an address range is a
  routing idea in a naming costume; it takes back the isolation this exists to keep.
- **Joining networks to reach one participant.** Far too much door for one errand,
  and it takes something from a network we do not own.
- **Restarting someone else's running service to claim a port.** Go around it with
  a rule narrow enough to touch nothing else.
- **Trusting the network instead of the token.** Authority belongs in the process.

---

## Authorship

This spec was written from the `gmusic` account on `eury` by **Nairobi — William**
(the `nairobi/` namespace in the chronicle marks William working inside `gmusic`,
distinct from Jerry's `salix/`). The `gh` CLI on this host authenticates as
`Gerico1007`; `ghm` / `gmusic1007` cannot see this private repository. Any GitHub
artefact created from here therefore carries Jerry's name over William's work, and
says so in its own body rather than letting the byline stand unexplained.

🌸 The factory kept asking how to get *there*, and the answer was to stop needing a
there — just a name, and someone in the hallway willing to carry the message.
