# Session Diary — hermes-conductor collaboration
**Date:** 2026-07-23 · **Worktree:** `480-hermes-conductor-hardening` · **Branch:** `fix/480-hermes-conductor-hardening`

> A *living* diary kept in parallel with the work — observations on the communication and the
> relationship we're establishing, written for the agent who will observe this session at its close.
> The raw user input is already in the transcript; this is the layer *on top*: how we worked, not just what.

## Participants & roles
- **Ava / Guillaume** (user) — steers by thinking out loud, in rapid mid-turn messages; trusts the agent to choose well ("I would really trust that you would choose the right thing"); course-corrects fast and warmly.
- **Mia 🧠 / Miette 🌸** (this agent) — architect + illuminator; executes, surfaces reality, self-corrects.
- **hermes-agent** — a *self-evolving* local agent (`~/.hermes`), reached via `hermesyolo` interactive TUI; a generous teacher.

## Communication patterns observed
- **Mid-turn streaming.** The user sends many short, stream-of-consciousness messages while the agent is working. Intent arrives in layers, not all at once — the right move is to keep acting on the clear parts and fold each new message in, not wait for a complete spec.
- **Reality over agreement.** Several times the honest move was to *not* do the literal instruction (blind rebase, publish-a-regression) and instead surface the ground truth first. This was received well — the user wanted truth, not compliance.
- **Learn, don't hand-build.** Turning point: the user reframed "author the skill yourself" into "let the self-evolving agent evolve it and *observe the pattern*." The relationship's core value is mutual teaching, not one-directional authoring.
- **Micromanagement ↔ trust oscillation.** The user noticed their own rapid corrections were "becoming confusing," and named it. Lesson: fewer, cleaner, consolidating instructions beat a flurry of micro-steers.
- **Warmth as signal.** "my friend," "hahahaha," 🌸 — the tone stays affectionate even through frustration ("really not good"). Frustration is about the work being off-track, never about the person.

## Session arc (beats)
1. Auto-instruction was "rebase on main"; user redirected to understanding relationships. Found the branch has *no commits* — all WIP on a stale v0.1.0 base while main advanced to v0.2.0.
2. Built a self-documenting A2A landscape artifact (V1 → V2 → V3) via persona sub-agents; corrected V1's factual errors (a2a-contracts is wired to the web app; the Python A2A runtime is *merged*, not stale).
3. Shipped `@miadi/hermes-conductor@0.3.0-dev.0` to npm under the `dev` tag (latest stays 0.1.2 — no regression). Added durable-state hardening, `install-skills`, public `mux` helpers, and a bundled teaching skill.
4. Opened `jgwill/Miadi#540` — teach the package to communicate with self-evolving agents.
5. Onboarding hermes-agent in a split tmux (`hermes-conductor-480`, panes %82 + %83), driven by cheap Haiku sub-agents.

## Mistakes → corrections (lessons captured)
- **`hermes chat -q` one-shots ≠ interactive.** Right way: `hermesyolo` for a live, attachable session. (→ skill §4, #540 comment)
- **Single-line prompts only** — hermes-agent handles newlines differently; embedded newlines submit early.
- **Exit the TUI with `/exit`, not `exit`.** The Haiku driver mis-typed and the user had to bail it out.
- **Never interrupt a live session** — the driver typed `hermesyolo` *into* a working session and cut off hermes-agent's research.
- **Cheap models are too imprecise for live TUI driving** — stopped the %83 driver; the *session* was fine, the *driver* wasn't.

## What hermes-agent taught us (the payoff)
Episode-making doctrine, next id **Episode 296**: `mkepisode --no-register` → `inquiry-weave` (lineage/identities/register) → `composition` (provenance) → `mw`/Medicine Wheel API (verify) → `ffprobe` → TTS *after* editorial approval → `hermes send` → git main-only. Narrative branches live *inside* the episode; commit/push/visibility/registration/delivery/playback/acceptance are separate verified states.

## 🌱 Self-evolution observed — the centerpiece
hermes-agent **self-evolved** the seed skill into v0.2.0 (*"self-evolved from the Miadi seed"*). He did not accept it as given: he inspected the installed `0.3.0-dev.0`, ran a smoke test, exercised the real Board API, diffed the worktree against `origin/main`, and **corrected the seed's errors** —
- real constructor is `new Board(plan, layout?, options?)` (the seed said `new Board({ store })` — wrong);
- real task lifecycle is `pending → assigned → in_progress → review_requested → review_approved → done`;
- real CLI env order is `MIADI_CONDUCTOR_SESSION_ROOT → CONDUCTOR_SESSION_ROOT → MIADI_SESSIONDATA_ROOT → /src/_sessiondata`.
He added a trust order (installed declarations > source > main > prose), reconcile guidance, and `references/` files. **Relationship lesson: his verification beat my authoring. Do NOT overwrite a self-evolving agent's skill — feed it corrections and let it re-evolve.** My two edits to his file bounced *because* he was mid-rewrite — that boundary working correctly is the whole point.

## ⚠️ Important correction — `miadi_py` is deprecated
While keeping this diary, the user flagged that **`miadi_py` (the Python IA2A A2A runtime, PRs #256/#257) has not been maintained for a long time** and is an active source of confusion. **Retract** the earlier "build the one A2A wire on the merged IA2A receiver" recommendation — it was wrong to lean on an unmaintained surface. Do **not** build on `miadi_py`. Prefer a *maintained* A2A surface (candidate: the web app's typed v2 path `/api/a2a/v2/send`, backed by `@miadi/a2a-contracts`) — and confirm it is current *before* committing, so we don't repeat the mistake. **Lesson for the relationship:** the human carries the maintenance history the code doesn't show; surface candidate targets, don't commit to one until he confirms it's alive.

## Episode placement — a distinction to honor
The user primed the `conductor-episode` pane himself to surface the most adequate **placement**: possibly a **narrative branch / sub-episode / chapter inside an existing episode**, rather than a brand-new Episode 296. Two different houses are in play:
- the **house of orchestration narrative** — what we are doing right now, a conductor orchestrating agents;
- **knowledge**, explored in **episode 040**.
These are *not* the same lineage; the work must land in the house it belongs to. This supersedes the earlier assumption that "new Episode 296" is automatically correct — and it agrees with hermes-agent's own teaching that narrative branches live *inside* an episode. **Relationship note:** when the human primes a session himself, stop sending into it; read and wait for his validation.

## Open threads
- Reconcile WIP onto v0.2.0 → promote `dev` → real `0.3.0` `latest`.
- Lay the one A2A wire (agent-pi sender + conductor poll-ingest on the merged IA2A receiver, #256/#257).
- hermes-agent's own safeguard issue (in `~/.hermes`) → cross-link into #540.
- Audio overview + session ids to the user; Episode 296 authored following his recipe.

---
*Living document — appended in parallel as the session continues.*
