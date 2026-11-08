# Tide Studio — Presence-First Redesign ("The Shore") RISE Spec
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#250 -->

**Version:** 0.1
**Status:** Draft — direction chosen, keystone implemented
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Runtime boundary:** [jgwill/Miadi#250](https://github.com/jgwill/Miadi/issues/250)
**Framework:** RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Companion mockup:** [`14-presence-first-studio-mockup.html`](./14-presence-first-studio-mockup.html)
**Date:** 2026-07-21
**Branch:** `ironsilk`

Supersedes the tmux-geometry framing of `05-ui-surface.spec.md` for the
terminal Studio surface; extends the herdr-as-second-multiplexer addendum in
`STATUS.md` (2026-07-18) with a client-side substrate and a UI organizing model.

---

## Core Creative Intent

Tide Studio experiences the workspace as a **herd of agents**, not a grid of
panes. It surfaces *who is working, who is blocked, and who finished while the
human was away* — **presence over geometry**. The terminal becomes the room
where one human tends many agents, and the room stays quiet until an agent
actually needs a hand.

---

## Desired State

1. The Textual TUI (`tide studio`, `runtime/tide-runtime/tide_runtime/tui/app.py`)
   is organized around **detected agents and their lifecycle status**, grouped
   by herdr **workspace → tab → pane**, urgency-sorted so the states that claim
   the human (`blocked`, then `done`) rest at the top.
2. A **shared Python herdr client** (`tide_runtime/herdr.py`) is the substrate —
   the Python sibling of `packages/tide/src/herdr.ts`, so the terminal Studio,
   the daemon, and any future PresenceEngine speak herdr through one module.
3. The Studio subscribes to herdr **events**: starting a task in a pane arms a
   watcher on that pane's `agent_status`; a transition surfaces the agent and
   ticks the tally — a single notification on the transition, never on steady
   state.
4. A provider-neutral **`MuxBackend` seam** keeps both multiplexers behind one
   interface: **herdr is the default** (rich — `agent_status` + event
   subscription); tmux remains a **fallback**, not a hard removal. Presence
   features simply do not light up on tmux, which is itself the honest signal.

### The attention model ("The Shore")

Two channels that never fight: **hue = where** (medicine-wheel domain), **glyph
= who-state** (status). The glyph set is a tide-phase progression:

| Status | Glyph | Treatment | Sort weight |
| --- | --- | --- | --- |
| `blocked` | `◆` | domain hue, full bright, **pulse** | 0 (top) |
| `done` (unlooked-at) | `●` | domain hue, filled/inverse — an **unread badge**, still | 1 |
| `working` | `◓` | mid saturation, calm turn | 2 |
| `idle` | `◦` | dim | 3 |
| `unknown` | `∅` | greyed | 4 |

- **Hero verb `g` — go to whoever needs me.** Jumps to the highest-urgency
  claiming agent (blocked first, then done-unlooked); repeat for the next; empty
  queue reads `all clear ∿`.
- **Looking is acknowledgement.** Entering a `done` agent flips it to `idle` and
  decrements the tally — making "finished-but-unlooked-at" a self-clearing state,
  not a static label.
- Motion is rationed to live states only (blocked pulses, working turns); `done`
  is loud but still.

---

## Steering Layer (Slice A, second half)

The observer rail answers *who claims the human*; the steering layer answers
*and now the human answers back*. Landing on an agent swaps the Studio center
from the file preview to a **Focus Pane** — one agent shown in full: header
(who + effective state + domain hue), its newest-first event trail, its live
read-only pane tail, and a steer row (`⏎` approve · `e` edit · `x` reject ·
`s` send… · `⌫` dismiss).

- **Parallel herdr surface — the covenant stays untouched.** The write side is a
  new, additive `tide_runtime/herdr.py` pair (`send_line` type-then-Enter,
  `read_pane` recent tail) targeting the live 0.7.0 `agent`/`pane` verbs. It does
  **not** reuse or edit the tmux `OperatorSendPlan` / `terminal_send.py` /
  `terminal_inventory.py` surfaces, so the byte-identical Python↔JS covenant
  fixtures are never touched. `send_line` never creates or closes a pane — the
  lifecycle verbs stay out of reach.
- **Observer gate is disabled-with-truth.** Steering is controller-only,
  mirroring `FilePreviewPanel`'s read-only truth: in observer mode the steer
  verbs speak the elevation line (`tide mode controller`, human-only) and send
  nothing. The gate is enforced twice — the widget short-circuits itself, and
  the app re-checks (`controller AND herdr_available`) before any call reaches
  herdr. A queued **ApprovalQueue-for-herdr** path (proposal → human release →
  send, the tmux-substrate executor's twin for herdr) is the deferred
  **Level-B/C** direction; it is not built here, and no auto-elevation ever
  happens.
- **Dismiss vs. acknowledge — two honest local memories.** *Acknowledge* is the
  looked-at-`done` self-clear (a finished pane the human saw drops to `idle`).
  *Dismiss* is its blocked-side twin: a rail-local acknowledgement of a `blocked`
  **claim** without answering it — the glyph stays `◆` (the pane is honestly
  still blocked), but the claim leaves the tally + claim queue until a fresh
  blocked transition re-arms it. Dismiss is never steering, so it is allowed in
  either mode.
- **`pane_id` is the key now; label re-resolution is deferred.** Every steering
  and tail call addresses the pane by `pane_id`. Re-resolving a durable `label`
  to its current pane before each action (surviving pane churn) is the same
  **Level-B** work named in the `tide ⇄ herdr mapping` table; the send seam is
  built to accept it without a shape change.

Honest failure surfacing is load-bearing: a failed `Enter` reports
`submitted=False` with the truth that the literal text was typed but left
unsubmitted — never a silent half-send — and a stale herd surfaces its error in
a toast, never silence.

---

## Current Reality (honest)

- The TUI today is **tmux-geometry-shaped** — a `FileExplorer` spine plus a
  `WorkspacePanel` of tmux-era session/scene tables. It has no awareness that
  agents are running.
- The herdr client was **TypeScript-only**. The Python side now has
  `tide_runtime/herdr.py` — a **read-only observer slice** (parse `agent list`,
  degrade gracefully when herdr is absent, presence-first urgency ordering),
  built test-first (`tests/test_herdr.py`); the full suite is **221 tests green**.
- The live host runs **herdr 0.7.0**, which exposes the `agent list` / `agent
  wait` verbs but **not** the 0.7.4 `api snapshot` one-call method — the client
  targets the 0.7.0 seam; `done` surfaces via poll+diff of `agent list` because
  the agent-addressed `wait` does not emit it.
- Pane/workspace **lifecycle mutation is gated**: `@miadi/tide` holds
  `lifecycle_authorized: false` (`packages/tide/src/herdr.ts`) pending the
  closure-receipts / G0→G4 safety ladder. The Studio **observes + steers +
  approves; it does not spawn or close** agents yet.
- **Covenant constraint:** any change to inventory/steer output is a paired
  Python↔JS edit — the two sides are asserted against byte-identical fixtures
  (`tests/test_tide_covenant_fixtures.py` ↔ `packages/tide/test/fixtures/*`).

---

## Structural Tension → Path (the Staircase)

The tension between the tmux-geometry present and the presence-first desired
state resolves as a staircase — each level is the first slice of the next, and
all share the one keystone (`tide_runtime/herdr.py`):

| Level | Resolves toward | Status |
| --- | --- | --- |
| **A — Observer Presence Rail** | add the rail, read-only, forge the shared Python herdr client | **keystone implemented** (data layer, 221 green) |
| **B — Project Lifecycle Studio** | create → activate → run → snapshot; project ⇄ herdr workspace | next |
| **C — Presence Cockpit** | one PresenceEngine in the daemon; multi-domain / episode lanes; fan out to terminal + web | the aim |

Across all three: the **"Shore" skin** (this spec) and the **package floor** —
`@miadi/tide 0.3.0` consumer alignment (root `workspace:*` declarations; the
`packages/miadi/js` aggregator pin lifted from `^0.2.1` to `^0.3.0`).

### tide ⇄ herdr mapping

| tide concept | herdr concept | binding |
| --- | --- | --- |
| project (`.miadi/tide.yaml`) | workspace | bound by durable label |
| scene / profile | tab | working arrangement |
| session | pane | addressed by durable label, re-resolved every action |

---

## Multiplexer Parity Decision (open for confirmation)

**Decision (recommended, pending William's confirmation):** keep the
`MuxBackend` seam (already present in `@miadi/hermes-conductor` as `TmuxBackend`
+ `HerdrBackend`), make **herdr the Studio default**, and let **tmux remain a
legacy fallback** rather than removing it. Rationale: herdr is the only
substrate that knows about agents and pushes events; tmux's capability matrix is
deliberately weaker (`agentStatus: false`, `eventSubscription: false`). A hard
tmux removal is available as an alternative if the herd-only direction is
confirmed.

---

## Export / Proof

- Keystone: `runtime/tide-runtime/tide_runtime/herdr.py` +
  `runtime/tide-runtime/tests/test_herdr.py` (test-first; suite 221 green).
- Package floor: root `package.json` `@miadi/tide`/`@miadi/tide-contract`
  `workspace:*`; `packages/miadi/js` `@miadi/tide ^0.3.0`.
- Design mockup: [`14-presence-first-studio-mockup.html`](./14-presence-first-studio-mockup.html)
  (viewable; the terminal window commits to its own dark world, the page chrome
  is theme-aware).
- Acceptance for any tide-runtime change on this line: `tide doctor
  --release-target <v> --strict` green + `pytest runtime/tide-runtime/tests/`
  green + paired covenant fixtures.
