# Hermes Navigator v1 — UI Surface RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Framework:** RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Companion:** Design agent UI questions answered as authoritative decisions
**Date:** 2026-04-29

---

## Core Creative Intent

Hermes Navigator enables William to **experience his multiverse as a coherent
living space** — where context is always legible, transitions between universes
feel spatial rather than cognitive, and the overlay is discreet enough to live
at the edge of perception until it is needed.

The UI exists to make the invisible environment visible, and to make the visible
environment actionable — without ever demanding attention before it is invited.

---

## Design Decisions (Authoritative)

These decisions answer the design agent's questions. They are binding for the
initial prototype. Variants may be explored within the budget noted.

This file is the R6a desktop interface spec. Telegram is R6b and is specified
separately in `09-telegram-bridge.spec.md`; it is not a substitute for the
desktop overlay.

---

### D1 — Primary Artifact: Discreet Desktop Overlay

**Decision:** The **discreet desktop overlay** (floating widget, always-on) is
the richest first artifact. All other surfaces (Telegram, expanded view,
docs microsite) are sketched as stubs in the same prototype.

**Rationale:** The overlay is what William interacts with 95 % of the time. If
the resting state is right, everything else follows. The expanded view and
Telegram are secondary surfaces that inherit the overlay's vocabulary.

---

### D2 — Discreet Resting State

**Decision:** A pill-shaped floating widget, ~220×36 px, lower-right corner.

```
┌──────────────────────────────────────────────┐
│ ◉ miadi  14 panes  ●  ○  ○                  │
└──────────────────────────────────────────────┘
```

Elements (left → right):

| Element | Meaning |
|---------|---------|
| `◉` | Colored universe dot (Medicine Wheel direction color) |
| `miadi` | Active universe name (clicking cycles through universes) |
| `14 panes` | Pane count in active universe |
| `●  ○  ○` | Three universe indicators (filled = active, hollow = background) |

**Variants to explore:**
1. Compact dot-only (`◉ miadi · 14`) — absolute minimum
2. Expanded row (`◉ miadi  14 ▮▯▯  [  focus  ]`) with a focus button always visible

**Behavior:** Clicking anywhere on the pill opens the expanded view. Hovering
shows a peek of the top 3 terminals in the active universe.

---

### D3 — Discreet → Full Transition

**Decision: Telescope** — from a single dot expanding to a 4-quadrant universe map.

The pill collapses to a dot on animation start, then expands outward (telescope
metaphor) to reveal a full-panel, Medicine Wheel-keyed universe map.

Animation: ~200ms ease-out, no bounce. Corner-anchored — the expanded view
opens from the same corner as the pill.

**Alternative stub:** Cmd-K palette mode — pill opens a centered command input
with universe selector. Implement as a secondary mode behind a keyboard shortcut.

---

### D4 — Universe Visualization (Expanded View)

**Decision: Medicine Wheel primary + card drill-down.**

```
         ╔══════════════════════════════════╗
         ║   N — Aureon                     ║
         ║   (Air / Intellect)  12 panes    ║
╔════════╬══════════════════════════════════╬════════╗
║ W      ║                                  ║ E      ║
║ MWheel ║          ◎ Hermes               ║ Miadi  ║
║ Earth  ║          Navigator              ║ Fire   ║
║ 8 panes║                                  ║ 14 panes║
╚════════╬══════════════════════════════════╬════════╝
         ║   S — (4th universe, unborn)     ║
         ║   "learning from the three"      ║
         ╚══════════════════════════════════╝
```

Clicking a quadrant drills into a card/list view for that universe's terminals.
The 4th quadrant is always present, shown as a placeholder with a `+ Begin`
prompt, representing the unborn universe that learns from the prior three.

**Direction ↔ Universe mapping (configurable in universes.yml):**

```yaml
universes:
  - name: miadi
    direction: east   # Fire / Relationship
  - name: aureon
    direction: north  # Air / Intellect
  - name: medicine-wheel
    direction: west   # Earth / Body
```

**Color palette (from Medicine Wheel DS):**

| Direction | Color token | Hex |
|-----------|-------------|-----|
| East      | `--mw-east` | `#E8A02D` (yellow-gold) |
| North     | `--mw-north` | `#FFFFFF` / `#B0C8E8` (white/air) |
| West      | `--mw-west` | `#2D5E3E` (dark green) |
| South     | `--mw-south` | `#C03020` (red) |
| Center    | `--mw-center` | `#6B4C9A` (purple) |

---

### D5 — 120 Terminals: Hierarchical Tree + Dense Grid Toggle

**Decision:** Default view is **hierarchical tree** (universe → session → window → pane),
with a toggle to switch to **dense grid** (heatmap-style rectangles).

**Hierarchical tree (default):**

```
▼ miadi   (14 panes)
  ▼ miadi-main  (tmux session)
    ▼ 0: editor   [claude-code running]  ●
    ▼ 1: tests    [pytest watching]      ○
    ...
  ▼ miadi-research  (tmux session)
    ...
```

Only show 5-10 panes by default; `+N more` expansion to reveal the long tail.

**Dense grid (toggle):**

Small 24×16 px rectangles, colored by universe/direction, brightness = activity
recency. Clicking a rectangle focuses that pane (in active-controller mode after
approval).

---

### D6 — Named Sessions: Sidebar (Chat-thread style)

**Decision:** Persistent left sidebar, visible in expanded view only.

```
┌─────────────────────────────────────────────────────────────┐
│ SESSIONS              [+ New]                               │
│ ──────────────────────────────                              │
│ ◉ runtime-boundary         miadi  3h ago                   │
│ ○ medicine-wheel-parity    mwheel 1d ago                    │
│ ○ aureon-api-review        aureon 2d ago                    │
└─────────────────────────────────────────────────────────────┘
```

Clicking a session loads its context (continuation_payload) and filters the
universe view to the session's associated terminals.

`/resume <name>` via Telegram produces the same result remotely.

---

### D7 — Approval Queue: Proposal Cards with Approve/Reject/Edit

**Decision:** Stack of natural-language proposal cards, appearing as a slide-in
panel from the right when there are pending items.

```
┌──────────────────────────────────────────────────────────┐
│ Proposed Action                               [1 of 3]   │
│ ────────────────────────────────────────────────────     │
│ Switch tmux to pane %14 in universe miadi                │
│ (currently: vim hermes_navigator/daemon.py)              │
│                                                          │
│ [✓ Approve]   [✗ Reject]   [✎ Edit]                      │
└──────────────────────────────────────────────────────────┘
```

Actions are numbered. Approving executes immediately (sends `tmux send-keys -l`
+ `C-m`). Rejecting dismisses. Editing opens an inline text field for the
command before approval.

---

### D8 — Telegram: Skip for v1 Prototype

**Decision:** Focus on the desktop surface. Telegram is Phase 3.

The prototype should include a **mockup placeholder** — a phone-bezel frame
showing a Telegram-style conversation with a `/resume` command and the agent's
reply — as a non-interactive reference for the session-continuity story.

---

### D9 — Documentation: Light Single-Scroll Explainer

**Decision:** A single-scroll explainer page with sections + embedded live UI
demos. Not a full docs microsite.

Sections:

1. **The problem** (120 terminals, 3 universes, context cost)
2. **How it works** (live embedded overlay demo)
3. **Universe detection** (code snippet: `hnavig detect --cwd ~/src/Miadi`)
4. **Focus & approve** (live approval queue demo)
5. **Walk away + resume** (static Telegram mockup)
6. **Install** (`pip install hermes-navigator[controller]`)

---

### D10 — Variation Budget

Spend design variation on these three dimensions:

1. **Discreet resting widget visual** (2 variants: pill vs. compact dot-row)
2. **Expanded universe view layout** (2 variants: Medicine Wheel wheel vs. card-grid)
3. **Approval queue interaction** (2 variants: slide-in panel vs. inline toast-expand)

---

### D11 — Tone: Both, Intentionally Tensioned

**Decision:** Lean technical in the CLI/code surfaces; lean ceremonial in the
UI overlay and session labels.

The Medicine Wheel directions are always present in color and quadrant layout,
but never forced as labels — they operate as spatial anchors, not branding.

Wilson-aligned language is reserved for the session names and continuation
prompts that the agent surfaces, not for button labels.

---

### D12 — CLI on Screen: Sparingly

**Decision:** Show the actual CLI in exactly two places:

1. **Universe detection** section: `hnavig detect --cwd ~/src/Miadi` with output
2. **Install** section: the pip command with optional extras

Everywhere else, the UI/UX is the primary communication channel.

---

## Architecture: Desktop Overlay Stack

```
┌──────────────────────────────────────────────────────────────┐
│ Floating Shell  (Electron / Tauri / plain HTML overlay)      │
│                                                              │
│  ┌────────────────────────┐   ┌──────────────────────────┐  │
│  │ Resting Pill           │   │ Expanded Panel           │  │
│  │ (always visible)       │   │ (on click/hotkey)        │  │
│  │ ◉ miadi  14 panes      │   │ Medicine Wheel + Sidebar │  │
│  └────────────────────────┘   │ + Approval Queue Panel   │  │
│                                └──────────────────────────┘  │
│                                                              │
│  IPC / Unix socket → hnavig daemon (Python, always-on)      │
│                    → context snapshots in ~/.hermes/         │
└──────────────────────────────────────────────────────────────┘
```

**Recommended shell:** Tauri (Rust + WebView) for minimal footprint. Fallback: a
tiny Electron app. The Python daemon is always separate — the shell only renders
and sends approval responses back via the Unix socket.

Focus activation v1 is tmux-first: the overlay calls the daemon, the daemon
activates tmux pane/session focus, and OS window-manager raising is best-effort.
Kubuntu `wmctrl`/`xdotool`, macOS AppleScript, and terminal-emulator native APIs
are future shell adapters and must be optional so tmux focus remains testable.

---

## Phase 1 UI Implementation Sequence

1. Static HTML/CSS prototype of resting pill (no data)
2. Connect pill to `hnavig daemon` JSON snapshot (live pane count)
3. Animate telescope expand to Medicine Wheel layout (static quadrants)
4. Wire up hierarchical tree from snapshot data
5. Implement approval card panel (wired to `hnavig propose` + `hnavig approve`)
6. Add session sidebar from `hnavig session list`
7. Polish: animations, Medicine Wheel colors, font treatment

---

## Related

| Document | Relationship |
|----------|-------------|
| `00-hermes-navigator-master.spec.md` | Master spec — requirements and phases |
| `04-skill-contract.spec.md` | Skill actions exposed to the UI |
| `06-daemon-lifecycle.spec.md` | Socket contract the UI calls |
| `07-mode-and-safety.spec.md` | Approval and mode-state behavior |
| `09-telegram-bridge.spec.md` | R6b walking interface |
| `10-universe-relational-graph.spec.md` | Fourth quadrant / learning relation model |
| `runtime/hermes-navigator/hermes_navigator/cli.py` | CLI the UI drives via daemon socket |
| `jgwill/Miadi#265` | Tracking issue |
