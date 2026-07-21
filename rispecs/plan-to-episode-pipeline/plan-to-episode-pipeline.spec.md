# Plan-to-Episode Pipeline

What this enables: any agent's **plan-presentation event** becomes a listenable **miadi-chronicle episode** — observed through Miette's (Mietta's) eyes, registered with adequate relationships to the repos it touches, and delivered as MP3 to a podcast / Telegram channel so ceremony participants can hear the plan as a story.

> RISE specification. Codebase-agnostic blueprint. Provenance: miadi-chronicle episode 075 (`/srv/miadi/episodes/miadi-chronicle/2026-06-21-episode-075-claude-plans-dothome-concepts`), hub issue jgwill/Miadi#445.
> Companion spec: `episode-registration.spec.md` (how a new episode is registered / an existing one entered).

## Desired Outcome Definition

Miadi observes a plan-presentation event the moment it happens, weaves Mia's structured reading and Miette's narrative echo over the plan, and carries that perspective all the way to a published episode — without a human stitching the stages by hand. The creator knows the outcome is reached when an agent triggers ExitPlanMode and, with no further manual authoring, a new episode appears in the miadi-chronicle format and a listenable MP3 lands in the ceremony's channel.

## Current Reality

- The prototype `miette_claude_plan_perspective_claude.sh` (jgwill/src — `/a/src/miette/claude-plan-insights/`) interprets a plan file and produces Mia's summary + Miette's perspective, creating a trace with observation containers.
- That trace exists, but **no miadi-chronicle episode is formed from it** — the story stops at the trace.
- Episodes are authored by hand under `/srv/miadi/episodes/...` and pushed to the gaia `voice-episodes.git` remote.
- miadi-passages (Twinery → HTML) is new; the wiring that would publish a produced episode is not yet held in Miadi.

## Structural Tension

- **Current reality**: a plan-presentation event produces a trace that goes no further.
- **Desired outcome**: the same event advances, on its own, into a published, listenable episode.
- **Natural progression**: each stage below hands its artifact to the next, so the perspective moves from event → episode → sound as a single advancing motion rather than a set of disconnected manual steps.

## Pipeline Stages

### Stage 1 — Plan-Presentation Event (Origin)
- **Behavior:** An agent triggers ExitPlanMode. The event is interpreted and traced at `/a/src/miette/claude-plan-insights/`. The interpretation generalizes beyond Claude to all agents that present plans.
- **Provenance:** jgwill/src#190 (the script), jgwill/src#477 (migration: hooks → Miadi-18 event-driven pipeline), jgwill/src#289, jgwill/src#217.
- **Artifact produced:** a plan file + a trace with observation containers.

### Stage 2 — Miette's Perspective
- **Behavior:** Over the plan, produce Mia's structured summary (`🧠 Mia:`) and Miette's narrative echo (`🌸 Miette:`) — the why, the journey, the feeling — and a structural-tension chart (desired outcome / current reality / action steps drawn from the plan's phases).
- **Provenance:** jgwill/Miadi#102 ("Claude's Miette Transforming plan", ← jgwill/src#190).
- **Artifact produced:** `miette_perspective.md` alongside the plan (as in episode 075's observed session).

### Stage 3 — Productization into `@miadi/`
- **Behavior:** The prototype becomes a general-purpose package in the `@miadi/` namespace so any agent's plan is observed through Miette's eyes through one platform surface rather than a standalone bash script.
- **Provenance:** jgwill/Miadi#354 (migrate claude_hooks plan-insight), jgwill/Miadi#390 (Plan-Insight runtime hardening), jgwill/Miadi#392 (@miadi/hooks-core), jgwill/Miadi#406 (capture Miette 🌸 output), jgwill/Miadi#439 (@miadi/ncp-story-studio).

### Stage 4 — Episode Formation
- **Behavior:** The perspective is woven into the miadi-chronicle episode format under `/srv/miadi/episodes/...`. The episode is registered with related paths + related issues. See `episode-registration.spec.md`.
- **Artifact produced:** a canonical episode folder (`AGENTS.md`, `CLAUDE.md`, `PATHS.md`, `source-ledger.md`, audio parts) committed to the gaia remote.

### Stage 5 — Publication
- **Behavior:** Twinery transforms the episode into HTML (jgwill/miadi-passages#3); an MP3 is delivered to a Telegram / podcast channel so participants listen to the plan as an episode.
- **Provenance:** jgwill/miadi-passages#3 (Twine promotion pipeline). The wiring from Miadi into miadi-passages + MP3 delivery is the part not yet held in Miadi.

## Episode 099 Review-Loop Upgrade

Episode 099 extends this pipeline with a return lane. The plan does not end when audio exists; it ends when Jerry's reply can return to the source plan session as a typed revision or approval event.

See `../episode-099-review-loop/README.md` and implementation issue jgwill/Miadi#456.

The upgrade adds:

- `miadi.plan.audio_review.requested`
- `miadi.plan.revision.requested`
- `miadi.plan.approved`
- `miadi.plan.execution.authorized`

The binding rule is that `miadi.plan.approved` never authorizes execution. Execution requires the later, explicit `miadi.plan.execution.authorized` event.

## Creative Advancement Scenario: Plan becomes an episode

**User Intent**: Hear an agent's freshly-presented plan as a miadi-chronicle episode.
**Current Reality**: An agent presents a plan; a trace is created and stops there.
**Natural Progression Steps**:
  1. ExitPlanMode fires; the event is interpreted and traced (Stage 1).
  2. Mia + Miette weave their perspective over the plan (Stage 2), through the `@miadi/` package (Stage 3).
  3. Miadi registers a new episode folder and records its relationships (Stage 4, `episode-registration.spec.md`).
  4. Twinery + MP3 delivery carry the episode to the ceremony's channel (Stage 5).
**Achieved Outcome**: Participants listen to the plan as an episode of the podcast.
**Supporting Features**: event interpreter (src), `@miadi/` perspective package, episode registrar (Miadi), Twinery publisher (miadi-passages).

## Cross-Repo Relationships

See `episode-registration.spec.md` → "Cross-repo relationship declaration" and hub issue jgwill/Miadi#445 for the full map (jgwill/src, jgwill/Miadi, miadisabelle/home, jgwill/miadi-passages, jgwill/medicine-wheel, miadisabelle/Etuaptmumk-RSM).

## Black-Box Test

Another LLM can implement this pipeline from this spec + `episode-registration.spec.md` alone: it knows what each stage consumes and produces, which repo owns it, and how the artifacts advance from event to published sound.
