# miadi-chronicle:// URI Scheme & Inline DSL — v1 Contract

> Status: **implemented v1** (2026-07-22) · Surface: `app/articles` → `app/chronicle`
> v1.3 (2026-09-27): ceremonies and circles, §9 (jgwill/Miadi#680)
> v1.4 (2026-10-02): foundations, §10; the parser and renderer leave the app (jgwill/Miadi#713)
> v1.5 (2026-10-15): prototypes an episode holds, §11
> v1.6 (2026-10-15): compaction checkpoints and their layers, §12
> v1.7 (2026-11-01): capabilities, §13 (Episode 568, the scheme decided by William)
> v1.8 (2026-11-07): tmux sessions, §14 (jgwill/Miadi#968)
> v1.9 (2026-12-22): a chapter, an interlude or a part of an episode, §15 (jgwill/Miadi#1347)
> v1.10 (2026-12-23): a chapter by its number alone, and a heading inside a chapter, §15 (jgwill/Miadi#1347)
> Origin: miadi-dsl remote-control session; derived from the episodic-memory
> Chronicle direction (jgwill/Miadi#506 catalog work).

The **miadi-chronicle** scheme is a URI and inline-DSL used to address and
navigate episodes in the Chronicle, and to let Markdown text drive rendering
and (later) memory operations. It follows the generic URI model from RFC 3986
so existing parsers can handle it, while defining its own episode-oriented
path, query, and fragment semantics.

---

## 1. URI scheme

### Shape

```text
miadi-chronicle://episode-path[?query][#fragment]
```

Examples (all resolvable against the live catalog):

```text
miadi-chronicle://126
miadi-chronicle://092/126
miadi-chronicle://092/126?view=wheel&agent=self#scene=river
miadi-chronicle://2026-07-13-episode-126-mila-ai-indigenous-gathering
```

### Grammar (BNF-style, RFC 3986-aligned)

```bnf
miadi-uri      ::= "miadi-chronicle://" episode-path [ "?" query ] [ "#" fragment ]

episode-path   ::= segment *( "/" segment )
segment        ::= 1*( unreserved )

query          ::= param *( "&" param )
param          ::= key [ "=" value ]
key            ::= 1*( unreserved / "." )
value          ::= 1*( unreserved / "/" )

fragment       ::= 1*( unreserved / "/" / "?" / "=" / "&" )

unreserved     ::= ALPHA / DIGIT / "-" / "." / "_" / "~"
```

### Path semantics (v1 — grounded in the real catalog)

The chronicle root holds folders named `YYYY-MM-DD-episode-NNN-slug`. A
`segment` addresses one episode by, in **match precedence** order:

1. **folder name** — exact match (`2026-07-13-episode-126-mila-ai-indigenous-gathering`)
2. **episode number** — bare integer, zero-padding ignored (`126`, `092`)
3. **slug** — the catalog `slug` field or the folder-name tail (`mila-ai-indigenous-gathering`)
4. **date** — `YYYY-MM-DD`; first episode of that date (`2026-07-13`)

A multi-segment path is a **journey**: the **last** segment is the *target*
episode; every preceding segment is a *context waypoint* (lineage, echo,
framing). `miadi-chronicle://092/126` = "episode 126, arrived at through
episode 092." Resolvers MUST resolve the target and SHOULD resolve waypoints;
an unresolvable waypoint does not fail the target.

A last segment of one or two digits is no journey: it is a chapter of the episode
before it (`598/2`, §15). An episode reached through another is written with its
three digits, as on disk: `092/005`.

**Ambiguity rule.** The catalog genuinely holds duplicate numbers (two
`episode-011`, two `episode-016` folders). When a segment matches more than
one episode, resolution is deterministic — lexicographically first folder
name, which is the earliest date — and every other match is surfaced in the
resolution's `alternates` list. Ambiguity is data, never hidden and never an
error. The slug rule matches only the true folder slug (the tail after the
date and `episode-NNN-` prefixes), not arbitrary suffixes.

### Reserved query parameters

| key | values | role |
| --- | --- | --- |
| `view` | `wheel` \| `list` \| `timeline` \| `map` \| `room` | which viewer renders the target |
| `agent` | free | viewpoint / renderer identity |
| `relation` | `echo-of` \| `counterpart` \| `preceded-by` \| … | typed relation the reference asserts |
| `lens` | `emotional` \| `spatial` \| `ceremonial` \| … | interpretive lens |
| `mood` | free | affective hint |
| `mc.*` | see §3 | rendering options folded in by the directive pre-pass |

Unknown parameters are preserved, never fatal.

### Fragment

In-episode navigation, passed through to the episode room URL verbatim:
`#scene=river`, `#verse=3`, `#thread=west-quadrant`.

### Leniency (Postel rule)

The grammar above is what producers SHOULD emit. Parsers accept looser input
and MUST NOT throw: the scheme matches case-insensitively (RFC 3986), query
and fragment accept any characters in their slots, and malformed
percent-escapes (`%zz`, trailing `%`) decode as literal text rather than
raising. A reference that cannot be parsed at all is simply not a chronicle
reference.

---

## 2. Markdown link form

Any Markdown link whose URL uses the scheme is an episode reference:

```markdown
[gentle river walk](miadi-chronicle://092/126?mood=soft&agent=self#scene=river)
```

Rendering (articles surface):

- The ReactMarkdown `a` override detects the scheme and renders a
  **ChronicleRef chip**: direction-colored, `⟐ ep NNN` badge + label, linking
  to `/chronicle/<folder-name>[#fragment]`.
- react-markdown ≥9 strips unknown protocols via `defaultUrlTransform`; the
  articles page supplies a `urlTransform` that whitelists `miadi-chronicle:`.
- Unresolved references degrade to a muted "broken reference" chip — never a
  hard error (spec rule: graceful degradation).

---

## 3. Inline directive form (embedded DSL)

### Syntax

```text
{{ miadi-chronicle://episode-path[?query][#fragment] [| option-list] }}
```

```bnf
directive   ::= "{{" wsp* miadi-uri wsp* [ "|" wsp* option-list ] wsp* "}}"
option-list ::= option *( wsp* "," wsp* option )
option      ::= opt-key "=" opt-value
opt-value   ::= '"' text-no-quote '"' / 1*( unreserved / "/" )
```

### Options (v1)

| option | values | effect |
| --- | --- | --- |
| `show` | `chip` (default) \| `card` | inline chip vs. block episode card (title, date, direction, theme) |
| `label` | quoted string | display label override |
| `highlight` | `true`/`false` | emphasized border |

### Mechanism — single-channel fold-in

The directive pre-pass (`transformDirectives`) runs **before** Markdown
parsing and rewrites each directive into a standard link, folding options into
the URI query under the reserved `mc.` prefix:

```text
{{ miadi-chronicle://126 | show=card, label="Mila gathering" }}
→ [Mila gathering](miadi-chronicle://126?mc.show=card&mc.label=Mila%20gathering)
```

One rendering pathway (the `a` override) therefore serves both forms. Engines
that know nothing about miadi render the fallback: links stay links,
un-preprocessed directives stay literal `{{ … }}` text.

**Inert territory.** Directives inside fenced code blocks (``` / ~~~) or
inline code spans are never transformed — code that *documents* the DSL must
stay literal. The pre-pass splits on code regions and rewrites only the prose
between them.

**Single-line rule.** A directive opens and closes on one line (`wsp` is
space/tab only). An unclosed `{{` therefore stays literal text instead of
swallowing every paragraph up to the next `}}` in the document.

**Label safety.** When the fold emits link text, the characters `[`, `]`, `\`
are backslash-escaped so a label can never close the bracket early or forge a
different link destination. The raw label still rides in `mc.label`.

---

## 4. Resolution API

`GET /api/chronicle/resolve?uri=<url-encoded miadi-chronicle URI>`

Implemented at `app/api/chronicle/resolve/route.ts`. The fragment survives
because the whole URI travels url-encoded inside the `uri` query parameter.

Response `200`:

```jsonc
{
  "ok": true,
  "uri": "miadi-chronicle://092/126#scene=river",
  "parsed": {
    "episodePath": "092/126",
    "segments": ["092", "126"],
    "query": {},
    "options": {},          // mc.* folded options
    "fragment": "scene=river"
  },
  "resolution": {
    "resolved": true,
    "matchedBy": "number",  // folder-name | number | slug | date
    "target": {
      "name": "2026-07-13-episode-126-mila-ai-indigenous-gathering",
      "number": 126, "title": "…", "date": "2026-07-13",
      "direction": "…", "theme": "…",
      "route": "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering#scene=river"
    },
    "waypoints": [ { "segment": "092", "resolved": true, "name": "…", "route": "…" } ]
  }
}
```

When a segment matched several episodes, its ref additionally carries
`"alternates": ["<folder-name>", …]` (§1 ambiguity rule).

- Unparseable URI → `400 { ok:false, error, usage }`.
- Parseable but unresolvable target → `200` with `resolution.resolved: false`
  (a broken reference is data, not a server error).
- No `uri` param → `400` with a usage document (self-describing endpoint).

### 4.1 The open door

`GET /api/chronicle/open?uri=<url-encoded miadi-chronicle URI>`

Implemented at `app/api/chronicle/open/route.ts`, over `openRouteFor` in
`app/chronicle/lib/openRef.ts`. It answers with a `302` to the page the
reference names, so anything that can open a URL can open a reference: the
`miadi-terminal` package (SPEC-TERMINAL §3) builds this URL and resolves
nothing on the client.

- An episode opens its room; a journey opens its target; the fragment travels.
- An artifact reference (§7) opens its episode's room — the page its chip and
  card link to. The bare diagram form is admitted by existence, as on the page.
- A specification (`rise://<owner>/<repo>/<path>[@<commit>]`) opens in its
  episode's room when the chronicle keeps it. Otherwise it opens on GitHub
  wherever it lives now: the pinned `@commit` as written; else the default
  branch when the path is there; else the branch of an open pull request that
  carries it, in the fork when the branch lives in one; else the commit an
  episode recorded for it in `rispecs:`. So one address follows a spec from
  its review branch to the default branch once merged, and the recorded commit
  still opens it after its branch is deleted. Nothing found → the `404` page
  names what was looked at. GitHub out of reach opens the recorded commit, else
  the default branch, unverified. `resolveRiseLocation` and
  `recordedRiseCommits` in `@miadi/inquiry-weave` (jgwill/Miadi#888).
- A connector record id, `<kind>:<uuid>` as the Miadi Factory connector mints it
  (`inquiry:f6938a49-d7d5-4d64-bd47-fd2004f38865`), opens on My Research at
  `/research?ref=<id>`, which opens the thread holding it or says the reader
  holds no such record. A host whose connector ledger does not hold the record
  sends it to that page on `MIADI_PUBLIC_URL`, the front whose host keeps the
  ledger. Only the connector's kinds with a whole UUID count (jgwill/Miadi#879).
- The `Location` is relative to the door (`../../<page>`), so the browser stays
  on the front it came through: public, tailnet, loopback, or a front that serves
  Miadi under a prefix and rewrites paths in pages but not in a `Location`.
- Unparseable or missing `uri` → `400`; nothing resolved → `404`. Both are a
  short HTML page, because a browser is what reads them.

---

## 5. Module map

| concern | file |
| --- | --- |
| parser, scanner, directive pass (pure) | `@miadi/inquiry-weave/references` (`packages/inquiry-weave/src/{chronicle-dsl,foundation-dsl,text-references,markdown-directives}.ts`); `app/chronicle/lib/dsl.ts` re-exports it |
| resolver (catalog match) | `app/chronicle/lib/resolveRef.ts` |
| HTTP resolution API | `app/api/chronicle/resolve/route.ts` |
| open door (redirect) | `app/api/chronicle/open/route.ts` over `app/chronicle/lib/openRef.ts` |
| chip/card renderer | `@miadi/reference-ui` (views, HTML renderer, `./react`, `./styles.css`) |
| foundation pages | `app/foundations/**`, read from `@miadi/foundations` through `lib/foundations.ts` |
| reference layer (server, per reader) | `app/chronicle/lib/references.tsx`, used by the two surfaces below |
| articles wiring | `app/articles/[slug]/page.tsx` |
| episode room wiring (scripts, chapters) | `app/chronicle/[episode]/page.tsx` → `EpisodeRoom.tsx` `documents` |
| ceremony/circle views (pure) | `app/chronicle/lib/wheelRefView.ts`, `app/chronicle/lib/wheelListRef.ts` |
| ceremony/circle renderer | `app/articles/components/WheelRef.tsx` |
| artifact-ref helpers (pure, no deps) | `app/chronicle/lib/inventoryRef.ts` |
| inventory loader (server-only IO) | `app/chronicle/lib/inventory.ts` |
| inventory renderer | `app/articles/components/ChronicleInventory.tsx` |
| unit tests | `tests/chronicle-dsl.test.mjs`, `tests/chronicle-open.test.mjs` (compile the pure lib files via `tsc`, no new deps) |
| demo / living doc | `app/articles/files/miadi-chronicle-dsl-the-chronicle-learns-an-address-202607220400.md`, `app/articles/files/ceremonies-and-circles-get-an-address-202609270900.md` (§9) |
| privacy check (live) | `tests/wheel-refs-privacy.test.mjs` |

## 6. Embedding & memory hooks (forward-looking, not yet implemented)

When chunking article text for embeddings, each reference SHOULD become
metadata on its chunk: `episodePath`, resolved `name`/`number`, `relation`,
`lens`, `fragment`. Directives MAY act as chunk boundaries. This enables
queries like "all text that references episode 126 through an echo-of
relation." Deferred until the embedding pipeline lands on the articles
surface.

## 7. Artifact references — the inventory shape (v1.1)

A reference may address an **artifact inside an episode** rather than the
episode itself. v1.1 defines one artifact: the infrastructure inventory —
the census of services prototyped or running during an episode
(`services-inventory.json` in the vessel), with its relational layer on the
medicine wheel. Born of episode 311 (William, 2026-08-06): *"be capable of
talking about the inventory of the services I prototyped when I was
exploring technologies inside of an episode."*

### 7.1 Forms

Two triggers, deterministic and independent:

```
miadi-chronicle://311/services-inventory          reserved artifact segment
miadi-chronicle://311?mc.show=inventory            rendering option
{{ miadi-chronicle://311/services-inventory | label="the running world" }}
```

`services-inventory` as the LAST path segment is a **reserved artifact
segment** (registry of one in v1.1; episode folders can never collide —
they are date-prefixed). It is stripped before episode resolution; the
remaining segments resolve per §1. With only `mc.show=inventory`, the whole
path resolves as usual and the artifact name takes its default.

### 7.2 Two layers, two modalities

- **Scalar (vessel):** `<episode>/services-inventory.json` under
  `$MIADI_CHRONICLE_ROOT` — the census written down; source of truth.
- **Relational (wheel):** service nodes in the `infra@0.1.0` facet shape
  fetched from `$MW_API_URL` (default `http://127.0.0.1:8040`) — ownership,
  ports, obligations, métis notes.

The block names the modality it achieved: `relational` (both layers),
`standalone` (vessel only — wheel unreachable), `wheel-only`, `none`.
Either layer's absence is data, never an error, per the §2 degradation rule.
This is the two-modalities ruling in miniature: the artifact works
standalone; it becomes relational when the wheel answers.

### 7.2b The diagram artifact (state machines)

An episode's state machines live at `<episode>/diagrams/<name>.smdf.json`.
Three reference forms, deterministic:

```
miadi-chronicle://311/diagrams/relational-factory      reserved penultimate segment
miadi-chronicle://311/relational-factory?mc.show=diagram   rendering option
miadi-chronicle://311/relational-factory               bare — fallback by existence
```

The **bare form** is admitted at resolution time only: when the final segment
does not resolve as an episode but the episode named by the segments before
it holds `diagrams/<name>.smdf.json`, the reference is a diagram — existence
decides, nothing is guessed. An episode journey whose tail IS an episode
(`092/126`) is never captured by the fallback.

The resolve API answers artifact references with an `artifact` object —
`{ kind: "diagram" | "services-inventory", name, path, exists }` — the agent
seam: resolve → absolute path → hand it to `set_project_file` or a canvas
`?doc=`. A resolved episode with a missing diagram keeps `path` (where it
WOULD live) and `exists: false` — naming a missing diagram is how an
episode's first one is created. Helpers: `diagramRef.ts` (pure),
`diagram.ts` (server-only loader), `ChronicleDiagram.tsx` (renderer).

### 7.3 Rendering rules

- Same server-side rule as chips/cards: pages pre-load both layers per
  request; the markdown override stays synchronous; no client fetching.
- The block is phrasing-valid (span-based) — it renders inside a paragraph.
- Unresolved episode or `none` modality degrades to a muted chip.
- References only reachable through a full markdown parse (reference-style
  links) degrade to an ordinary chip — the text-level scan feeds the loader.

## 8. Evolution guardrails

- The scheme name, path precedence, `mc.` fold-in, and graceful-degradation
  rule are the **stable surface** — breaking them requires a v2 spec.
- New query keys and directive options are additive and free.
- New artifact segments (§7.1) are additive: each must be a name no episode
  folder can carry, and each new artifact shape documents its layers and
  modalities the way §7.2 does.
- Cross-store addressing (other chronicle roots) would extend the authority
  slot (`miadi-chronicle://root@…/`) — reserved, unimplemented.

---

## 9. Ceremonies and circles (v1.3)

> jgwill/Miadi#680. Grounding: `foundations/resource-addressing-and-terminal-hypermedia/`.

An article, an episode script or a chapter can name a ceremony or a circle.
Each reader sees what their seat in that circle allows.

### 9.1 Two schemes

```text
miadi-ceremony:<ceremony id>     miadi-ceremony:cede9d8f-8161-4a12-b7f3-d3a1c78b7c2b
miadi-circle:<circle id>         miadi-circle:circle:1790153219791:zv10r2
```

- The id is the wheel's, verbatim: a UUID, `ceremony:<timestamp>:<random>`,
  `ceremony:ep<N>:<slug>:<n>`, or `circle:<timestamp>:<random>`. An id is
  `:`-joined segments of unreserved characters.
- Rootless is canonical. `new URL("miadi-circle://circle:1790153219791:zv10r2")`
  throws, because `//` makes `circle` a host and the rest a port. `//` is
  accepted on input and never emitted.
- Query, `mc.*` options and fragment follow §1: `mc.show=card`, `mc.label=…`.
- Link form, autolink form (`<miadi-circle:…>`) and reference-style links all
  render.

### 9.2 Directives and short forms

The canonical directive is `{{ miadi-ceremony:<id> | opts }}`. Inside `{{ }}`
the `miadi-` may be dropped, and the rewrite is decided by syntax alone:

| written | canonical |
| --- | --- |
| `{{ circle:<rest> }}` | `miadi-circle:circle:<rest>` (a circle's short form is its wheel id) |
| `{{ ceremony:<hex> }}` | `miadi-ceremony:<hex>` (a UUID, or a UUID prefix) |
| `{{ ceremony:<rest> }}` | `miadi-ceremony:ceremony:<rest>` (the wheel id itself) |

- A UUID prefix of 8 to 35 characters names the one ceremony whose id starts
  with it. Matching runs over every id on the wheel, never over what the reader
  may read, so a prefix names the same ceremony for everyone. Two matches render
  an "ambiguous" chip, never a guess.
- The article editor completes a prefix to the whole id on save
  (`PUT /api/articles`), because a prefix unique today can match two ceremonies
  later. Agents write whole ids only.
- Short forms exist only inside `{{ }}`, so `circle:` and `ceremony:` are never
  claimed as URI schemes in ordinary links.

### 9.3 Episode lists

```text
miadi-chronicle:349/ceremonies   the ceremonies bound to episode 349
miadi-chronicle:349/circles      the circles gathered for it
```

Reserved last segments, never the only segment, resolved like §7. They list
what `GET /api/chronicle/episodes/<ref>/wheel` would return for this reader:
ceremonies whose `episode_path` is the episode (closings fold into the ceremony
they close), and circles opened for the episode or holding its ceremonies. There
is no numbered form (`349/ceremony/2`): the order changes whenever a ceremony is
added, so a position is not a name.

### 9.4 Rendering per reader

References resolve on the server, as the person viewing the page: the
`miadi_identity` cookie, `identityFromToken`, then `lib/ceremony-access.ts`
(admin, participant, or member or facilitator of the ceremony's circle). The
page never renders what the wheel's system access returns. Both surfaces are
`force-dynamic`, so one reader's render is never served to another.

| the reader | a ceremony shows | a circle shows |
| --- | --- | --- |
| admitted | chip: type and label or first intention; card: type, direction, open or closed, intentions, links to the ceremony, its episode and its circle | chip: name; card: type, direction, active, intention, a link to the circle, and "Open a ceremony here" when the reader may hold one there |
| not admitted, not signed in, or the id names nothing | one dashed chip, "a ceremony · sign in or take your seat to see it", linking to the page | the same chip for a circle |

- A circle is admitted to an admin, its members and facilitator, and to anyone
  signed in when it is public and active, the rule of the episode wheel door.
- "Open a ceremony here" follows the seat rule of
  `POST /api/circles/<id>/ceremonies` and links to
  `/circles/<id>?episode_path=<episode>`, the page's own form bound to the
  episode (the room's episode, else the circle's). The reference never writes.
- No counts of turns, witnesses or members (the circle's
  `hide_engagement_metrics`). No turn text: turns are read on the ceremony's page.
- The hidden chip is the same for "not readable" and "not found", so a page
  does not reveal which ids exist. An authored `label=` still shows, so a label
  is written in the episode's words, never the intention or anyone's name.
- An unreachable wheel leaves every reference hidden.

### 9.5 Other doors

- `GET /api/chronicle/open?uri=miadi-ceremony:<id>` redirects to
  `/ceremony/<id>` (a circle to `/circles/<id>`) with no wheel lookup; the page
  decides what the reader sees. An episode list opens its episode's room.
- `inquiry-weave resolve miadi-ceremony:<id>` prints the page on each front and
  the wheel's record URL; `--verify` reports whether the wheel holds the id. It
  prints URLs only, never the record.
- The ceremony door's `notes.md` writes its circle line as
  `<miadi-circle:<id>>` (`lib/chronicle-vessel.ts`).
- A click in a terminal (Terminator, tmux, an OSC 8 link) opens a ceremony or
  circle through the door above, from its scheme or from the bare wheel id an
  agent prints, `circle:1790787727155:2slscw` (`SPEC-TERMINAL.md` §3,
  `miadi-terminal` 0.1.4).

---

## 10. Foundations (v1.4)

> Status: **implemented** (2026-10-02) · jgwill/Miadi#713. Grounding:
> `foundations/resource-addressing-and-terminal-hypermedia/`, the packet this
> scheme first names.

A foundation packet is academic grounding: `foundations/<slug>/` in a repo,
distributed in `@miadi/foundations`. Two forms address one.

### 10.1 Two forms

```
miadi-foundation:<slug>                       a distributed packet
miadi-foundation:<slug>/<file>[#place]        one file in it, a place in that file
miadi-chronicle:<episode>/foundations         the packets an episode holds
miadi-chronicle:<episode>/foundations/<topic> a packet the episode wrote under foundations/<topic>/
```

- **Rootless.** `//` is accepted on input and dropped on output, for the reason
  §1 gives: an RFC 3986 parser reads what follows `//` as a host.
- **A name, never a location.** No front enters the address. `/foundations/<slug>`
  on the public front, the tailnet front or `127.0.0.1:3335`, and the file in an
  installed `@miadi/foundations`, are doors a resolver picks by audience
  (Kahn and Wilensky 1995; ARK's identity-inert host).
- **The slug is a directory name.** `[A-Za-z0-9][A-Za-z0-9._-]{0,127}`, case kept
  (`hAWK` is a packet), never `..`. A file segment may not start with `.`. A query
  or fragment with a control character is refused, as in §1.
- **An episode's own packet is an artifact of the episode**, not a second scheme:
  `foundations` second to last, followed by a topic, the way `diagrams/<name>`
  works in §7.2b. A topic that spells a reserved word (`550/foundations/plans`)
  still names a packet.

### 10.2 Directives and options

`{{ miadi-foundation:<slug> | show=card, label="…" }}` and the short form
`{{ foundation:<slug> }}` fold into `[label](miadi-foundation:<slug>?mc.…)`, the
single-channel fold-in of §3. `mc.show=card` draws a card with the packet's
fields and version; the default is a chip.

### 10.3 An episode holds a packet

The review seam's shape (jgwill/Miadi#630):

- `episode.yaml` gains `foundations:` entries: `slug`, `source` (`package` or
  `episode`), `version` (the `@miadi/foundations` version read, for `package`),
  `title`, `path` (always `foundations/<slug>` for `episode`, never taken from
  the file), `relation`, `added`. A `miadi-foundation:<slug>` in `references:` is
  read as a held packet too.
- The wheel holds one `knowledge` node per packet: `foundation:<slug>`, or
  `foundation:<episode folder>/<topic>` for an episode's own packet, with
  `metadata.kind: miadi_foundation`. The episode relates to it with one edge,
  `chronicle:<episode>` → node, whose relationship type completes
  "Episode <relation> Foundation" (default `grounded-by`). A hand-made edge keeps
  its relation. No ontology change was needed: `knowledge` already exists.
- Doors: `POST /api/chronicle/episodes/{ref}/foundations`, the MCP tool
  `chronicle_episode_foundation`, the room's Foundations card. Recording the
  version is the answer to content drift (Jones et al. 2016): packets get
  corrected, and the episode keeps what it stood on.

### 10.4 Resolution

- `GET /api/chronicle/resolve?uri=miadi-foundation:<slug>` answers
  `{ ok, uri, canonical, foundation: { slug, exists, title, version, fields, route } }`
  for any reader. A packet is public grounding.
- `<episode>/foundations/<topic>` answers the episode resolution plus
  `episodeFoundation: { slug, title, exists }`. A visitor resolves only public
  episodes, so a community episode's packet is not named to them.
- `GET /api/foundations` and `GET /api/foundations/{slug}` list and describe the
  packets this front serves.
- `inquiry-weave resolve miadi-foundation:…` and the MCP `chronicle_resolve`
  print the page on each front, then the file when `MIADI_FOUNDATIONS_ROOT` holds it.
  `miadi-chronicle` (the terminal browser) shows a `◇` chip and offers the doors.

### 10.5 Rendering in another host

`@miadi/reference-ui` draws every reference this spec defines, with no URL or
token inside. A host passes a resolver: `createRemoteResolver({ origin })` asks a
front's resolve door, `prepareReferenceViews(markdown, resolver, { linkBare })`
folds directives, links bare mentions when asked, and resolves each href once.
A front that cannot be asked renders an unresolved chip, never an error.

## 11. Prototypes (v1.5)

> Status: **implemented in `@miadi/inquiry-weave`** (2026-10-15): the CLI's
> `resolve` and the MCP `chronicle_resolve`. The app's resolve door does not
> answer it yet.

`chronicle_episode_prototype` records a prototype under `prototypes:` in
`episode.yaml` (`id`, `title`, `url`, `made_with`, `source`, `commit`, `issue`,
`relation`, `reads`, `added`) and puts a `prototype:<id>` node on the wheel,
with `metadata.kind: miadi_prototype`. Until v1.5 no reference could name what
it wrote. On 2026-10-15 Episode 120's two Author's Desk prototypes were found
only by reading the yaml by hand.

```
miadi-chronicle:<episode>/prototypes        the prototypes the episode holds
miadi-chronicle:<episode>/prototypes/<id>   one of them, by its id
```

- `prototypes` is a reserved artifact segment (§7.1). Second to last, followed
  by an id, it names one prototype, the way `foundations/<topic>` does (§10.1).
  An id is `[A-Za-z0-9][A-Za-z0-9._-]{0,127}`, never `..`. An entry written
  with `slug` instead of `id` is read the same way.
- The list answers the episode's doors with a `prototype·<id>` door per entry,
  after the room. The room leads, because it shows the episode that holds them.
- One prototype leads with its published address, which is also `shareable`.
- The editing address lives only in the wheel node's metadata, so no door
  carries it.
- A prototype asked for and not held answers `artifact: null` with modality
  `standalone`, the partial answer of §7.2.

## 12. Compaction checkpoints (v1.6)

> Status: **implemented in `@miadi/inquiry-weave`** (2026-10-15): the CLI's
> `resolve` and the MCP `chronicle_resolve`. The app's resolve door does not
> answer it yet.

The epistemological compaction cycle (miadisabelle/Etuaptmumk-RSM#272,
jgwill/mia-code `rispecs/miaco/epistemological-compaction/`) writes each checkpoint
as a folder under `compaction/` in the episode that holds it. Each folder holds
the three layers (`human-abstract.md`, `machine-handoff.yaml`,
`terminology-ledger.md`) and the checksum files. `@miadi/authors-desk` cites a
layer by its address, and until v1.6 that address resolved to nothing.

```
miadi-chronicle:<episode>/compaction                          the episode's checkpoints
miadi-chronicle:<episode>/compaction/<checkpoint>             one checkpoint folder
miadi-chronicle:<episode>/compaction/<checkpoint>/<layer>     one file in it
```

- `compaction` is a reserved artifact segment (§7.1). Second to last, it is
  followed by a checkpoint. Third to last, it is followed by a checkpoint and a
  layer. A name is `[A-Za-z0-9][A-Za-z0-9._-]{0,127}`, and never `..`.
- A layer opens in the room on its own file (`?file=compaction/<checkpoint>/<layer>`),
  the door §10.1 gives an episode's own packet. A folder answers its path.
- A checkpoint or layer that is asked for and not held answers `artifact: null`
  with modality `standalone`.

## 13. Capabilities (v1.7)

A capability is one thing a git repository provides to others: a package, a
CLI, a skill (Episode 568's Capability Registry, `miadi-chronicle://568`). Its
address was decided by William on 2026-11-01:

```
miadi-capability:<owner>/<repo>/<kind>/<name>
miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check
miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave
```

- `<owner>/<repo>` is the git repository that provides it, as GitHub or a
  host's bare repository spells it; compared case-folded.
- `<kind>` is a lowercase word. `package`, `cli` and `skill` are what
  `miadi-repomap scan` reads today; a kind added later parses before the
  registry holds any row of it.
- `<name>` is the capability's own name. A scoped package keeps its `@` and `/`.
- `//` is accepted and dropped from the canonical form; `mc.*` options and a
  fragment travel as in §1. A person cites it with the `//`, so a terminal links it.

### 13.1 Forms and doors

Every form of §2, §3 and the bare mention applies: `[the mw command](miadi-capability:jgwill/medicine-wheel/cli/mw)`,
`{{ miadi-capability:jgwill/medicine-wheel/cli/mw | show=card }}`,
`<miadi-capability:…>`. `findTextReferences` reports `kind: "capability"`.

- `GET /api/chronicle/resolve?uri=miadi-capability:…` answers
  `artefact: { kind: "capability", id: "<owner>/<repo>/<kind>/<name>", exists, title, route }`
  for any reader, and the statement and released version only for a reader the
  registry's read tier admits.
- `GET /api/chronicle/open?uri=miadi-capability:…` redirects to the page
  `/capabilities/<owner>/<repo>/<kind>/<name>`, or answers a readable 404 when
  the registry holds no such row.
- `GET /api/repositories/capability?address=…` (read tier) answers the row, its
  grounding (file and commit), its review state, and for a package what it
  consumes and what consumes it.
- `inquiry-weave resolve miadi-capability:…` prints the page on each front and
  the address to cite.

### 13.2 Where it opens

In episode text and articles (`app/chronicle/lib/references.tsx`), in a circle
turn and in a ceremony diary entry (`components/ceremony/turn-text.tsx`), and in
a terminal through the miadi-terminal handler. An episode holding a capability
cites it by this address (Episode 568's `EpisodeCapabilityHolding`):
`POST /api/chronicle/episodes/<ref>/capabilities {capability, relation, version, evidence[]}`
writes `capabilities:` in `episode.yaml`, one entry per capability and version,
with `relation` one of `uses`, `revises`, `brings-into-being`; puts the node
`capability:<kind>-<slug>` (the registry's id, `knowledge`, `metadata.kind:
"capability"`) and the episode→capability edge on the wheel; and lands. The
room shows it on the Capabilities card, and the capability's page lists the
episodes holding it. `PATCH …/capabilities {capability, version?, relation?, evidence?[], title?}`
corrects one holding and `DELETE …/capabilities {capability, version?}` stops
holding it (every version when none is given); both then make the wheel edge
agree with the manifest: removed once no holding of the capability remains,
the first holding's relation otherwise. The capability node stays.
`miadi-chronicle:<N>/capabilities` opens the room on that card. The door's GET
adds, for a reader the registry's read tier admits, the capabilities beside
each held one: what a package consumes, what consumes it, the commands it
ships, the package a command comes from, each with its address.

## 14. Tmux sessions (v1.8)

A tmux session has an address, in the form Guillaume cited in the message of
commit e7db5c7f (jgwill/Miadi#968):

```
miadi-tmux:<account>@<host>:<session>
miadi-tmux://mia@gaia:mino-t3-2611071211-fork1-t5-miadi-film-apt-2611071058
```

- `<account>` is the Unix account whose tmux server holds the session, compared
  exactly. tmux keeps one server per account on a host, so a session name means
  nothing without it.
- `<host>` is a short or a full name, lowercased. `gaia` and `gaia.example.net`
  are one host, compared by their first label.
- `<session>` is spelled the way tmux lets it be spelled: letters, digits, `_`,
  `+`, `~` and `-`, starting with a letter, a digit or `_`. tmux itself replaces
  `.` and `:` in a name. A first character of `-` or `=` is refused, because the
  name reaches tmux as a target.
- `//` is accepted and dropped from the canonical form; `mc.*` options and a
  fragment travel as in §1. A person cites it with the `//`, so a terminal links it.
- `miadi-tmux://<account>@<host>/<session>` is the same address. After `//` a URL
  parser (Qt, a browser, Python's `urlsplit`) reads `<host>:<session>` as a host
  and a port it refuses, and `<host>/<session>` as a host and a path. The
  canonical form keeps the `:`.

RFC 7595 §3 asks a scheme to say why existing schemes do not serve
(`foundations/resource-addressing-and-terminal-hypermedia/synthesis.md`):

- `ssh://` names a connection a client makes. Reading this address connects to
  nothing.
- `session:<uuid>` names an agent session, which can be resumed in another pane
  and outlives any one tmux session. This address names the place.

It is a location rather than a persistent identifier
(`persistent-identification-and-resolution.md`). A closed session's name can be
used again, and which agent session ran under a name, and when, is in the binding
line (`/src/_sessiondata/data/terminal_bindings.jsonl`). An address does not say
the session is alive.

### 14.1 Forms and doors

Every form of §2, §3 and the bare mention applies. `findTextReferences` reports
`kind: "tmux"`.

- `GET /api/chronicle/resolve?uri=miadi-tmux:…` answers
  `artefact: { kind: "tmux", id: "<account>@<host>:<session>", exists: true, title: "<session>" }`
  for any reader. `exists` means the address is well formed. The answer is the
  address read back, so a chip tells a reader nothing the text did not.
- `GET /api/chronicle/open?uri=miadi-tmux:…` sends a visitor to sign in, whatever
  the address names, so a guess learns nothing about the host. It sends a person
  who is signed in to `/tide?mux=tmux&session=<session>` when the address names the
  account this service runs as on this host, and the cockpit's own door decides who
  may enter. Any other address is a readable 404 naming the account and host it
  holds.
- `inquiry-weave resolve miadi-tmux:…` prints the open door on each front and the
  address to cite.

### 14.2 A click

`miadi-chronicle-open` (the `miadi-terminal` package, jgwill/miadi-orchestration-kit#139)
reads the same grammar.

- In tmux, when the address names this account, this host and a session on this
  server, the clicking client moves to it, the same move as `choose-session`.
- Everywhere else, and for an address with a query or a fragment, the browser opens
  the door, as for every other Miadi address.

A click starts no ssh and types into no pane. The name reaches tmux as one argument
in an exact-match target (`=<session>:`), so a name that prefixes another session
does not reach it.

---

## 15. A chapter of an episode (v1.9)

`miadi-chronicle://596/chapter-03` names chapter 3 of Episode 596. What a chapter
is, and when work is one, is in `../episode-addressing/episode-addressing.spec.md`.

### 15.1 Form

```text
miadi-chronicle:<episode-path>/<segment>[#<heading>]
segment = ("chapter" / "interlude" / "part") "-" 1*4DIGIT [ "-" words ]
        / 1*2DIGIT                       ; a chapter, by its number alone
```

- The segment is the last of two or more path segments. A lone `chapter-03` names
  no episode, so it is no chapter.
- `chapter-3` and `chapter-03` are one address. When two segments of an episode
  carry the number, the whole stem names one of them:
  `587/chapter-08-simple-take-iris`.
- `598/2` is `598/chapter-02`, and that is its canonical form. The number follows an
  episode's number or its folder name: `57/captures/2` stays a path. Three digits stay
  an episode, because published pages write `092/126` (§1).
- The fragment is a heading of the chapter: its words in lower case, joined by
  hyphens, as the page makes them (`598/chapter-02#what-each-reader-sees`). A heading
  of the narration or of the revision notes keeps that word first:
  `#narration-the-river`.
- A name with a dot is a file, as everywhere (§7): `596/chapter-03-asgo-script.md`
  opens that file.
- A name after `foundations/`, `prototypes/`, `compaction/` or `diagrams/` keeps
  the meaning those sections give it.

The parser answers `episodeSegment: "chapter-03"`, also for `596/3`, and
`episodeSegments` without it. It is not an artifact: `artifact` stays null, and no wheel node stands for it.

### 15.2 Where it opens

The route is the episode's room with `?segment=<segment>`, on every door: the
resolver, the open door, a chip, the terminal. The fragment follows it.

- The room opens its reading column on the segment and brings it into view. When
  the number names two, it opens the first and says which others there are. When it
  names none, the room opens and says so.
- `/chronicle/596/chapter-03` and `/chronicle/596/3` are the same address typed in a
  browser. Each is served by the room (`lib/chapter-address.mjs`). A number goes to
  the episode's folder, as `/chronicle/596` does, and keeps the chapter. The pages an
  episode has (`threads`, `threads/<code>`, `squares`, `companion`) follow its number
  the same way. Any other second name there is not a page.
- The browser's bar holds the address of the chapter being read. Choosing another one
  changes it, and a refresh stays on it. The control beside the chapter's name hands
  over its web address and its `miadi-chronicle://` one, both with the episode's number.
- A fragment opens the room on that heading. When the chapter has no such heading, it
  opens at its start and says so. The `#` beside a heading puts the passage's address
  in the bar and copies it.
- A path that names nothing in an episode opens nothing: the door says that the
  episode is here and what it does not hold.
- A resolver answers for the episode, and does not look inside its folder. An
  address whose chapter does not exist resolves, and the room says what is missing.
- `inquiry-weave resolve` gives the chapter's text as `path` when the folder holds
  it.
- A chip says the chapter beside the episode: `ep 596 · chapter 3`.
