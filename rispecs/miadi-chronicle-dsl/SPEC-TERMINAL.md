# miadi-chronicle — the terminal surface (v1.2)

> Status: **implemented** (2026-08-16) · Companion to `SPEC.md` (v1.1)
> The click (§3) re-built 2026-09-23 as the `miadi-terminal` apt package; it
> opens ceremony and circle references too since 0.1.4 (2026-09-30).
> Tracking: `jgwill/Miadi#595` · Grounding: `foundations/resource-addressing-and-terminal-hypermedia/`
> Branch: `feat/595-chronicle-terminal-surface`
> Origin: William's question — "in Terminator, could these become clickable,
> like a custom URI scheme paired with OSC 8 hyperlinks?"
>
> **Answer: yes, through OSC 8 — and the reason is older than any terminal.**
> The 2026-08-07 draft answered "yes, but not through OSC 8", reasoning from
> tmux 3.2a and Terminator's plugin API. William then stated the requirement
> that decides it: *"it would need to work on all terminal."* A plugin lives in
> one emulator's config directory. §1 below now argues from the anchoring
> models instead, which is an argument that does not expire.

## 0. What is implemented

`packages/inquiry-weave` — the package already shipped built ESM, a bin, the
catalog builder, and the root-precedence rule, so the resolver went where the
catalog already was.

| file | holds |
| --- | --- |
| `src/chronicle-dsl.ts` | parser, artifact registry, fragment rule, episode resolution — **pure**, catalog passed as an argument |
| `src/chronicle-terminal.ts` | OSC 8 emission, the `file://` rule, the open ladder |
| `src/cli.ts` | `inquiry-weave resolve <uri> [--web-url <url>] [--raw] [--json]` |
| `test/chronicle-resolve.test.mjs` | 27 cases, each naming what breaks if it regresses |

```
$ inquiry-weave resolve "miadi-chronicle:311/services-inventory"
écoute factorisation logiciels — the relational software factory <miadi-chronicle:311/services-inventory>
  episode 311 · 2026-08-05-episode-311-coute-… · matched by number
  artifact inventory: …/services-inventory.json
  open (artifact): file://gaia/srv/miadi/episodes/…/services-inventory.json
  modality: relational
```

The label line carries an OSC 8 hyperlink; the address rides beside it in
angle brackets. Verified against the live chronicle with the Next.js surface
down — which is the state it was in when this was written.

**Three corrections the foundations packet forced, all applied:**

1. **Rootless is canonical.** `//` is RFC 3986 §3.2's authority marker, so
   every conformant parser reads the first segment as a host —
   `new URL("miadi-chronicle://126")` yields host `126` and an **empty path**.
   It also made `SPEC.md` §8's reserved `//root@…/` growth slot unreachable.
   `miadi-chronicle:092/126` is emitted; `//` is accepted forever on input.
2. **`file://` carries this host.** `file://$(hostname)/abs/path`, never
   `file:///abs/path` — OSC 8 forbids the empty authority *because it breaks
   under ssh*, and on this stack ssh is the normal case.
3. **The fragment rule gained a rename policy** — see §4.3.

## 1. Why OSC 8 — the durable argument

Regex linkification is an **unmarked-anchor** mechanism (Grønbæk & Trigg,
CACM 37(2):40–49, 1994, doi:10.1145/175235.175238):

> "Unmarked anchors have no link markers; normally their location within a
> component must be computed."

An unmarked anchor's **value is the matched text**. So under linkification the
displayed label and the target are necessarily the same string —
`{{ … | label="Mila gathering" }}` cannot be expressed at all. Since `SPEC.md`
§3 is entirely about labels (`show=chip`, `show=card`, `mc.label`), the regex
path **structurally cannot render the DSL's own chip form**.

OSC 8 is a **marked anchor**: declared, retrievable directly from the
selection, carrying a value independent of what is displayed. That is a
property of the two anchoring models, not of any terminal's version number.

Three more reasons, each from a different literature:

- **Portability.** One standard; every OSC 8 terminal inherits it. A plugin
  serves one emulator.
- **Exact delimitation.** Chronicle URIs carry `?` `#` `&` `=` — the characters
  that make a regex guess where a link ends. RFC 3986 **Appendix C** is on
  point, and its remedy is producer-supplied delimiters, not smarter
  recognition. Gruber's own URL regex admits an arbitrary two-paren cutoff.
- **Reflow.** The `id=` parameter groups a link across wrapped lines.

### The emit-both rule, and why it is not a hedge

> "Currently there's no way of detecting whether the terminal emulator supports
> hyperlinks." — the OSC 8 specification, on itself

followed immediately by: a hyperlink *"should not be the only means of figuring
out the target."* Any behaviour that branches on support is unimplementable.
So the escape is emitted **unconditionally**, and the address is printed in
plain sight beside it, wrapped in `<…>` per RFC 3986 App. C.

That satisfies three requirements at once — the OSC 8 spec's own instruction,
Engelbart's open-hyperdocument requirement that every address stay
*"understandable and readable by a user"*, and the practical one: the line
survives `script`, CI capture, a pipe to a file, GNU screen, and xterm, none of
which will ever render the escape. `--raw` drops the escape for callers that
must capture clean bytes.

**Frame: progressive enhancement, not graceful degradation.** The baseline —
a delimited URI and a local path — is guaranteed to everyone; clickability and
the web route are enhancement layers. That is the honest frame precisely
because terminal capability cannot be detected: you cannot degrade from a state
you are unable to observe.

### Operational notes, measured 2026-08-07 on gaia

These have an expiry; the argument above does not.

| layer | state |
| --- | --- |
| herdr 0.7.4 | embeds **Ghostty's terminal core** — per-cell ref-counted hyperlinks, `full_render.visible_hyperlinks`, `retained_fallback.hyperlink_intersection` |
| VTE 0.68 / Terminator 2.1.5 | `set_allow_hyperlink(True)` unconditionally, `terminal.py:149` |
| tmux 3.2a | **zero** `hyperlink` symbols; needs ≥ 3.4 |

Two traps for whoever configures this:

- **`allow-passthrough` is the wrong knob.** It governs the DCS tunnel
  (`\ePtmux;…\e\\`), added in tmux 3.3. OSC 8 in tmux 3.4 is a separate
  mechanism, gated on the `hyperlinks` terminal feature via the `Hls` terminfo
  extension. The correct instruction is `set -ga terminal-features "*:hyperlinks"`.
- **tmux's default feature table** enables `hyperlinks` for only tmux, iTerm2,
  foot, WezTerm and ghostty. VTE/GNOME Terminal/Terminator, kitty, Konsole,
  Alacritty and Windows Terminal need it set explicitly. GNU screen and xterm
  never will.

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
  "ok": true, "uri": "miadi-chronicle://126", "canonical": "miadi-chronicle:126",
  "parsed": { "episodeSegments": ["126"], "artifact": null, … },
  "resolution": { … },
  "artifact": null,
  "open": "file://gaia/srv/miadi/episodes/miadi-chronicle/2026-07-13-episode-126-…",
  "rung": "vessel",
  "modality": "relational"
}
```

**`canonical`** is the rootless normalization — what a caller should persist or
cite. `uri` is what it was handed.

**`open` — the local-first ladder.** The terminal needs one thing to hand a
window manager. Resolution order, first hit wins:

1. artifact target, when the URI names one (§4)
2. `<episode>/README.md` — if present
3. the vessel folder itself — **always exists** once the episode resolved
4. `<MIADI_WEB_URL><route>` — only when `MIADI_WEB_URL` is set

Rung 3 is why this works offline; local-first ideal #3, *"The network is
optional"* (Kleppmann et al., doi:10.1145/3359591.3359737), stated in
resolution terms. `open` is `null` only when the target is unresolved — which
stays exit 0 with `resolved:false`, per SPEC §2 degradation.

**Every `file://` names this host.** `file://gaia/srv/…`, never
`file:///srv/…`. Browsers ignore a file URL's authority; OSC 8 explicitly
forbids that laxity **because it breaks under ssh** — a terminal must refuse to
open a local file when the hostname does not match, and must treat empty or
`localhost` as local. RFC 8089 formalises `file-auth = "localhost" / host` so
that *"a client on another system [can] know that it cannot access the file
system."* On this stack ssh is the normal case, so the empty-authority form
would be a link that opens confidently, on the wrong machine.

**`modality` is a harvest report** in Fox & Brewer's sense (HotOS-VII 1999):
`resolved` is the yield, `modality` is *"the fraction of the data reflected in
the response."* It is printed on **every** human-readable run, and that is its
warrant — HTTP shipped this exact field once (RFC 7234 §5.5 `Warning`,
including code 112 "Disconnected Operation") and RFC 9111 §8.3 obsoleted it
because it *"is not widely generated or surfaced to users."*

**What it closes.** `app/api/chronicle/resolve/route.ts` imports `dsl` and
`resolveRef` but **never `inventoryRef`** — so `?uri=…/311/services-inventory`
returns `resolved:false` from HTTP today. The artifact strip lives only in
`app/articles/[slug]/page.tsx:59`. §7.1 is browser-render-only. Route and
terminal calling one resolver ends that split.

---

## 3. Artifact B — the click: the `miadi-terminal` package

> **Re-built 2026-09-23** (jgwill/Miadi#595). The 2026-08-16 build had
> `inquiry-weave terminal install` write a Terminator plugin and a wrapper into
> one home directory. The wrapper ran node and `inquiry-weave resolve` against
> the chronicle root on disk, with the front, the node path and the bin path
> baked in at install time. It worked on the one host that holds the catalog,
> went stale when the front or node changed, and could not work on a client at
> all. `inquiry-weave terminal` now prints where the click went.

**The client resolves nothing.** A click turns `miadi-chronicle:<ref>` into
`<front>/api/chronicle/open?uri=<ref>` and hands that to the browser. The Miadi
server resolves the reference and redirects to its room (`SPEC.md` §4.1). A
client needs no catalog, no node, and no network call of its own, so the click
is an ordinary desktop integration and installs like one:

```bash
sudo apt install miadi-terminal
miadi-terminal front https://<your Miadi>   # only when MIADI_URL_BASE is not already it
miadi-terminal enable                       # per user: every integration present
```

**Ceremonies and circles** (`SPEC.md` §9; `miadi-terminal` 0.1.4,
jgwill/miadi-orchestration-kit#65). The same click opens `miadi-ceremony:<id>`
and `miadi-circle:<id>`, and the bare wheel id an agent prints:
`circle:1790787727155:2slscw`, `ceremony:<timestamp>:<random>`,
`ceremony:ep<N>:<slug>:<n>`. The opener gives a bare id its scheme
(`circle:X` becomes `miadi-circle:circle:X`) before it builds the open door, so
the server resolves it as it resolves any wheel reference. A bare id counts
only in the form the wheel mints, a timestamp or `ep<N>` after its kind, so the
word `circle:` in running text stays text. The Terminator plugin's pattern and
the opener's are the same string.

Source: `jgwill/miadi-orchestration-kit` → `packages/miadi/deb/miadi-terminal`,
beside `miadi` and `miadi-config`, published to `apt.sanctuaireagentique.com`.

### 3.1 One opener, one integration per place a click happens

| integration | what a click is | installed file | per-user enable |
| --- | --- | --- | --- |
| (all) | — | `/usr/bin/miadi-chronicle-open` | — |
| `desktop` | any application opening `miadi-chronicle:`, `miadi-ceremony:` or `miadi-circle:` — an OSC 8 link in any terminal, a link in a page, `xdg-open` | `/usr/share/applications/miadi-chronicle-open.desktop` | `xdg-mime default` for `x-scheme-handler/miadi-chronicle`, `…/miadi-ceremony`, `…/miadi-circle` (a user enabled before 0.1.4 runs `miadi-terminal enable desktop` again) |
| `terminator` | Ctrl+click a bare reference | `/usr/share/miadi-terminal/terminator/miadi_chronicle_url_handler.py`, linked into `terminatorlib/plugins/` | adds `MiadiChronicleURLHandler` to `enabled_plugins`, with a backup |
| `tmux` | click, or tap on Termux, a bare reference in a pane | `/usr/share/miadi-terminal/tmux/miadi-chronicle.conf` | one `source-file` line in the user's tmux config |

`miadi-terminal status` says what a click opens here and which integrations
are on. A user enables each, because Terminator and tmux read only that user's
config; the package's maintainer scripts never write into a home directory.
`enable` keeps a `.bak-miadi-terminal` of each config as it was before the
first change, and moves the plugin and wrapper the 2026-08-16 installer left
(recognised by the line naming their source) to
`~/.local/share/miadi-terminal/legacy/`, since the old
`~/bin/miadi-chronicle-open` would shadow the new one. That installer's
environment drop-in stays: the session may read its values, and `status`
names it.

**The front** is `MIADI_CHRONICLE_OPEN_URL`, else `MIADI_URL_BASE`, each read
through `miadi-config get` — the environment wins over `/etc/miadi/miadi.env`.
Where `miadi-config` is absent (Termux), the opener reads the environment and
then `$MIADI_ETC/miadi.env` itself, and `miadi-terminal front` writes there.

**Failure is visible.** The Terminator plugin returns the reference itself when
the opener fails, which reaches the desktop handler; the handler, having no
terminal, reports through `notify-send`.

### 3.2 tmux — why a click, and why MouseUp

The 2026-08-07 notes found tmux 3.2a without hyperlink support. Clicking does
not need it. As the click lands, the binding captures the pane inside tmux
into two paste buffers, as shown and with wrapped rows joined (`capture-pane
-b`, `-J`), and passes the opener only the pane id, row and column, never the
pane's text: a prompt starting with `~` or text with braces arrives unchanged,
and output printed after the click (an agent streaming references) cannot
change what it opens. The opener matches the shown rows to the joined lines by
their text, never by counted width, because tmux versions disagree on width
(3.4 and later lay out a character followed by U+FE0F as two cells, 3.2a as
one); the joined line carries a reference that wrapped at the pane edge
whole. Within a row, cells follow the running tmux: a tab runs to the next
stop of 8 (3.7 keeps tabs in its captures), wide characters take two, marks
and format characters none; other widths come from Python's Unicode tables,
so a character newer than them can put a click one cell off. The scheme
matches in any case. A double click opens once.

Measured with a real client on a pseudo-terminal
(`packages/miadi/deb/tests/tmux-click.py`): tmux 3.2a, 3.4, 3.6a (Termux) and
3.7c open the reference under the click. tmux looks when the clicked row
holds `miadi` or `chronicle`, or `circle:` or `ceremony:` for a bare wheel id,
so a scheme split by the pane edge is found from one of its rows; a row of a wrapped reference that holds neither opens
nothing. It checks the row it reports as `mouse_line`, which before 3.6
(measured on 3.2a and 3.4) it cuts at the first wide character, so a
reference after one on the same row is not found there. It needs
`set -g mouse on`.

### 3.3 Termux

Termux cannot install the Ubuntu package: its files live under
`/data/data/com.termux/files/usr`. `build.sh` builds a Termux variant from the
same tree (`packages/miadi/deb/termux/`): the opener, `miadi-terminal` and the
tmux integration, relocated under the prefix, with no Terminator and no
desktop. `xdg-open` there is Termux's, which opens the Android browser. The
apt repository serves one architecture (`amd64`), so the phone installs the
file: `apt install ./miadi-terminal_<version>_all.deb`.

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
name a transition, a parameter, an action, or an event source. A reference that
cannot be durable should not be spellable.

Stated precisely, because the looser version is false: a **bare**
`{state, index}` pair carries no content by which a shifted reference could be
re-matched or a mis-resolution detected. It is not that position cannot be made
durable — Phelps & Wilensky carry node tags alongside the index and resolve by
approximate match — it is that *this* encoding carries no redundancy, and
adding it would amount to describing the transition, at which point the index
is doing no work.

**Conditional by design.** Transitions are positional *in SMDF today*. OMG XMI
gives every model element an `xmi:id`; if SMDF ever mints author-assigned
transition ids under the same uniqueness constraint, `#transition=` becomes
durable and this rule's own principle would then **require** permitting it.

**The sanctioned way to address one**, when it is needed, is by description
rather than position — built from V002-unique names, inheriting their
durability:

```
#transition=(from:<State>,on:<Event>,to:<State>)
```

Gavin Kistner supplied that design in W3C ISSUE-828 (2013): *"the only way to
uniquely talk about a particular transition is to fully describe it."* It
**extends** the rule rather than breaching it — the form becomes spellable
precisely because it became durable. Not implemented.

There is also no `Root/Composite/Leaf` path form in smcraft — V002 makes
hierarchy unnecessary for disambiguation, so `#state=Gathering` is the whole
address.

### 4.3a Rename — the hole V002 does not cover

V002 gives tree-wide unique state names **at a point in time**. It says nothing
about immutability. Under rename `#state=Foo` fails exactly as a positional
reference fails under insertion — and the worse variant, a name reused for a
different state, resolves *successfully* to the wrong element. Content drift
outnumbers outright link rot roughly 3:1 (Jones et al. 2016,
doi:10.1371/journal.pone.0167475), and the silent failure is the damaging one.

**So the honest statement is: name-keyed fragments are durable against
structural motion and fragile against rename.** Three policies, descending in
strength:

1. *names immutable once published* — rename = new state + deprecation
2. *alias table* — the machine carries `former-names`; a reference to a former
   name resolves **with a deprecation signal** rather than failing. XPointer's
   ordered fallback applied locally; Memento's idea without an archive.
3. *bare V002 only* — uniqueness at an instant, renames silently break

**Chosen: (2).** Recorded in code as `RENAME_POLICY = "alias-table-pending"` —
pending because SMDF does not yet carry `former-names`. Until it does, the
status is (3) with (2) declared, which is stated rather than implied.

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

## 7. Status, and what is left

**Done** — `feat/595-chronicle-terminal-surface`:

- [x] the three pure modules ported into `@miadi/inquiry-weave`, rootless-capable
- [x] `inquiry-weave resolve <uri> [--web-url] [--raw] [--json]`
- [x] the open ladder, `file://<host>/…`, harvest-grounded `modality`
- [x] OSC 8 emission with the address beside it; `--raw` for clean capture
- [x] `ARTIFACT_SEGMENTS` as a real registry — `services-inventory` + `state-machine`
- [x] `state-machine` resolution: the `diagrams/` convention, falling back to the census's `smdf_files`
- [x] the fragment rule, refusal reason included, with §4.3a's rename policy declared
- [x] 27 tests, each naming what breaks if it regresses
- [x] the click (§3): `miadi-terminal` — desktop, Terminator and tmux, Termux included, resolved by `GET /api/chronicle/open`
- [x] ceremony and circle references, bare wheel ids included, open through the same click (`miadi-terminal` 0.1.4, jgwill/miadi-orchestration-kit#65)

**Left, in order:**

1. **Wire `app/api/chronicle/resolve/route.ts` to this resolver.** The drift is
   still open: the route imports `dsl` and `resolveRef` but never
   `inventoryRef`, so `?uri=…/311/services-inventory` returns `resolved:false`
   over HTTP while the browser page resolves it. One resolver ends that split —
   and it is the reason the modules moved.
2. **Render the machine.** `renderAscii(def, active?)` and `renderMermaid(def)`
   are exported from `@miadi/stateloom-protocol`, pure and already built.
   `mc.as` accepts `ascii | mermaid | svg`; **`png` is excluded** — it needs a
   host rasterizer, and an artifact reference must not depend on one.
3. **Split the vocabulary in `SPEC.md` §3.** `show=chip` is a *marked anchor
   with a presentation specification*; `show=card`/`inventory`/`diagram` are
   *one-way, read-only, instance transclusion*. Nelson's cut is different-vs-
   same, so metadata **about** a target is a plain link, not a transclusion.
4. **State the two departures with their costs** — we prohibit where the
   literature adds redundancy (defensible: a fragment is a public contract, not
   a private recovery record), and we use a non-HTTP scheme where Linked Data
   says don't (RFC 7595 §3 wants the bidirectional HTTP mapping written down).
5. **Non-reassignment for duplicate numbers.** `alternates` reports the
   ambiguity; it does not fix that backfilling an older duplicate silently
   retargets existing references.
6. *(optional, cheap)* provisional IANA registration — the name was verified
   free against the registry on 2026-07-29; policy is First Come First Served.

