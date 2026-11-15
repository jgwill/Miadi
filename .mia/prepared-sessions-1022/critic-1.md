# The critic's one full pass, 2026-11-14 at about 23:45 EST

`miadi-ui-critic` on eleven shots in `shots/` and `components/tide/team-start.tsx` at f6d01491 plus the working tree, scoped to what jgwill/Miadi#1022 made. Its findings, in its words, shortened to where, what and severity. One `breaks`, four `cheap`, six `polish`, one note on what no shot shows.

### U1 (breaks)

`chromium-phone-9-withdrawn.png`, `chromium-phone-10-started.png`, `chromium-phone-7-not-shown.png`. The outcome of the followed link sits under a row for a different record that still waits, and the withdrawn line names no session, so it reads as a statement about the row above, which still carries its gold arrow.

### U2 (cheap)

The row's main button while a form is open. One tap replaces the name, folder, agent, model and first prompt the form holds, with no line saying so and no way back. The record's note can be read only by doing this.

### U3 (cheap)

`chromium-phone-4-fold-open.png`, `chromium-wide-4-fold-open.png`. With the fold open, the folder path, `miadia2`, `Fable 5.2` and Remote Control on each stand twice on one screen.

### U4 (cheap)

`chromium-phone-5-renamed.png`. The Remote Control fact loses its state word to the ellipsis.

### U5 (cheap)

`chromium-phone-6-withdraw-unfold.png`, `chromium-wide-6-withdraw-unfold.png`. The session name stands in the row and again about 50 px below, the verb stands in that line and again in the confirm, and three bins are stacked in one card.

### U6 (polish)

The bin announces a deletion the unfold's second line denies, and the bin's `title` stays "Withdraw: …" while its `aria-label` turns to "Keep …".

### U7 (polish)

Remote Control and the first prompt each have a plan line, while the model is readable only as a flag. With the launcher's own model the plan says nothing about it.

### U8 (polish)

The closed fold row: the folder has no word or icon for its kind, and the row has no edge or fill, so it reads as two caption lines with a faint chevron.

### U9 (polish)

The same value is "the launcher's model" in the row and "the launcher's own" in the select. The fold button's `aria-label` replaces the facts, so a screen reader never hears them.

### U10 (polish)

`#959595` facts on the press wash over `#202020` (`#363024`) measure 4.36:1 at 11 px. While a start runs, the disabled fieldset puts the fold's faint facts at opacity 0.7, which is 3.48:1 on `#1c1c1c`.

### U11 (polish)

The banner: the faint provenance line and the note run together as five lines of 12 px text, provenance first.

### U12 (polish)

`.tide-new__pcard { overflow: hidden }` with 3 px row padding clips half the focus ring of the row's buttons.

### Not shown

Every shot is the first viewport, so none reaches the phone Start bar. The CSS puts Start at the left and the warning to its right, so on a phone the warning is read after the button.

### Keep

The list row reads state, identity, actions, with the arrow as the only gold on it. The prepared link's first phone screen holds the banner, name, facts and prompt with the plan starting.
