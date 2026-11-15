# The critic's narrow re-check, 2026-11-15 at about 02:45 EST

`miadi-ui-critic` (sonnet), scoped to the twelve findings of `critic-1.md`, the Start bar note, and the new folder chooser. Shots of 02:30 EST in `shots/`, `components/tide/team-start.tsx` in the working tree with the folder chooser, before the fixes that answer F1 to F11. No finding is rated `breaks`.

## Part 1: the earlier findings

U1 fixed. U2 fixed. U3 fixed. U4 fixed ("on" falls alone on a third line at 400). U5 fixed. U6 fixed. U7 fixed. U8 fixed. U9 fixed. U10 fixed (about 8.9:1 on the press wash). U11 fixed. U12 fixed. The Start bar note fixed: the warning sits above Start, and Start is static on a phone.

Two remarks beside the verdicts: the "not shown" line names no id although the link's id is in hand, and the row's note is cut after two lines.

## Part 2: the folder chooser

### F1 (cheap)

`chromium-phone-14-folder-places.png`, `chromium-phone-15-folder-chosen.png`. A fact wraps inside itself: "19 started, last 2026-11-" ends one line and "14 · this app's checkout" starts the next.

### F2 (cheap)

"1 live" is plain words, while the team cards on the same tab show the same fact as a green dot and a count.

### F3 (cheap)

Two pairs of rows carry the same title (jgwill/miadi-orchestration-kit, jgwill/episodes). A subfolder is named as the repository, so nothing says it is inside the checkout and not its root.

### F4 (cheap)

Each place's `aria-label` begins "Start in …", but a tap only sets the folder. `aria-pressed` announces a toggle for a one-of-many choice.

### F5 (cheap)

The pressed row unmounts under the focus. Nothing announces that the folder was set, and Escape does not fold the list.

### F6 (polish)

The path and the facts are both 11 px mono `#d0d0d0`, so where and why read as one block.

### F7 (polish)

"1 live" and "19 started" are counts with no noun.

### F8 (polish)

The prepared record's folder is not one of the places, so no row is marked, and one tap replaces it with no way back.

### F9 (polish)

The Folder input is gold because the chevron inside it holds focus. With the fold row and the chosen row, three gold boxes stand in 250 px.

### F10 (polish)

Every row has `FolderGit2`, which is not in the signature's table and tells the rows apart by nothing.

### F11 (polish)

Seven rows fill the phone's screen. Twelve would push the agent, the prompt, the plan and Start out of sight.

### Keep

The identifying end of every path shows at 400 px, and the chosen row is marked by a gold border and a check, not colour alone.
