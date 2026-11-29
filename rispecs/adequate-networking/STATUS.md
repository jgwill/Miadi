# Adequate Networking — Status

**As of**: 2026-08-15, one line amended 2026-11-07
**Host measured**: `eury` (from the `gmusic` account)
**Episode**: `miadi-chronicle://2026-06-24-episode-090-networking-ceremonies`
**Upstream repo**: `jgwill/gaia` — commit `42709c0`
**Issue**: `miadisabelle/mightyeagle#16`

Phases are **defined** in `./00-adequate-networking-master.spec.md` § Path. This
file carries only their **state**.

---

## Phase state

| Phase | State |
|---|---|
| 1 — read and adopt | **Done.** The four rispecs exist; this folder reads them. `./adequate-networking.kin.md` names the intended consumers |
| 2 — inventory host-pinned reach | **Not started.** No sweep of packages addressing peers by host address or bare port has been run |
| 3 — declare the mesh | **Partial.** One node of five declared — `ilex`. `larix`, `tilia`, `abies`, `itea` are not |
| 4 — carried identity for factory services | **Not started** in this repo. The pattern runs elsewhere (mia-honcho carries its own door) |
| 5 — runtime precondition check | **Not started.** No doctor in this repo verifies gateway, declaration or client resolution |

---

## What is true on `eury` right now

Every line below was read from command output on 2026-08-15, in the session that
wrote this file. Nothing is recalled.

### Working

- `ilex` is a live peer of `tail3b11eb.ts.net` — `100.122.84.81`, `android`,
  `active; direct` (`./gw.sh ts status`, run inside the gateway container).
- Declared as `ilex 127.0.101.1 8022 ilex.tail3b11eb.ts.net`
  (`/opt/gaia/tailnet-gateway/peers.conf`).
- The name resolves to `127.0.101.1` (`getent hosts ilex.tail3b11eb.ts.net`).
- Forwarder `tailnet-peer@ilex.service` — loaded, active, running.
- `ssh ilex` from `gmusic@eury` opens a shell: `Linux … aarch64 Android`,
  `whoami` → `u0_a194`.
- The `gmusic` client resolves that destination, port 8022, inheriting key and
  host-key policy from the mesh-managed block (`ssh -G ilex`).

### Not verified here

- The gateway's loopback proxies (SOCKS5 `127.0.0.1:1055`, HTTP `127.0.0.1:1056`)
  are documented in `/opt/gaia/tailnet-gateway/CLAUDE.md`. The working ssh path
  proves a SOCKS route end to end; the listener addresses were not queried.
- ~~No mightyeagle package has been tested against a name published this way.~~
  Superseded 2026-11-07: the :3335 app on eury reaches gaia's Redis as
  `red.tail3b11eb.ts.net`. What it uses, how, and what is still open:
  `./eury-platform-remote-services.md`.

### Superseded

- `ilex` at `100.119.147.78` on `ferret-harmonic.ts.net`. A different membership,
  offline. The number appears in older household documents and names nothing that
  answers. Struck through rather than deleted, so a reader meeting it elsewhere
  knows why it is dead.

---

## Provenance of the specs this folder reads

The four rispecs and their episode drop were **written but not committed** at the
time of writing. They live at:

```
/srv/miadi/episodes/miadi-chronicle/2026-06-24-episode-090-networking-ceremonies/nairobi/
├── README.md
├── adequate-networking.md
├── provenance.md
└── rispecs/
    ├── app.specs.md
    ├── tailnet-presence.spec.md
    ├── peer-lane.spec.md
    ├── service-door.spec.md
    └── client-name-resolution.spec.md
```

The `gmusic` account is **drop-only** in the chronicle — it writes files; William's
agent commits and pushes. Until that commit lands, this folder's authority is a
path on one host rather than a reference anyone else can follow.

`jgwill/gaia` commits carrying the implementation:

| commit | date | subject |
|---|---|---|
| `42709c0` | 2026-08-14 | feat(tailnet): ssh out to ilex — the phone that only exists on the other tailnet |
| `c07f882` | 2026-08-13 | docs(foundations): correct the MCP claim — it was a missing SDK, not a missing variable |
| `efe6cb7` | 2026-08-13 | feat(tailnet): ssh into eury from either node, and the ServeConfig shape verified |
| `3ff00df` | 2026-08-13 | feat(tailnet): front doors — a tailnet name for a process that isn't a container |
| `a27de9d` | 2026-08-13 | docs(foundations): Presence Without Routing — naming today's work so it can be taught |
| `3d3c14c` | 2026-08-13 | feat(tailnet): a second tailnet on eury, both directions, without touching the first |

---

## Also written on this host, outside any repo

- `~/.ssh/config` (`gmusic`) — an `ilex` override block above the
  `forest-mesh-managed` region, per `client-name-resolution.spec.md`.
- `/home/gmusic/CLAUDE.md` — mesh section names the move and the gateway principle.
- `/home/gmusic/.agents/skills/miadi-nairobi-semiotic-table/SKILL.md` — markers
  `Adequate Networking` and `nairobi/`.

🌸 A status file that says which of its facts it measured, and which it merely
read, is the only kind the next agent can build on without checking everything
twice.
