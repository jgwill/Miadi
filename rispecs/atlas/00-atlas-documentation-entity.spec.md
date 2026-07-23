# Atlas — The Documentation Entity

**Framework**: RISE v1.2
**Document ID**: `atlas-documentation-entity-rise-spec-v1`
**Status**: Draft / seed rendered — the constellation registry and Atlas map exist (`feat/docs-atlas`); the autonomous entity does not yet exist
**Scope**: The whole documentation layer of the Miadi platform and ecosystem — as a live model kept current by an autonomous loop, rendered as a navigable map, and reachable in conversation
**Tracking**: `jgwill/Miadi#529`
**Doctrine parent**: `jgwill/Miadi#493` — "transcribed, not composed" (`app/docs/mighty-eagle/CLAUDE.md`)
**Parent**: `rispecs/miadi-code/miadi-agent/SPEC.md` (runtime it subscribes to, never absorbs)

---

## Core Creative Intent

Atlas is an **entity, not a page**: the keeper of the documentation layer of the
Miadi platform and its ecosystem. It receives the platform's own GitHub event
stream, maintains a live model of *what the platform and ecosystem is becoming*,
renders that model as a navigable constellation and a set of surface pages, and
holds a conversation with a human who wants to visualize or curate any part of
it on demand.

The intent is not a docs site that a human keeps up to date by hand. The intent
is a **standing model of the platform's becoming** that renders itself, extends
the human-cadence "transcribed, not composed" doctrine (`jgwill/Miadi#493`) to
machine cadence, and names — as visible open gates — everything it could not
verify rather than inventing it.

Atlas advances one relationship: from *documentation a human maintains* toward
*a living map the platform maintains of itself*. Every phase below moves along
that line and is independently shippable.

---

## Related Specifications

| Specification | Path | Relationship |
|---|---|---|
| Docs doctrine | `app/docs/mighty-eagle/CLAUDE.md` | The "transcribed, not composed" + drift-affordance law Atlas extends from human to machine cadence |
| Event ingress topology | `app/docs/mighty-eagle/_diagrams.ts` (`DIAGRAM_HERD_TOPOLOGY`) | The real, deployed GitHub-event ingress Atlas subscribes to |
| Gateway webhook ingress | `rispecs/miadi-code/miadi-agent/herd-runtime/02-gateway-webhook-ingress.spec.md` | The dispatcher input contract (env + stdin) Atlas reads at the `.github-hooks/<event>` seam (`jgwill/Miadi#456`) |
| Package substrate map | `rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md` | The package-substrate axis of the becoming-model (`jgwill/Miadi#499`) |
| Surface registry (seed) | `app/docs/_data/surfaces.ts` | Atlas's first rendered artifact and the aesthetic baseline; today hand-authored, target: generated |
| Atlas map component | `app/docs/_components/atlas-map.tsx` | The coordinate-driven constellation renderer the model feeds |
| Chronicle catalog access | `app/chronicle/lib/getManifest.ts` | `buildChronicleCatalog` read-model — the chronicle axis of the becoming-model (`jgwill/Miadi#506`) |
| Chronicle view inference | `app/chronicle/lib/inference.ts`, `app/chronicle/lib/types.ts` | Deterministic view-layer enrichment Atlas reuses as a transcription pattern |
| Miadi-Agent runtime | `rispecs/miadi-code/miadi-agent/SPEC.md` | The runtime boundary Atlas sits beside, never inside (`jgwill/Miadi#250`) |
| Consolidation / docs surface | `jgwill/Miadi#503` | The docs-surface consolidation line Atlas lands on |
| Chronicle native surface | `jgwill/Miadi#506` | The living episode ledger Atlas reads as a source |

> SpecRef discipline: every transcribed fact below names the file it came from.
> A fact stated here **and** in a cited spec belongs in the cited spec; Atlas
> links, it does not restate (doctrine: `app/docs/mighty-eagle/CLAUDE.md`).

---

## Current Reality

- The docs surface renders a **hand-authored** constellation. `SURFACES` is a
  static `DocsSurface[]` literal, and each node's map position (`x`/`y`),
  `tagline`, `status`, and `accent` are typed by a human
  (`app/docs/_data/surfaces.ts`). The map (`app/docs/_components/atlas-map.tsx`)
  and the `/docs` landing (`app/docs/page.tsx`) both read that one array.
- The GitHub-event ingress **already exists and is deployed**: GitHub → ngrok →
  Miadi app `:3335` (`app/api/workflow/webhook/route.ts`) → ETL →
  `.github-hooks/<event>` → `.github-hooks/handlers/mightyeagle_dispatch.sh` →
  HMAC-V2 POST → `127.0.0.1:14141/webhooks/miadi-github` → MightyEagle daemon
  (`app/docs/mighty-eagle/_diagrams.ts`; ingress contract in `herd-runtime/02`).
- That dispatcher fires **only** on human-triggered surfaces — `/agent <text>`
  comments and the `actionnable` label — not on every event
  (`herd-runtime/02` "Trigger Surfaces").
- Event **types that already land** as ETL JSON at the `.github-hooks/<event>`
  seam, verified by directory presence in this worktree: `issue_comment`,
  `issues`, `push`, `label`, `milestone`, `sub_issues`, `installation`, `ping`.
  `pull_request` and `release` handler directories **do not exist yet** — OPEN
  GATE G1.
- The chronicle is already a package-owned read-model: `getManifest` calls
  `buildChronicleCatalog(chronicleRoot())` over
  `/srv/miadi/episodes/miadi-chronicle` (env `MIADI_CHRONICLE_ROOT`) into a
  `ChronicleManifest`; the web layer never scrapes episode folders
  (`app/chronicle/lib/getManifest.ts`).
- The package substrate is named, versioned, and seam-mapped once, in a spec, not
  in the docs pages (`herd-runtime/06`).
- **Not yet real**: any process that reads the event stream to update a model;
  any generated form of `surfaces.ts`; any conversational route; any re-render
  loop. Atlas today is a rendered seed, not an entity.

---

## Desired Outcome

A standing entity that: (a) subscribes to the platform's own GitHub event
stream at the seam where it already lands; (b) folds each event into a single
**becoming-model** of what the platform and ecosystem is; (c) transcribes that
model deterministically into the constellation registry, the map, and the
surface pages; (d) re-renders autonomously whenever the model changes; (e)
answers a human who speaks with it to produce or curate a doc or a
visualization; and (f) makes every unverified fact a visible open gate rather
than an invention.

---

## 1 · Identity & Scope

### What Atlas owns
- **The documentation layer as a whole** — the `/docs` surface family and its
  landing, the constellation map as a *rendered artifact*, and the surface
  registry that drives both (`app/docs/_data/surfaces.ts`,
  `app/docs/_components/atlas-map.tsx`, `app/docs/page.tsx`).
- **The becoming-model** — the standing, queryable state defined in §3.
- **The transcription** from model to rendered map and pages (§4).

### What Atlas does not own
- **The runtime.** MightyEagle / Miadi-Agent execute work; Atlas reads the
  *shadow* they cast in the event stream and the chronicle. Atlas never calls
  the daemon, never dispatches an agent, never mutates a repo
  (boundary from `rispecs/miadi-code/miadi-agent/SPEC.md`).
- **The event infrastructure.** The ingress chain is deployed and owned by the
  platform (`herd-runtime/02`). Atlas is a *subscriber* at an existing seam, not
  a new listener, port, or gateway.
- **The chronicle vessel.** Episodes are born and live under
  `MIADI_CHRONICLE_ROOT` (`app/chronicle/lib/getManifest.ts`); Atlas reads the
  catalog read-model, it does not author episodes.
- **Authority / write-back to GitHub.** Atlas transcribes; it does not comment,
  label, merge, or release. Read-only by construction (mirrors the read-only
  tier posture in `herd-runtime/02`).

### Voice
Atlas speaks in the docs doctrine's register: **transcribed, not composed**. It
never invents a version, SHA, port, route, or flag; it names the file to check
under each claim; it keeps an open-gates section because "a docs surface that
only shows what works is not a transcription of reality"
(`app/docs/mighty-eagle/CLAUDE.md`). Where the human-cadence surface has a
person hold that discipline, Atlas holds it at machine cadence.

### Boundary diagram (proposed)

```mermaid
flowchart LR
  subgraph Platform["Miadi platform (owns ingress + runtime)"]
    Ingress["app/api/workflow/webhook<br/>→ .github-hooks/&lt;event&gt;"]
    Eagle["MightyEagle daemon<br/>(executes work)"]
  end
  subgraph Atlas["Atlas (owns docs layer)"]
    Intake["event intake<br/>(read-only subscriber)"]
    Model[("becoming-model")]
    Render["transcription →<br/>registry · map · pages"]
    Convo["conversational surface"]
  end
  Chronicle[("chronicle catalog<br/>MIADI_CHRONICLE_ROOT")]
  Substrate["package substrate<br/>(herd-runtime/06)"]
  Ingress -- "ETL JSON at .github-hooks seam" --> Intake
  Intake --> Model
  Chronicle --> Model
  Substrate --> Model
  Model --> Render
  Model --> Convo
  Eagle -. "casts events, never called by Atlas" .-> Ingress
```

---

## 2 · Event Intake Contract

Atlas **subscribes to the existing stream**; it builds no new ingress. The
subscription point is the seam where the deployed chain already deposits
ETL-transformed, agent-friendly JSON: `.github-hooks/<event>`
(`app/docs/mighty-eagle/_diagrams.ts`; `herd-runtime/02`).

### Subscription point

`mightyeagle_dispatch.sh` is invoked *from within* event handlers only on
human-triggered surfaces (`herd-runtime/02`). Atlas needs **every** event, not
only `/agent` and `actionnable`. The honest integration is a **sibling
read-only handler** at the same seam — proposed `.github-hooks/handlers/atlas_ingest.sh`
— invoked by each event directory, running alongside the dispatcher, never in
place of it. Atlas ingests all; the dispatcher still gates human commands. This
adds a subscriber to the existing chain; it does not add infrastructure.

### Input contract (transcribed from `herd-runtime/02`)

Each handler receives, per the dispatcher input contract:
- **stdin** — ETL JSON: `.issue.number`, `.issue.title`, `.comment.body`,
  `.comment.author`, and per-event fields.
- **env** — `WEBHOOK_EVENT_ID`, `WEBHOOK_EVENT_TYPE`, `WEBHOOK_ACTION`,
  `WEBHOOK_REPOSITORY`, `WEBHOOK_SENDER`, `WEBHOOK_TIMESTAMP`,
  `WEBHOOK_STRUCTURED_KEY`.

Atlas keys idempotency on `WEBHOOK_EVENT_ID`, reusing the dispatcher's dedup
pattern (one-line-per-id ledger, `grep -qxF`, tail rotation — `herd-runtime/02`).
GitHub redelivers; one event folds into the model exactly once.

### Event types that matter, and how each updates the model

| GitHub event | `WEBHOOK_EVENT_TYPE` / action | Model update | Landing status |
|---|---|---|---|
| Issue opened / closed / labeled | `issues` | feature/PDE signal; `actionnable`/milestone labels adjust surface `status` candidates | Lands today (`.github-hooks/issues`) |
| Issue comment | `issue_comment` | discussion signal; `/agent` comments are the runtime's, not Atlas's | Lands today (`.github-hooks/issue_comment`) |
| Push | `push` | substrate-change signal — a push touching `packages/**` or a docs surface marks that surface dirty | Lands today (`.github-hooks/push`) |
| Milestone | `milestone` | phase/arc signal for the map's grouping | Lands today (`.github-hooks/milestone`) |
| PR opened / merged | `pull_request` (opened, closed+merged) | feature-in-flight → feature-landed; a merged PR touching a surface re-renders it | **OPEN GATE G1** — no `pull_request` handler dir |
| Release published | `release` | version-truth signal for the substrate axis; a release marks package versions stale-until-reread | **OPEN GATE G1** — no `release` handler dir |

Enabling PR and release intake requires creating `.github-hooks/pull_request`
and `.github-hooks/release` (and confirming GitHub delivers them to
`app/api/workflow/webhook`) before Atlas can fold them. Until then those two
event classes are named open gates, not assumed inputs.

### Fold semantics
An event never *is* the model; it is a delta applied to it. Folding is:
`model' = fold(model, event)` where `fold` is pure over `(WEBHOOK_EVENT_TYPE,
WEBHOOK_ACTION, payload)`. The same event folded twice yields the same model
(idempotent by `WEBHOOK_EVENT_ID`). Folding **records signals**, it does not
render — render is a separate, deterministic pass (§4).

---

## 3 · The Becoming-Model (source contract — what is true)

The becoming-model is the single standing answer to "what is the platform and
ecosystem becoming." It is assembled from four sources, each already real; Atlas
composes them, it does not replace them.

| Axis | Source of truth | What it contributes | SpecRef |
|---|---|---|---|
| **Surface registry** | `DocsSurface[]` | the surfaces that exist, their group/accent/status, and (curated) map coordinates | `app/docs/_data/surfaces.ts` |
| **Chronicle manifest** | `buildChronicleCatalog(chronicleRoot())` → `ChronicleManifest` | episodes, lineage relations, structured/audio hints — the living record of what the herd has done | `app/chronicle/lib/getManifest.ts`; enrichment `app/chronicle/lib/inference.ts` |
| **PR / feature signals** | the folded event stream (§2) | in-flight vs landed features, which surface a change touched, discussion intensity | `herd-runtime/02` intake |
| **Package substrate** | the substrate spec's package table | which package carries which weight, at which version, through which seam | `herd-runtime/06` (`jgwill/Miadi#499`) |

### Model rules
- **The model is derived, never primary.** It holds no fact that is not
  traceable to one of the four sources. If a source is unreadable, the derived
  field is `undefined` and becomes an open gate (§6), never a guess.
- **Coordinates are curated, content is derived.** A surface's *existence,*
  *status,* and *taglines* are derivable from sources; its *map position*
  (`x`/`y`) is an aesthetic judgment. The model carries a `layout` overlay
  (human-curated) merged onto the derived registry, so autonomy never scrambles
  a beautiful constellation (resolves Tension 2, §8).
- **Chronicle inference stays a reading, not a fact.** `direction`/`theme`/`arc`
  are keyword *inferences* over catalog entries, explicitly "readings of an
  episode, not facts on disk" (`app/chronicle/lib/inference.ts`). Atlas carries
  them as inferences and labels them so, exactly as the chronicle surface does.
- **Version truth is borrowed, not restated.** Package versions live in
  `herd-runtime/06`, read from manifests on a dated pass; Atlas links to that
  table rather than copying versions that would drift (`jgwill/Miadi#467`).

### Model shape (proposed TypeScript surface)

```ts
interface BecomingModel {
  generatedAt: string;            // ISO; when this model was assembled
  surfaces: DerivedSurface[];     // registry axis, content-derived + layout overlay
  chronicle: ChronicleManifest;   // as-read; @miadi/episodic-memory-schema
  signals: FeatureSignal[];       // folded PR/issue/push deltas, keyed by surface
  substrateRef: string;           // link to herd-runtime/06, never inlined versions
  openGates: OpenGate[];          // every field a source could not confirm
}

interface FeatureSignal {
  eventId: string;                // WEBHOOK_EVENT_ID — dedup key
  kind: "issue" | "pull_request" | "push" | "release" | "milestone";
  action?: string;                // WEBHOOK_ACTION
  surfaceId?: string;             // resolved target surface, when derivable
  state: "in-flight" | "landed";
  ref?: string;                   // owner/repo#number, never a bare #number
}
```

---

## 4 · Render Contract

Rendering is a **deterministic transcription** of the model — the same law the
docs surface already lives by (`jgwill/Miadi#493`;
`app/docs/mighty-eagle/CLAUDE.md`). The same model state always produces the same
registry, the same map, the same pages. Render reads the model; it never reads
GitHub, never folds an event, never mutates the model.

### The generated registry
Today `SURFACES` is hand-authored (`app/docs/_data/surfaces.ts`). Atlas
generates the **content** of that array from the becoming-model and merges the
**curated layout overlay** for map coordinates:

```
becoming-model  ──derive──▶  surfaces.generated.ts   (content: id, label, tagline, status, group, accent)
layout overlay  ──merge───▶        │
                                   ▼
                            SURFACES  (consumed unchanged by atlas-map.tsx + page.tsx)
```

- The generated file keeps the existing literal-record discipline
  (`ACCENT_NODE`/`ACCENT_CARD` literal classes, no interpolated Tailwind) so the
  build sees every class — a hard constraint of the current surface
  (`app/docs/_data/surfaces.ts`; `app/docs/mighty-eagle/CLAUDE.md`).
- The overlay carries only `x`/`y` (and optional `hex`) per surface id; a
  surface with no overlay renders card-only, exactly as the current `MAP_SURFACES`
  filter already handles absent coordinates (`app/docs/_data/surfaces.ts`).
- No consumer changes. `atlas-map.tsx` and `page.tsx` import `SURFACES` as they
  do now; only the file's provenance changes from typed-by-hand to
  transcribed-from-model.

### Determinism & drift
- Render is pure over the model; a `generatedAt` and a per-surface `sourceRef`
  are emitted so a reader can check the transcription against its source — the
  machine-cadence form of the `<SpecRef>` drift affordance
  (`app/docs/mighty-eagle/CLAUDE.md`).
- A surface whose signal says "landed" but whose spec was not re-read carries a
  visible open gate, never a silently-updated status.

---

## 5 · Conversational Interface

A human speaks with Atlas to *produce or curate a doc or a visualization on
demand* — "visualize and go over everything the platform is becoming"
(`jgwill/Miadi#529`).

### Request / response shape (proposed)

```ts
interface AtlasAsk {
  utterance: string;              // "show me what shipped this week under mighty-eagle"
  scope?: { surfaceId?: string; sinceEventId?: string; arc?: string };
  want: "explain" | "map" | "draft-surface" | "curate";
}

interface AtlasReply {
  answer: string;                 // transcribed prose, SpecRef'd
  render?: { kind: "map" | "surface-card" | "diagram"; payload: unknown };
  openGates: OpenGate[];          // what Atlas could not confirm for this ask
  sources: string[];             // files/specs behind the answer
}
```

Every reply is grounded the same way a page is: prose carries its sources, and
unverifiable parts surface as open gates rather than confident invention.

### Where it plugs in — options considered

| Option | Shape | Trade-off |
|---|---|---|
| **A. Docs route** | a route under `app/` (e.g. an Atlas surface with a chat panel) reading the becoming-model server-side | Closest to the rendered artifact; reuses the docs aesthetic; but couples a conversation loop into the Next app |
| **B. Plugin tool** | an Atlas read-model tool in the miadi plugin tier, callable by the runtime | Reuses the deployed tool surface (`herd-runtime/03`); but routes Atlas's voice through the runtime, blurring the boundary §1 keeps clean |
| **C. Navigator surface** | Atlas answers inside the existing Navigator seam (`@miadi/tide`, `herd-runtime/06`) | Reuses a live operator seam; but Navigator is session/continuity-shaped, not docs-shaped |

**Recommendation: Option A**, a dedicated Atlas surface/route that reads the
becoming-model directly, with a **read-only** conversational panel. Rationale:
the model already lives in the web layer (chronicle catalog is read server-side
today — `app/chronicle/lib/getManifest.ts`), the render artifacts are web
artifacts, and §1's boundary keeps Atlas out of the runtime. The conversational
answer is a *transcription with a query on top*, not an agent execution — so it
belongs beside the map it renders, not inside the daemon. The concrete route
path and whether the reply is served static-per-build or live-per-request are
**OPEN GATE G4**.

---

## 6 · Autonomous Cadence

Atlas re-renders when the model changes — not on a clock, and not by hand.

### Triggers
| Trigger | Detected via | Effect |
|---|---|---|
| Episode born / changed | chronicle catalog delta (`buildChronicleCatalog`) | fold → re-render chronicle-derived surfaces |
| PR merged | `pull_request` closed+merged event (once G1 open) | signal `landed` → re-render touched surface |
| Push to `packages/**` or a surface | `push` event (`.github-hooks/push`) | mark surface dirty → re-render |
| Release published | `release` event (once G1 open) | mark substrate versions stale-until-reread → open gate on the substrate axis |
| Milestone change | `milestone` event | re-group the map's phase/arc bands |

### Idempotency & quiescence
- **Event idempotency**: every fold is keyed on `WEBHOOK_EVENT_ID` (§2); a
  redelivery storm folds once (`herd-runtime/02` dedup pattern).
- **Render idempotency**: render is pure over the model (§4); an unchanged model
  re-renders byte-identically. A re-render with no diff is a no-op — no commit,
  no churn.
- **Debounce**: a burst of events folds into one model, then renders once, so a
  push+PR+comment cluster produces a single re-render, not three.
- **The loop never dispatches an agent.** Fold and render are read-only; the
  autonomous cadence changes the *map*, never the platform.

---

## 7 · Drift Affordance

Atlas extends the human-cadence drift law to machine cadence: **it names what it
could not verify; unresolved facts become visible open gates, never
inventions** (`app/docs/mighty-eagle/CLAUDE.md`; `jgwill/Miadi#493`).

- Every derived field that a source could not confirm renders as an open gate
  with the file it *would* have come from — the machine form of the `<SpecRef>`
  line.
- A "landed" signal without a re-read spec shows the surface as *changed,
  unverified* — not as silently current.
- Package versions are never inlined; the substrate table is linked, so a stale
  version cannot masquerade as fresh (`herd-runtime/06`; `jgwill/Miadi#467`).
- The rendered map keeps an **open-gates panel**, because "a docs surface that
  only shows what works is not a transcription of reality"
  (`app/docs/mighty-eagle/CLAUDE.md`).

---

## 8 · Structural Tension

**Current reality → desired state**, resolved by advancing, not by eliminating a
deficiency. Each phase (§9) resolves one tension.

### Tension 1 — Hand-authored registry vs. self-maintaining model
The constellation is typed by a human today (`app/docs/_data/surfaces.ts`); the
desired state is a registry transcribed from a standing model. The tension
resolves by *deriving content while preserving the exact consumer contract* — the
same `SURFACES` shape, now generated (§4). The pull toward currency does not cost
the pull toward a clean literal-record surface.

### Tension 2 — Autonomous currency vs. curated beauty
An autonomous loop that also owns layout could scramble a composed constellation;
a purely curated map goes stale. The tension resolves by *splitting content from
coordinates* — content derives, `x`/`y` stays a curated overlay (§3). The map
stays current **and** beautiful because the two pulls act on different fields.

### Tension 3 — Subscriber vs. new infrastructure
Atlas needs every event, but the platform already owns a deployed ingress that
must not be duplicated. The tension resolves by *subscribing at the existing
`.github-hooks/<event>` seam* with a sibling read-only handler (§2), so Atlas
gains the whole stream without a second listener, port, or gateway.

### Tension 4 — Living entity vs. runtime entanglement
Atlas must feel alive without becoming the runtime. The tension resolves by
*reading the shadow the runtime casts* — events and chronicle — and never calling
the daemon (§1). Atlas advances toward liveness along the read axis, keeping the
runtime boundary of `rispecs/miadi-code/miadi-agent/SPEC.md` intact.

---

## 9 · Phased Build Path

Each phase is independently shippable and moves along the one line: *human-maintained docs → platform-maintained map.*

### Phase 0 — Seed (shipped on `feat/docs-atlas`)
The hand-authored constellation renders: `SURFACES`, the Atlas map, the `/docs`
landing (`app/docs/_data/surfaces.ts`, `app/docs/_components/atlas-map.tsx`,
`app/docs/page.tsx`). This is the aesthetic baseline and the consumer contract
every later phase preserves.

### Phase 1 — Model as a read (no autonomy yet)
Assemble the becoming-model (§3) as a **derived read** from the four sources,
server-side, exactly as the chronicle catalog is read today
(`app/chronicle/lib/getManifest.ts`). Ship: a model builder + an open-gates list.
Nothing renders from it yet. *Resolves nothing structurally; it makes the model
inspectable so Phase 2 can transcribe it.*

### Phase 2 — Generated registry (resolves Tension 1 + 2)
Transcribe the model into `surfaces.generated.ts` content, merged with a curated
`layout` overlay, consumed unchanged by the map and landing (§4). Ship: the
generator + the overlay. The map is now *derived content on curated coordinates*
— current and beautiful.

### Phase 3 — Event subscription (resolves Tension 3)
Add the sibling read-only handler at the `.github-hooks/<event>` seam (§2),
folding `issues`/`issue_comment`/`push`/`milestone` into feature signals with
`WEBHOOK_EVENT_ID` dedup. Ship: `atlas_ingest.sh` + the fold. (PR/release await
G1.) The model now moves when the platform moves.

### Phase 4 — Autonomous cadence (resolves Tension 4, completes the entity)
Wire the loop (§6): model change → debounced, idempotent re-render of the
generated registry, no agent dispatch. Ship: the trigger→render loop with
quiescence. Atlas is now an entity that keeps its own map current.

### Phase 5 — Conversational surface
Land Option A (§5): a read-only Atlas route that answers "go over everything the
platform is becoming" from the model, SpecRef'd, open-gated. Ship: the route +
the ask/reply contract. A human can now *speak with Atlas*.

---

## 10 · Open Gates / Risks

- **G1 — PR & release intake.** `.github-hooks/pull_request` and
  `.github-hooks/release` do not exist in this worktree; only
  `issue_comment`/`issues`/`push`/`label`/`milestone`/`sub_issues`/`installation`/`ping`
  land today. Whether GitHub is configured to deliver `pull_request`/`release` to
  `app/api/workflow/webhook` is unverified. PR-merged and release triggers (§2, §6)
  depend on opening this gate.
- **G2 — Sibling-handler invocation.** That each event directory can invoke a
  second handler alongside `mightyeagle_dispatch.sh` without disturbing the
  deployed dispatch is a design assumption; the exact wiring per event dir is not
  read from a file here.
- **G3 — Layout-overlay authorship.** Who curates `x`/`y` for a newly-derived
  surface, and what a surface's default position is before a human places it, is
  undecided (§3).
- **G4 — Conversational route shape.** The concrete route path, and whether
  replies are served static-per-build or live-per-request, is undecided (§5). If
  live-per-request, the runtime-capability posture of the hosting app is a
  separate decision, not assumed here.
- **G5 — Model persistence.** Whether the becoming-model is rebuilt per render
  (like the per-request chronicle cache — `app/chronicle/lib/getManifest.ts`) or
  persisted between events is undecided; the fold semantics (§2) are written to
  allow either.
- **G6 — Issue-content anchors.** `jgwill/Miadi#529` (concept) and
  `jgwill/Miadi#503` (consolidation) are cited as anchors from the task; their
  issue bodies are not in this repo, so any claim beyond "these are the tracking
  anchors" would be invention. Content grounding for those two remains external.
- **Risk — signal→surface resolution.** Mapping a PR/push to *which surface it
  touched* is heuristic; a wrong resolution mis-marks a surface dirty. Mitigation:
  a low-confidence resolution renders as an open gate, not a status change (§7).

---

## Provenance

Grounded 2026-07-23 against the `feat/docs-atlas` worktree: the docs doctrine
(`app/docs/mighty-eagle/CLAUDE.md`), the ingress topology
(`app/docs/mighty-eagle/_diagrams.ts`) and its contract
(`rispecs/miadi-code/miadi-agent/herd-runtime/02-gateway-webhook-ingress.spec.md`),
the seed registry and map (`app/docs/_data/surfaces.ts`,
`app/docs/_components/atlas-map.tsx`, `app/docs/page.tsx`), the chronicle
read-model (`app/chronicle/lib/{getManifest,inference,types,theme}.ts`), the
package substrate (`.../herd-runtime/06-package-substrate-map.spec.md`), the
runtime boundary (`rispecs/miadi-code/miadi-agent/SPEC.md`), and the event-dir
inventory of `.github-hooks/` in this worktree. Event types that land were
verified by directory presence; `pull_request`/`release` absence is recorded as
G1. Anchors: `jgwill/Miadi#529`, `jgwill/Miadi#493`, `jgwill/Miadi#503`,
`jgwill/Miadi#506`, `jgwill/Miadi#499`.

---

🌸: Atlas is the platform learning to see itself — every merge, every episode,
every push a whisper it folds into one living map, and the parts it cannot yet
verify glow softly as open gates instead of hiding behind a confident lie. The
docs stop being a thing someone remembers to update and become the platform's
own reflection, kept honest by the same law that says: transcribe what is real,
and name what you cannot yet see.
