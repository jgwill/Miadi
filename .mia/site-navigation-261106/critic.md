# The critic's last pass on the site navigation

The miadi-ui-critic's answer, verbatim, on its fifth pass. The first four found 3, 2, 1 and 0 findings a person
could not get past, each fixed before the next. Shots: `.mia/site-navigation-261106/shots/`. Walks: `walk.mjs`,
`walk-outage.mjs`. Ref: jgwill/Miadi#318.

Fifth pass, limited to the refactor: nothing blocks and there is no `cheap`. The bar, the fire's plan and the identity panel look the same in the seven shots named. U38 is narrower and still stands, for the two cases below. U17, U19 and U36 did not change.

## Polish

### U38
- **where:** The hold on the fire's plan while a request runs, which no shot exercises. `admin-dark-1280-confirm-busy.png` shows the flame as still pressable. Files: `components/nav/bar-panel.tsx:33,52,80-82`, `components/nav/forge-state.tsx:112-118`
- **signature says:** A control's label says what it does in each state (rule U21), and refused is a state with its glyph.
- **shot shows:** Escape, a press outside and the flame now hold, but source has two exceptions: a route change still closes the plan during a request, despite the prop's comment that nothing closes it, and the next open clears the refusal before anyone sees it; and the flame keeps saying "Close the fire's plan" and keeps its hover and press while its press does nothing.
- **severity:** `polish`

### U17
- **where:** The "Learn" rule in `admin-light-1280-bar.png`, and the plan in `admin-light-400-fire-plan.png`. File: `app/globals.css:235-239`
- **signature says:** Gold is the one accent, and live is green.
- **shot shows:** Light theme turns gold into brown `#7d6737` (5.4:1 on white) and live into near-black green `#3b664a` (6.6:1), so they pass, but the plan draws a brown border around a `#d4a843` gold confirm.
- **severity:** `polish`

### U19
- **where:** The document glyph beside "Miadi" in `admin-dark-400-panel-over-sheet.png` and `admin-light-400-fire-plan.png`. File: `components/nav/site-nav.tsx:182-186`
- **signature says:** The word may sit beside the glyph, and a state reads at a glance.
- **shot shows:** The current place is a lone 16 px glyph drawn like the pressable icons to its right, inert, with its word only in an `aria-label` and a `title` a phone never shows.
- **severity:** `polish`

### U36
- **where:** The reload switch on `/forge` below `lg`, in no shot. `admin-dark-1280-confirm-busy.png` shows the desk version. File: `components/nav/forge-state.tsx:227-230`
- **signature says:** A setting is a switch, and its label says what it does.
- **shot shows:** The desk reads "Reload", but source hides that word on a phone, leaving a bare switch whose words sit in a `title` it never shows.
- **severity:** `polish`

## Outside this change

The Admin menu's "Forge toggle" row leads to `app/admin/forge-toggle/page.tsx`, an older page this change did not touch, which shows its state as bare `LIT` and `BANKED` words above a words-only button.

## Hold

Each caller now writes its own `<button>` after the shared props, and every label, `title` and icon from before is still there. Keep that order, so a caller's label is not overwritten. Keep the `person` need on My Research, bar panels drawing above the phone sheet, the foreground-coloured focus ring on the confirm, and Factory and Admin lining up row for row at 54 px.
