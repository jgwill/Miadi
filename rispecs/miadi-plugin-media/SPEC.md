# The `miadi` Hermes plugin and musical film production — what it is, and what it would take

RISE specification. Audit performed 2026-07-27 against
`runtime/hermes-plugins/miadi/` — all 680 lines read end to end, byte-identical
to the deployed copy at `/usr/local/src/mightyeagle/runtime/hermes-plugins/miadi/`.

Occasion: `miadisabelle/chronicle-sessions#36` asks for a plugin edge
(`miadi_operator_field`) *without enlarging Hermes core*, and a 96.3s 720p30
Manim film with two original musical movements was produced on eury using
tooling this plugin has no vocabulary for.

---

## R — Reverse engineering: what the plugin actually is

**A synchronous JSON-text bridge.** Three things and nothing else: files under
`/src/_sessiondata`, HTTP on two localhost ports, and three `herdr` CLI
shellouts. Stdlib-only Python, no dependencies.

Eight tools, in two declared tiers:

| tier | tools |
|---|---|
| `miadi-readonly` | `miadi_board_status`, `miadi_events_tail`, `miadi_api_read` |
| `miadi` | `miadi_event_append`, `miadi_api`, `miadi_episode_register`, `miadi_ilex_task`, `miadi_herdr_route` |

`plugin.yaml` and the code agree on all eight. **The docs do not**: `README.md`
and the module docstring both describe the write tier as four tools, omitting
`miadi_ilex_task`, which is registered.

### The media vocabulary is not thin — it is empty

Grepped across all four files for `render|video|animation|ffmpeg|mp4|image|
audio|asset|artifact|job|poll|progress|upload|media|png|jpg|wav|frame|blender|
manim|remotion|canvas|thumbnail`.

**Zero hits.** Every return value is a JSON dict of scalars and strings — no
path, no handle, no bytes. `http_json` sets `Content-Type: application/json`
unconditionally and truncates responses to 2000 characters.

### Nothing can tell a caller a long job finished

No `async`, no threading, no polling, no callback, no subscription, no file
watcher. The longest-lived construct in the plugin is
`subprocess.run(..., timeout=300)`.

`miadi_herdr_route` is the sharpest case. It creates a herdr tab, launches
`claude` in a pane, and **returns `routed: true` in under a second — without
ever checking that the agent started.** `check=True` confirms only that herdr
accepted the keystrokes. If `claude` fails to launch, the receipt is identical.
Only `builder_started_task` is ever emitted for routed work; no completion event
exists.

This seat hit the *same* defect twice today in its own dispatcher — once
reading a start-response wrongly, once with a brief left sitting unsubmitted in
a composer while the agent showed idle. **A lane that looks alive and is not is
worse than one that failed**, because it invites a second lane over live work.

The correction is available and unused: herdr already offers
`wait output --match --timeout`, `wait agent-status --status idle|working|
blocked|done`, `agent wait`, and `pane read`. The plugin's own README documents
"verify submission by reading the pane" — **as prose advice to a human, not as
code.**

### Two findings that are not about media

1. **The tier boundary is advisory.** The plugin enforces nothing; it passes a
   toolset string and no `check_fn`, though the runtime accepts one. Enforcement
   lives in external hermes config — and upstream, a plugin toolset absent from
   `known_plugin_toolsets` **defaults to enabled on every platform, including
   webhook**. On this host `known_plugin_toolsets` does not exist in
   `config.yaml` at all. The write tier — which shells out and launches agents —
   would be webhook-reachable wherever this plugin is deployed into that
   configuration. It is latent here only because `~/.hermes/plugins/` does not
   exist on gaia.
2. **The read allowlist is prefix-matched without normalization.** A path like
   `/api/health/../../admin` satisfies `startswith` before being sent.

### What is already available and unreachable

The installed hermes runtime bundles `plugins/image_gen/*` and
`plugins/video_gen/{fal,xai}` — text-to-video and image-to-video through a queue
API. **The house already has media generation.** It is simply not reachable from
the miadi plugin, and not vendored in this repo. Note also that
`runtime/hermes-agent/` here is an **uninitialized, empty submodule**, and the
installed runtime (v0.17.0) does not match the pin (v0.18.2).

---

## I — Intent

**Let the plugin carry film work without becoming a film tool.**

`#36` states the constraint correctly: a plugin edge, without enlarging Hermes
core. The plugin should not learn to render. It should learn to **commission,
track, and hand back** work that produces artifacts — because that is the one
vocabulary it lacks, and every media capability the house needs already exists
somewhere else.

---

## S — Specifications

### S1 · The missing layer, named precisely

Three concepts, not a media library:

1. **A job** — something submitted that outlives the call. `{job_id, kind,
   status, submitted_at}` where status ∈ `queued | running | done | failed`.
2. **An artifact** — a produced thing with a path, a MIME type and a size, that
   a return value can *name*. Today no return value can express "here is a file."
3. **A completion signal** — how a caller learns. Polling a job id is enough;
   the absence of any mechanism is the defect, not the choice of mechanism.

With those three, the film pipeline becomes expressible without the plugin
knowing what a frame is.

### S2 · Recommended additions, in dependency order

| # | tool | tier | why it is first |
|---|---|---|---|
| 1 | `miadi_job_status(job_id)` | readonly | Nothing else is safe to add until completion is observable. Add the reader before any producer. |
| 2 | `miadi_artifact_list(session_id \| episode)` | readonly | Lets a caller *find* what was produced. Read-only, no new authority. |
| 3 | `miadi_render_submit(kind, spec, episode)` | `miadi` | Returns a `job_id` immediately. Delegates to whatever renders — hermes `video_gen`, a Manim runner, a herdr lane. The plugin never renders. |
| 4 | `miadi_operator_field()` | readonly | The `#36` ask: joined tmux + herdr inventory, process cost, episode/session/branch identity. **Observer-only** — and see S3. |

**Fix before adding**, because each makes a new tool trustworthy:

- **`miadi_herdr_route` must verify.** Call `herdr wait agent-status --status
  working` after `pane run`, and return `routed: false` with the pane id when it
  does not reach it. Emit a completion event, not only `builder_started_task`.
  Use herdr's native `tab create --cwd --env` rather than synthesizing a
  `cd … && VAR=… claude` shell line.
- **Make the tier real.** Pass a `check_fn` at registration so the plugin refuses
  the write tier on unauthenticated channels itself, rather than trusting a
  config key that is currently absent. A capability boundary that exists only in
  a file this repo does not ship is not a boundary.
- **Normalize before allowlisting.** `os.path.normpath` before `startswith`.
- **Correct the docs.** `README.md` and the module docstring omit
  `miadi_ilex_task`; `rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md`
  is five arguments stale on `miadi_herdr_route`.

### S3 · What the operator field must not become

`#36` asks for observer-only with a human-gated retirement proposal. Hold that.
The same read-only surface is specified from the other side by `jgwill/Miadi#470`
and its five children — `#472` being a read-only herdr adapter — and by
`miadisabelle/mightyeagle#2`. These are **adjacent efforts on different machines
with different clocks**, not duplicates. Cross-reference so neither re-derives
the other's findings; do not block a dated delivery on a shared implementation.

Carry forward from the same audit: **every herdr route on the portal is
currently dead** (`spawn herdr ENOENT`, because `herdr` is not on the server's
`PATH`). Fix with `TIDE_HERDR_BIN` and **never** by broadening `PATH` — that
arms the ungated spawn route in `jgwill/Miadi#564`, closed by PR #565 and not
yet merged.

And from `miadisabelle/Etuaptmumk-RSM#251`, Waldo et al. (1994): three pieces
are missing from any remote-invocation story, not two — caller, transport, **and
a per-method contract expressing partial failure**. A render job is exactly the
case that contract exists for.

### S4 · What this plugin should never do

Render. Transcode. Hold bytes. Reimplement `video_gen`. The house already
generates media; the gap is that nothing can *commission* it, *watch* it, or
*hand back* what it made. Adding a media library here would grow Hermes core in
the shape `#36` explicitly asked to avoid.

---

## E — Exportation

**The transferable finding is not about media at all.** A tool that reports
success without observing the thing it claims succeeded is the defect this
audit, this seat's own dispatcher, and `miadi_herdr_route` all share. The
correction is the same in each: *check the state, do not trust the acceptance.*

Ordered, so each step makes the next safe:

1. Gate `POST /api/agent/execute` — PR #565. Everything below assumes it landed.
2. Make `miadi_herdr_route` verify, and emit completion.
3. Add `miadi_job_status` and `miadi_artifact_list` — the readers, before any producer.
4. Add `miadi_render_submit`, delegating to hermes `video_gen` / a Manim runner.
5. Add `miadi_operator_field`, observer-only, cross-referenced to `#470` and `mightyeagle#2`.

Held as `chart_1785178283091` (the film whose narrative carries its own music)
and `chart_1785178304228` (the means in hand, not merely packaged).
