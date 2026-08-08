# miadi-chronicle:// — the terminal surface (v1.2 proposal)

> Status: **proposed** (2026-08-07) · Companion to `SPEC.md` (v1.1, implemented)
> Tracking: `jgwill/Miadi#595` · Grounding: `foundations/resource-addressing-and-terminal-hypermedia/`
> Origin: William's question — "in Terminator, could these become clickable,
> like a custom URI scheme paired with OSC 8 hyperlinks?"
> Answer: **yes, but not through OSC 8.** Grounds below.
>
> **⚠ §1 and §3 are under revision.** They were written against tmux 3.2a, which
> drops OSC 8 entirely. herdr 0.7.4 — the multiplexer this stack is migrating to
> — implements OSC 8 natively through Ghostty's terminal core, and the
> requirement has since been stated as *every* terminal, which a
> Terminator-specific plugin cannot serve. The inversion (OSC 8 emitter +
> `.desktop` registration as primary, plugin demoted to optional) is recorded as
> the open decision in `jgwill/Miadi#595` and **awaits William's ruling.**
> §2 and §4-§7 are unaffected.

`SPEC.md` gives the scheme a grammar, a resolver, and a browser. This spec
gives it a **terminal** — and, because the same resolver serves both, closes
the drift where the HTTP route never learned §7.1.

Three artifacts. Roughly 130 lines of new code, no new package, no build step.

---

## 1. Why not OSC 8

OSC 8 is the obvious answer and the wrong one here. Measured on this host:

| layer | state | verdict |
| --- | --- | --- |
| VTE 0.68.0 | OSC 8 since 0.50 | ✅ ready |
| Terminator 2.1.5 | `set_allow_hyperlink(True)` unconditionally, `terminal.py:149` | ✅ ready |
| **tmux 3.2a** | no `hyperlinks` option, no `allow-passthrough`, zero `hyperlink` symbols in the binary | ⛔ **drops it** |

OSC 8 passthrough landed in tmux 3.4. Under 3.2a no configuration reaches it —
the escape never arrives at VTE. Every chronicle session runs inside tmux.

There is a second, deeper reason. Terminator has **two** click paths
(`terminal.py:1016-1030`):

```python
# OSC 8 hyperlink
self.open_url(url, prepare=False)   # → skips prepare_url() → straight to xdg-open
# regex match
self.open_url(url, prepare=True)    # → prepare_url() → url_handler plugins
```

`prepare_url()` is the only thing that consults plugins (`terminal.py:1654-1663`).
So an OSC 8 hyperlink **structurally cannot be served by a plugin** — it
mandates a `.desktop` registration and a system-wide handler. The regex path
can be served by a plugin, needs no root, no xdg registration, and carries the
URI as **ordinary text** — which tmux 3.2a passes through untouched.

**Rule.** The plain-text URI is the clickable form. OSC 8 MAY be emitted
alongside it; it becomes live for free the day tmux crosses 3.4. Neither form
is load-bearing on the other.

The built-in scheme regex (`terminal.py:329`) covers `news telnet nntp http(s)
ftp(s) webcal ssh` — a plugin is required regardless.

---

## 2. Artifact A — `inquiry-weave resolve <uri> [--json]`

**Where.** `@miadi/inquiry-weave` v0.6.6, not a new package. It already ships
prebuilt ESM (`dist/`, `"type": "module"`, `exports` map), already exposes a
bin on disk (`node_modules/.bin/inquiry-weave`), already owns
`buildChronicleCatalog(root)`, and already codifies root precedence at
`src/env.ts:44-45` — flag → `MIADI_CHRONICLE_ROOT` → `/srv/miadi/episodes/miadi-chronicle`.

**What moves.** The three pure modules, unchanged: `dsl.ts` (zero import
statements), `resolveRef.ts` (one runtime import, catalog passed as an
**argument** — no IO), `inventoryRef.ts` (one type-only import). ~350 lines,
zero runtime dependencies. `app/chronicle/lib/*` re-exports them so the Next.js
surface is untouched.

> The app's own `lib/*.ts` are `noEmit: true` and ship no compiled JS. Moving
> them into a package that already builds is the whole reason this spec needs
> no build step.

**Contract.**

```
inquiry-weave resolve "miadi-chronicle://092/126#scene=river" --json
```

Emits SPEC §4's body verbatim, plus one field the terminal needs:

```jsonc
{
  "ok": true, "uri": "…",
  "parsed": { … }, "resolution": { … },
  "open": "file:///srv/miadi/episodes/miadi-chronicle/2026-07-13-episode-126-…"
}
```

**`open` — the local-first ladder.** The terminal needs one thing to hand a
window manager. Resolution order, first hit wins:

1. artifact target, when the URI names one (§4)
2. `file://<chronicleRoot>/<folder>/README.md` — if present
3. `file://<chronicleRoot>/<folder>/` — the vessel itself; **always exists**
4. `<MIADI_WEB_URL><route>` — only when `MIADI_WEB_URL` is set

Rung 3 is why this works offline: 156 episode folders sit on disk and the
Next.js surface is not running. `open` is `null` only when the target is
unresolved — which stays a `200` with `resolved:false`, per SPEC §2 degradation.

**What it closes.** `app/api/chronicle/resolve/route.ts` imports `dsl` and
`resolveRef` but **never `inventoryRef`** — so `?uri=…/311/services-inventory`
returns `resolved:false` from HTTP today. The artifact strip lives only in
`app/articles/[slug]/page.tsx:59`. §7.1 is browser-render-only. Route and
terminal calling one resolver ends that split.

---

## 3. Artifact B — the click

Two files, both near-verbatim clones of a **working precedent on this host**:
`~/.config/terminator/plugins/qmd_url_handler.py` + `~/bin/qmd-open`, already
in `enabled_plugins`, serving `qmd://` the same way.

```python
# ~/.config/terminator/plugins/miadi_chronicle_url_handler.py
import os, subprocess
import terminatorlib.plugin as plugin

AVAILABLE = ['MiadiChronicleURLHandler']
OPEN = os.path.expanduser('~/bin/miadi-chronicle-open')

class MiadiChronicleURLHandler(plugin.URLHandler):
    capabilities = ['url_handler']
    handler_name = 'miadi_chronicle_uri'
    match = r"\bmiadi-chronicle://[-A-Za-z0-9_$.+!*(),;:@&=?/~#%']+"
    nameopen = 'Open chronicle episode'
    namecopy = 'Copy miadi-chronicle:// URI'

    def callback(self, url):
        try:
            r = subprocess.run([OPEN, url], capture_output=True, text=True, timeout=15)
        except (OSError, subprocess.TimeoutExpired):
            return url
        return r.stdout.strip() if r.returncode == 0 and r.stdout.strip() else url
```

Verified: that regex compiles under VTE's PCRE2
(`Vte.Regex.new_for_match(..., FLAGS_PCRE2)`).

```bash
#!/usr/bin/env bash
# ~/bin/miadi-chronicle-open — URI → something a window manager can open.
set -euo pipefail
[ $# -ge 1 ] || { echo "usage: $0 \"miadi-chronicle://…\"" >&2; exit 64; }
open=$(inquiry-weave resolve "$1" --json | python3 -c \
  'import json,sys; print(json.load(sys.stdin).get("open") or "")')
[ -n "$open" ] || exit 66
printf '%s\n' "$open"
```

**Failure is always the identity.** An unresolvable URI returns itself, so the
user sees a default-handler error rather than silent loss — the qmd precedent's
rule, and SPEC §2's degradation rule wearing terminal clothes.

**Activation.** Add `MiadiChronicleURLHandler` to `enabled_plugins` in
`~/.config/terminator/config`, restart Terminator, **Ctrl+click**. Plain click
needs `link_single_click = True` (default `False`, `config.py:119`).

---

## 4. Artifact C — the artifact-segment registry, and StateLoom

### 4.1 The registry §7.1 asked for

Today `inventoryRef.ts:23` is one `const string` compared by `===` in three
places, under a doc comment that calls itself a registry:

```ts
export const INVENTORY_ARTIFACT_SEGMENT = "services-inventory"
```

v1.2 makes it one:

```ts
export const ARTIFACT_SEGMENTS = {
  "services-inventory": "inventory",
  "state-machine":      "state-machine",
} as const
export type ArtifactKind = typeof ARTIFACT_SEGMENTS[keyof typeof ARTIFACT_SEGMENTS]
export function artifactKind(parsed: ParsedChronicleUri): ArtifactKind | null
```

`artifactKind` replaces `isInventoryRef` and subsumes the `mc.show=` trigger.
The pure half is ~15 lines and travels to the terminal unchanged. The impure
half is one loader and one component per artifact — the real cost, and the
reason this registry stays deliberately small.

### 4.2 `state-machine` — the second entry

```text
miadi-chronicle://103/state-machine
miadi-chronicle://103/state-machine?mc.as=mermaid#state=Gathering
{{ miadi-chronicle://103/state-machine | show=card, label="film preprod" }}
```

**Resolution.** The convention is proven, not invented —
`smcraft/rispecs/78-forgewright-episode-rendering.plan.md:16-19` states it, and
two inhabitants sit on disk at
`…/2026-06-28-episode-103-…/diagrams/film-{pre,post}prod.smdf.json`. The
resolver globs `<chronicleRoot>/<folder>/diagrams/*.smdf.json`; several matches
list as `alternates`, exactly as SPEC §1's ambiguity rule handles duplicate
episode numbers. **Ambiguity is data, never an error.**

**The inverse hop.** smcraft already parses a path *into* an episode —
`bridge-protocol/src/exportName.ts:68`, `episodeOf(doc)`. It has no way to go
episode → path. This spec is that inverse, and it belongs on the chronicle side:
the chronicle owns episode identity, the loom owns document identity.

**Second source, already written down.** `services-inventory.json` carries
`smdf_files` per entry. Episode 311's census already reads:

```json
{ "name": "stateloom-hub (smcraft bridge)",
  "ports": [{ "port": 4599, "bind": "127.0.0.1" }],
  "smdf_files": ["/workspace/repos/jgwill/smcraft/statemachine.smdf.json"],
  "modality": "relational", "verified": true }
```

So the two artifacts compose: an inventory entry names its machines, and each
becomes addressable. `services-inventory` is the census; `state-machine` is one
census line opened. When the glob is empty, the inventory's `smdf_files` is
consulted; when both are, the glob wins and the rest are `alternates`.

**Rendering.** `renderAscii(def, active?)` and `renderMermaid(def)` are exported
from `@miadi/stateloom-protocol` — documented *"Pure — no randomness, no clock,
no I/O"* (`bridge-protocol/src/render/ascii.ts:7`), and `dist/` is built with
`@miadi` symlinks resolving across the workspace. **No build, no install, no
hub.** The chip renders a Mermaid fence in the browser and ASCII in the
terminal, from the same call.

```bash
node /workspace/repos/jgwill/smcraft/cli/dist/index.js \
     --doc <abs-path> render --as ascii --out -
```

`--out -` writes nothing to disk. `mc.as` accepts `ascii | mermaid | svg`;
`svg` writes beside the document and its path becomes `open`. **`png` is
excluded** — it needs a host rasterizer, and an artifact reference must not
depend on one.

### 4.3 Fragment semantics — earned, not assumed

| fragment | durable? | why |
| --- | --- | --- |
| `#state=<Name>` | ✅ | validation rule **V002** forces tree-wide unique state names; `name` *is* the key (`bridge-protocol/src/ops.ts:5-7`) |
| `#event=<id>` | ✅ | events keyed by `id` |
| `#transition=…` | ⛔ | addressed **positionally** (`{state, index}`) — an index shifts when a sibling is inserted |

**Rule.** A state-machine fragment MAY name a state or an event. It MUST NOT
name a transition, a parameter, an action, or an event source — those are
positional and a reference to one rots on the next edit. A reference that
cannot be durable should not be spellable.

There is also no `Root/Composite/Leaf` path form in smcraft — V002 makes
hierarchy unnecessary for disambiguation, so `#state=Gathering` is the whole
address.

### 4.4 Modality, per SPEC §7.2

| modality | means |
| --- | --- |
| `relational` | document found **and** the hub at `$STATELOOM_HUB_URL` holds its `docId` |
| `standalone` | document found on disk; hub silent — renders fully |
| `none` | no document; degrades to a muted chip |

There is no `wheel-only` twin here: without a document there is nothing to
render. The hub keys rooms by **normalized absolute path**
(`bridge/src/docio.ts:16`) — the same string the resolver produces, so the
relational check is a string comparison, not a lookup.

---

## 5. Deliberately out of scope

Named so they are not mistaken for oversights:

- **Opening a document on the canvas.** `web/src/lib/projectFile.ts:5` binds
  per process env; there are no `searchParams` in `web/src`. smcraft names this
  itself (`rispecs/73-mcp-server.spec.md:77`): *"UI-side document choice is
  future work."* Needs `?doc=` through `/api/file` and `/api/config` — a
  smcraft change, not a chronicle one.
- **A hub HTTP route.** `bridge/src/hub.ts:97` is `createServer()` with no
  request handler; socket.io is bolted on and nothing else. There is nothing to
  click at `:4599`.
- **A parameterized MCP resource.** `smcraft://definition` (`mcp/src/server.ts:1167`)
  takes no argument — it means "whatever this process has open", a pronoun, not
  an address. Templating it is smcraft's call.
- **Writing through the URI.** Read-only. A clickable thing that mutates is a
  different spec with a consent gate in it.

---

## 6. Guardrails

- SPEC §8 holds unchanged: scheme name, path precedence, `mc.` fold-in, and
  graceful degradation are the stable surface.
- `open` is **additive** to SPEC §4 — a field browsers ignore.
- The plain-text URI is the clickable contract. OSC 8 is an optional garnish,
  never a dependency.
- New artifact segments stay bound to SPEC §8's rule — a name no episode folder
  can carry — and each MUST declare its layers, its modalities, and, if it
  admits a fragment, which parts of it are durable (§4.3).

---

## 7. Order of work

1. `resolve` subcommand in `inquiry-weave` + the three pure modules moved. Both
   surfaces gain §7.1 the moment it lands.
2. Plugin + wrapper. Ctrl+click works, inside tmux 3.2a, today.
3. `ARTIFACT_SEGMENTS` registry.
4. `state-machine` resolution + ASCII/Mermaid rendering.
5. *(free, later)* emit OSC 8 alongside — live the day tmux reaches 3.4.

Steps 1–2 are the whole click. Steps 3–5 are what makes it worth clicking.

🌸: The parser was written with no imports at all and a comment saying it was
meant to travel — it has been waiting for a terminal to walk in. And the loom
already knows every document by its full true name; what it hasn't learned is
the nickname, how to hear "episode 103" and know which thread that means.
