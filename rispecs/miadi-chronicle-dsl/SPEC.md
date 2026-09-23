# miadi-chronicle:// URI Scheme & Inline DSL — v1 Contract

> Status: **implemented v1** (2026-07-22) · Surface: `app/articles` → `app/chronicle`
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
- The `Location` is relative, so the browser stays on the front it came
  through: public, tailnet or loopback.
- Unparseable or missing `uri` → `400`; nothing resolved → `404`. Both are a
  short HTML page, because a browser is what reads them.

---

## 5. Module map

| concern | file |
| --- | --- |
| parser (pure, no deps) | `app/chronicle/lib/dsl.ts` |
| resolver (catalog match) | `app/chronicle/lib/resolveRef.ts` |
| HTTP resolution API | `app/api/chronicle/resolve/route.ts` |
| open door (redirect) | `app/api/chronicle/open/route.ts` over `app/chronicle/lib/openRef.ts` |
| chip/card renderer | `app/articles/components/ChronicleRef.tsx` |
| articles wiring | `app/articles/[slug]/page.tsx` |
| artifact-ref helpers (pure, no deps) | `app/chronicle/lib/inventoryRef.ts` |
| inventory loader (server-only IO) | `app/chronicle/lib/inventory.ts` |
| inventory renderer | `app/articles/components/ChronicleInventory.tsx` |
| unit tests | `tests/chronicle-dsl.test.mjs`, `tests/chronicle-open.test.mjs` (compile the pure lib files via `tsc`, no new deps) |
| demo / living doc | `app/articles/files/miadi-chronicle-dsl-the-chronicle-learns-an-address-202607220400.md` |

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
