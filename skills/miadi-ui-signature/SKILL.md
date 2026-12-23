---
name: miadi-ui-signature
description: >
  Load BEFORE writing or changing any user interface in the Miadi ecosystem: a page, a card, a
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

Obviously, Guillaume says to use this only when we work on user interface not other parts of the architecture and that this skill or others could be created as part of our self-evolution loop when obvious stuff needs to be added and handled by future generations of agents.

## The loop

1. **Before**: read this file. Walk at 400 px every screen a person reaches, including the one a
   link takes them to (U40). Find the reference build closest to what you make and copy its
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
decoration. **Gold text that opens nothing is a defect** (critic U18, 2026-11-03): an address with
no link is `textDim`, and becomes gold only when it is the link. A direction colour appears only
where a direction is meant.

A colour that comes from data (a domain's colour, a team's) goes through `ink(color, ground)`
(`lib/ui-ink.ts`): lifted toward white until it reaches 4.5:1 for text, `ink(color, ground, 3)`
for a dot. The cockpit's domain pills read at 1.7:1 to 3.7:1 until they did (U1, U17).

## Type

`FONT_SANS` (`'Nunito', system-ui, …`) for words, `FONT_MONO` (`'JetBrains Mono', ui-monospace, …`)
for ids, addresses, commands, paths and counts (`app/chronicle/lib/theme.ts`). No layout loads
either face today (`app/layout.tsx` loads Inter only; critic U32, 2026-11-03), so pages render in
`system-ui` and the host's monospace. Loading them is a site-wide change awaiting Guillaume's go;
until then do not describe a shot as Nunito. Ids show their first 8 characters; the whole id lives
in `title`.

## Icons: every action is one

`lucide-react` (in the app's dependencies), `strokeWidth` 1.9, 15 to 17 px, `aria-hidden` on the
icon, `title` and `aria-label` on the button, `flex: 0 0 auto` on the icon so a narrow row never
shrinks it to nothing (U2). **A button whose only content is words is a defect**, and so is a
Unicode character standing in for an icon (`⋯ ↻ ⤢ ✕ ⏎ ✎ ←`, U6). The single exception is the
confirm of a consequential act: icon plus one verb (`▶ Resume`, `➤ Send`), filled gold, at the
size of the text around it.

**One meaning per icon on a surface** (U16). `CornerDownLeft` is the Enter key and nothing else; a
setting is a switch (`ToggleLeft`/`ToggleRight`), never the icon of the act it sets. A button that
opens a part of its row carries `aria-expanded`, and its label says what it does in each state
("Close the plan" while open, U21).

Every pressed control takes `className="miadi-press"` (`app/globals.css`): the gold wash on hover,
.94 on press, the focus outline, and no motion under `prefers-reduced-motion`. It sets no
background inline unless it is the filled confirm.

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

- **The row**: one shape for every row inside a card, `ROW` and `ROW_CLASS` in
  `app/chronicle/components/Reference.tsx`: `cardAlt` (`.miadi-row`) inset on the card, `borderMid`
  1px, radius 10, 40px tall, padding `3px 3px 3px 10px`, actions 34px at the right edge so the
  action column lines up (U19). The seat, the reference and the outbound link all use it.
- **The seat row**: left the state (dot or glyph; a dashed ring when unknown), middle the
  identity (how it belongs in `textDim` mono, the id in `text`, the name faint and ellipsised),
  right the actions as icon buttons. Gold is the action, not the word beside it (U33). One row per
  thing. Never a chip line plus a second block repeating the same id. A thing tide cannot open is
  still a row, with its unknown dot and no action (U39).
- **An outbound row**: a kind icon and word at the left, the identity in gold (it is the link),
  the `ArrowUpRight` in the action column at the right (U35). The whole row is the link and takes
  `miadi-press`; its fill is the class `miadi-row`, never an inline background (U38).
- **A line of facts**: under a title, facts in faint mono with the class `miadi-facts`, which puts
  a faint middle dot between them; no fact in white unless it is the one to read first (U34).
- **A warning** inside an unfold is `--mw-south-ink` `#ff7b72` beside its icon, never the gold of
  the act it warns about (U33).
- **An address**: its kind as a word (`prompt`, `trace`, `command`), then the address cut at its
  start so its identifying end shows (`direction: rtl` with left-to-right marks), the whole in
  `title`, then icon actions. Never two ellipses in one line (U26). A command is cut at its end
  instead, so its verb shows (U43).
- **The unfold**: a plan or a confirm opens under its row, inside the same bordered card,
  the border turning gold. One line per fact, an icon at the left of each. No modal.
- **The confirm**: what will happen is shown before it happens, and the confirm sends the
  fingerprint of what was shown (`/api/tide/agents/open` `expect`). The most consequential fact
  gets a line of its own, never buried in a command: a resume with permissions bypassed says so
  beside `ShieldAlert` (U20). A command shows one box per word, so a flag never breaks at a hyphen.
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

## How these rules were earned

Two critic passes on the first redesign (2026-11-03, Episode 564's practice of a second reading)
found 31 findings, three of them `breaks`, on a change its author had walked and believed done.
Each rule above that names a `U` code came from one. The lesson for the next instance: the shots
you take are not a review; the critic's are.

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
- `components/nav/site-nav.tsx` and `.nav-*` in `app/globals.css`: the site bar, its menus and the
  phone sheet, drawn from a map per viewer (`lib/nav/`).
- The skill `miadi-chronicle-twine-style-signature` (jgwill/miadi-orchestration-kit `skills/`,
  carried by its server plugin): the chalkboard signature of Chronicle Twine books, a separate surface with its own rules.
