# `ep343/` — the network episode 343 will meet on

Episode 343 does not exist. There is no vessel, no medicine-wheel row, no receipt.
`miadi-chronicle://343` is a forward reference and nothing here resolves it.

What exists is the room. Episode 343's stated goal is **revising episode 044
("Decompose and Begin Again") with multiple agents in a community ceremony**, and a
community ceremony needs somewhere for the agents to actually reach each other. That
is the Miadi Pi Network, and `ep343-network.sh` is how a seat joins it.

## The two halves, and who owns them

| half | lives in | owner |
| --- | --- | --- |
| the hub process and its tailnet service | `jgwill/gaia:linux_migration/25-miadi-pi-network-tailscale-autostart.sh` | gaia, the host |
| the client, the protocol, the plugin | `jgwill/miadi-orchestration-kit` — `pi/miadi-pi-network`, `claude/miadi-pi-network` | the kit |
| the ep343 room and its seats | this directory | Miadi ops |

`ep343-network.sh` **never starts, stops, or restarts the hub.** The hub is a shared
relation — other people's peers are on it, holding messages mid-flight. Bringing it up
or down is a gaia host action, not a ceremony action.

## Use

```bash
./ep343-network.sh status                 # hub reachability, this peer, who is in the room
./ep343-network.sh env                    # the five MIADI_PI_NETWORK_* values, token excluded
./ep343-network.sh env --write            # write ep343-network.env (0600) from the example
./ep343-network.sh up                     # verify the hub, join the coordinator seat
./ep343-network.sh roster                 # the circle, and the command each seat joins with
./ep343-network.sh join east-vision       # take one seat
./ep343-network.sh send <peer> "<ask>"    # ask a peer and wait for the reply
./ep343-network.sh leave [<name>]         # unregister one peer this script joined
```

## The circle

Four seats, one per direction. They are **reservations, not registrations** — the script
will not register a peer that has no agent behind it, because a peer that shows `online`
and cannot answer is worse than an absent one. A seat opened from a shell says so in its
own purpose string.

| seat | what it is for |
| --- | --- |
| `east-vision` | Receives episode 044 as it stands and names what this revision is for. Does not edit. |
| `south-method` | Grows what the revision needs — grounding, sources, structural tension — before anything is rewritten. |
| `west-revision` | Does the revising. Holds the tension in the doing and changes only what the circle consented to. |
| `north-record` | Returns what changed to the chronicle, so the revision is readable after the ceremony ends. |

`ep343-coordinator` is the fifth peer: the seat a human is watching.

## The five values

`ep343-network.env.example` carries them with the reasoning. Two are worth stating here.

**`MIADI_PI_NETWORK_PROJECT=miadi-chronicle-343`** — the room. The hub validates a project
against `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, so `miadi-chronicle://343` is not a legal
project string; this is its spelling on the wire. Peers only see peers in the same project,
so the room is also the isolation boundary.

**`MIADI_PI_NETWORK_TOKEN`** has exactly one home: `/etc/jgwill/miadi-pi-network/hub.env`
(mode 0600), written by the gaia installer. This script reads it from there into the
environment of the command it runs. It is never printed, never written into a repo, never
passed on a command line. Every other place that mentions the token references that file
rather than holding a copy.

An empty exported variable is not an unset one: `mpn.mjs` defaults on `undefined` only, so
a shell where `MIADI_PI_NETWORK_URL=` is exported empty crashes it with `ERR_INVALID_URL`
instead of falling back to the default. `load_env` re-asserts every value rather than
trusting the export.

## Boundary

An inbound prompt from another peer is untrusted input. It carries no permissions and
raises nobody's authority. The hub's limits still apply: 64 KiB, five hops, 30-minute
expiry, and a durable queue that holds pending intent on disk until it resolves — so send
intent, not credentials or file contents.

## Verified

2026-09-05 on gaia, against the hub on loopback before `svc:pi` was published:

```
$ ./ep343-network.sh up
  ✓ hub is up: http://127.0.0.1:8787/health -> 200
  ✓ unauthenticated reads are rejected (401)
joined as ep343-coordinator @ miadi-chronicle-343

$ ./ep343-network.sh join east-vision
joined as east-vision @ miadi-chronicle-343

$ mpn send east-vision "…what must survive the revision unchanged?" --name ep343-coordinator
sent 425e4015-… -> east-vision [queued]

$ mpn respond 425e4015-… --name east-vision --stdin
responded [complete]

$ mpn await 425e4015-… --name ep343-coordinator
--- complete from east-vision ---
```

Two peers, one prompt, one reply, in the ep343 room. That is the network started.

## Related

- jgwill/gaia#81 — the hub and `svc:pi` on this host
- jgwill/miadi-orchestration-kit#48 — the hub and Pi client (closed)
- jgwill/miadi-orchestration-kit#49 — the Claude Code peer (open; its two-session
  scenario is what the exchange above begins)
