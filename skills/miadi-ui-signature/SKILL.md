---
name: miadi-ui-signature
description: >
  Load BEFORE writing or changing any interface in the Miadi ecosystem: a page, a card, a
  button, a row, a pill, a menu, a component under app/ or components/, an artifact page, a
  cockpit or mission-control surface. Carries Miadi's visual signature (ground, gold, the
  wheel's direction colours, type, the lucide icon vocabulary, the state glyph set, the seat
  row, the unfold, the confirm), the measures every change meets, and the UI gate that runs
  by itself when a session that changed the UI tries to stop. Triggers on "UI", "interface",
  "button", "design", "icon", "make it look", "page", "card", "component", ".tsx", "cockpit",
  "mission control", "artifact page", "it looks cheap".
---

# The Miadi UI signature, and the gate that holds it

## Why this exists

Guillaume, 2026-11-03, after `/missions` shipped an "open in tide" text button: *"make your user
interface with icons rather than this cheap text button, this is really lacking creative
agency"*, and then: *"there's a signature, there's a quality, there's a style, there's a sets of
glyph and images and design that we want to enforce ... it really doesn't need me to give you a
negative feedback to self-correct."* He wants to be out of that loop. So the signature is
written here, read before the work, and checked after it without him: the UI gate (below)
runs from the repository's Stop hook.

## The loop

1. **Before**: read this file. Find the reference build closest to what you make and copy its
   shape (`components/tide/open-in-tide.tsx` for a row with actions, the cockpit inspector
   bar for a bar, `app/chronicle/components/Card.tsx` for a card).
2. **During**: every action is an icon. Every state is a glyph. Every consequential act
   unfolds its plan before it runs.
3. **After**: walk it in a real browser at 1280 and 400 wide and save the shots in one folder.
   Send the shots, what was asked, and the files to a fresh reviewer
   (`.claude/agents/miadi-ui-critic.md`), save its answer as a file, and fix what it rates
   `breaks`. Then run the gate:
   ```bash
   node scripts/ui-gate/ui-gate.mjs --session <session id> --shots <dir> --critic <its answer> --mission "<what was asked>"
   ```
   The Stop hook (`.claude/settings.json`) blocks the end of a turn that changed UI files until
   the gate passes on their current content, three times at most, then lets the turn end and
   records it as "left failing".

## Ground and colour

Dark ground first. Light theme pages use the shadcn tokens, never fixed colours.

| role | value | where it comes from |
|---|---|---|
| ground, panel, card | `#151515`, `#1c1c1c`, `#242424` | `app/chronicle/lib/theme.ts` `PALETTE` |
| border | `#404040` (`borderSubtle` `#2a2a2a`) | same |
| text, dim, faint | `#f9f9f9`, `#d0d0d0`, `#959595` | same |
| **gold, the one accent** | `#d4a843` (hover `#e8c471`) | same; the cockpit uses it too |
| the wheel's ring | `#ffd700` = `var(--mw-ring)` | `@medicine-wheel/ui-components/tokens.css` |
| directions | `--mw-east` `#FFD700`, `--mw-south` `#DC2626`, `--mw-west` `#6B7A99`, `--mw-north` `#F7F5F0`; text in `--mw-<dir>-ink` | same, imported by `app/globals.css` |
| live, running now | `#6cc28a` (7.0:1 on `#1c1c1c`) | `components/tide/open-in-tide.tsx` |
| structural tension | `--mw-stc-accent` `#0891b2` | tokens.css |
| shadcn pages | `hsl(var(--foreground))`, `--card`, `--muted-foreground`, `--border` | `app/globals.css` |

One accent per surface. Gold marks what a person acts on or what is open; it is never a
decoration. A direction colour appears only where a direction is meant.

## Type

`'Nunito'` for words (`FONT_SANS`), `'JetBrains Mono'` for ids, addresses, commands, paths and
counts (`FONT_MONO`). Ids show their first 8 characters; the whole id lives in `title`.

## Icons: every action is one

`lucide-react` (in the app's dependencies), `strokeWidth` 1.9, 15 to 17 px, `aria-hidden` on the
icon, `title` and `aria-label` on the button. **A button whose only content is words is a
defect.** The single exception is the confirm of a consequential act: icon plus one verb
(`▶ Resume`, `➤ Send`), filled gold.

| meaning | icon |
|---|---|
| open in the cockpit | `SquareTerminal` |
| resume a session that does not run | `History` |
| start, run, resume (the confirm) | `Play` (filled) |
| cancel, close | `X` |
| go to it on this page | `ArrowDownToLine` |
| open elsewhere | `ArrowUpRight` |
| copy | `Copy` |
| a folder, a command | `FolderOpen`, `Terminal` |
| a new tmux session, a new window | `AppWindow`, `PanelsTopLeft` |
| changed since shown | `RefreshCw` |
| refused, failed | `CircleSlash`, `TriangleAlert` |
| working | `LoaderCircle` spinning |
| missions | `Target` |

## States: every one is a glyph

| state | glyph | colour |
|---|---|---|
| running, live | `CircleDot`, or the live dot (pulsing) | `#6cc28a` |
| paused | `CirclePause` | gold |
| draft, awaiting a decision | `CircleDashed` | faint |
| completed | `CircleCheck` | dim |
| failed | `CircleX` | `--mw-south-ink` `#FF7B72` |
| cancelled | `Ban` | faint |
| budget exhausted | `Gauge` | gold |

The word may sit beside the glyph. The glyph is never absent.

## Emoji

Emoji are voices and directions in prose (🧠 Mia, 🌸 Miette, the four directions on a compass),
not controls. A button or a status made of an emoji is a defect.

## Shapes

- **The seat row**: left the state (dot or glyph), middle the identity (how it belongs in
  gold mono, id, name faint and ellipsised), right the actions as icon buttons. One row per
  thing. Never a chip line plus a second block repeating the same id.
- **The unfold**: a plan or a confirm opens under its row, inside the same bordered card,
  the border turning gold. One line per fact, an icon at the left of each. No modal.
- **The confirm**: what will happen is shown before it happens, and the confirm sends the
  fingerprint of what was shown (`/api/tide/agents/open` `expect`).
- **The pill**: an icon and a count in a bar (`◎ 2` as `Target` + `2`), opening a menu whose
  items each lead with a state glyph.
- **The card**: radius 10, 1px border, `#242424` on `#1c1c1c`.

## Measures every change meets

- Contrast measured, never eyeballed: 4.5:1 for text, 3:1 for icons and dots, against every
  surface the element sits on. Opacity halves contrast: use a muted token instead.
- 400 px wide: no horizontal overflow; touch targets 34 px or more.
- Motion 150 ms, press scale .94, the pulse only for live, all of it off under
  `prefers-reduced-motion`.
- Keyboard: every icon button reachable, `:focus-visible` outlined.

## The UI gate

`scripts/ui-gate/ui-gate.mjs` reads the session's UI files (the ones the PostToolUse hook saw
edited with Edit or Write; name others with `--files`) against `origin/main`:

- **static, fails**: a `<button>` (or `role="button"`) whose content is words with no icon; an
  icon-only control with no `aria-label`; an emoji inside a control. A colour outside the table
  above is a warning;
- **Jev, looks** (`jev-1.14.0`, lane-check's decider): three literal questions on the added JSX
  (a state shown as words alone, a consequential act on one press with no plan first, a
  control with words and no icon). Uncalibrated, so an answer at 0.4 or more is a `look` the
  critic answers, never a fail, until `scripts/ui-gate/policy.json` gets a `fail_at` from
  Guillaume's rulings (Episode 564, miadi-chronicle://564, S5);
- **looked at, fails**: at least two PNG shots newer than the newest UI file;
- **criticised, fails**: the critic's report newer than the newest UI file, with no finding
  rated `breaks`.

A pass is stamped per content hash in `~/.miadi/ui-gate/pass/`; the Stop hook lets the turn end
when the stamp matches. Every run is a line in `~/.miadi/decisions/ui-gate.jsonl`. Guillaume's
word on a run is a ruling: `node scripts/ui-gate/ui-gate.mjs --rule <run id> <verdict> "<words>"`.

The first run of this gate, on the change that made it, read `action_without_icon` at 0.81 on a
file where every control has an icon. That is why Jev looks and does not decide yet.

## Reference builds

- `components/tide/open-in-tide.tsx`: the seat row, the unfold, the confirm, the live dot.
- `components/tide/mission-badge.tsx`: the pill and its glyph menu.
- `components/section-nav.tsx` and `.nav-*` in `app/globals.css`: icons with the direction
  accent through `--nav-c`.
- `/etc/claude-code/skills/miadi-chronicle-twine-style-signature`: the chalkboard signature of
  Chronicle Twine books, a separate surface with its own rules.
