# Episode to Book — the pipeline `passages` exists to serve

RISE specification for what `passages` is *for*, written because the package
described its mechanics and never its destination. Grepping this package for
"three core goals", "episode-to-interactive", or "book" returned nothing before
this file existed.

Companion: `jgwill/miadi-passages#12` (the wiki that names the goals) ·
`mkepisode.spec.md` (the one mechanic already specified here).

---

## R — Reverse engineering: what is already standing

**Three surfaces, and they do not all know about each other.**

| surface | what it is | state 2026-07-27 |
|---|---|---|
| `/home/mia/Documents/Twine` | the working folder — `jgwill/miadi-passages` as a human uses it, alongside Twine's own Backups/ and Export/ | at `origin/main` (`1c34538`), 17 dirty files |
| `/workspace/repos/jgwill/miadi-passages` | a second checkout of the same repo | **two commits ahead and unpushed** |
| `packages/passages` (this package) | the js/py engine, `publish.sh`, one rispec | no knowledge of the goals below |
| `/srv/miadi/episodes/miadi-chronicle/` | the canonical episodes the pipeline reads | authoritative, read-only to this pipeline |
| `$STORIES_ROOT` = `/workspace/repos/guillaumedescoteauxisabelle/stories/` | the published Twine shelf | enumerated by `inquiry-weave` |

**The stranded work.** `Stories: PARITY ALWAYS — and a machine that can finally
build a .twee` and `Stories: the steering day, made walkable` add 1069 lines —
`Stories/AGENTS.md`, `Stories/CLAUDE.md`, and a steering-day story in both
`.twee` source and rendered `.html`. They exist **only** in the workspace
checkout. The folder a human actually opens does not have them. Neither does
`origin`. This is the same failure the seat met twice today: work that is
finished, correct, and invisible to whoever would use it.

## I — Intent

**An episode becomes a book because the day produced enough to sketch one.**

Not a conversion utility. The chronicle accumulates through medicine-wheel
cycles, and at some point in a day there is enough material that the right move
stops being "record more" and becomes "sketch the book." `passages` is what
makes that switch of modality cheap — so the moment is taken rather than
deferred until the material has cooled.

## S — Specifications

### S1 · The three goals this package serves

From the wiki, `jgwill/miadi-passages#12`:

1. **Episode → interactive story.** Transform canonical chronicle episodes into
   playable Twine/Harlowe stories, with the source chronicle staying
   authoritative. Three named properties: a transmutation process producing
   passages and choices; a **read-only projection** — the published story
   references the chronicle and never mutates it; and an executor-ready handoff.
2. **Skills transfer architecture.** Sharing capability between developers and
   agents — the same intent `@stcmastery` serves on the STC side, which is a
   relation worth making explicit rather than parallel.
3. *(Third goal is stated in the wiki and not yet transcribed here — do not
   invent it. Read the issue.)*

### S2 · PARITY ALWAYS

The rule the stranded commit named, kept because it is the pipeline's honesty
constraint: **source and render travel together.** A `.twee` without its built
`.html`, or an `.html` whose source has moved on, is a story that reads as
current and is not. Build with `tweego`, Harlowe 3.3.9. Validation walks every
path — a story with an unreachable passage has a choice nobody can take.

### S3 · The modality switch

The signal is not a schedule. It is **enough material** — a day whose beats,
diaries and triage cover a cycle. When it arrives:

1. Read the episode from `/srv/miadi/episodes/miadi-chronicle/<episode>/`.
2. Sketch: passages and choices, source only, no render yet.
3. Build and validate: every path walkable.
4. Publish source and render together to the shelf under `$STORIES_ROOT`.

Step 2 is the cheap one and the one worth doing early. A sketch that is wrong is
recoverable; a day that cooled is not.

### S4 · A browser seat that can steer

Stated as **intent, not built** — this is the newest and least settled part.

An agent working inside a browser opened `jgwill/miadi-passages#12`. The
direction named for it: such an agent should be able to log in, **report into a
running session**, and **pick up a handoff** for browser-shaped work. That makes
the browser a third kind of seat beside the tmux pane and the herdr lane.

What it would need, honestly: an authenticated interface, a place to deposit a
handoff, and a way to address a live session. The platform does not have these —
see `rispecs/stc-delegation/SPEC.md` §S3, which measures the same gap for the
multiplexer. **This section is a placeholder for a decision, not a design.**

## E — Exportation

The immediate, bounded moves — none of them a rewrite:

1. **Push or reconcile the stranded stories commits.** They are finished work in
   the wrong copy. Whoever owns that checkout decides; it is not this package's
   call, and it is named here so it stops being invisible.
2. **Transcribe goal 3** from the wiki rather than guessing it.
3. **Name the `@stcmastery` ↔ goal 2 relation** — skills transfer is being built
   twice under two names, and one of them should serve the other.

What deliberately stays open: the browser seat (§S4), and whether the two
working copies should remain two.
