# The UI critic on the desk's unsaved words, third pass (2026-11-07)

`.claude/agents/miadi-ui-critic.md`, on the shots of this change (jgwill/Miadi#955). The first pass rated U1 to U3 `breaks`, the second rated U14 `breaks`, and each was fixed before the next pass. No finding rates `breaks`.

Fixed since the first pass: U1 (leaving the frame's unsaved words asks first), U2 (the line is at the top of the writing card, and a short screen is brought to it on return), U3 (opening a card closes a confirm), U4, U6, U8, U9, U11, U13, U14 (every exit from the frame's question closes it), U15, U16, U17.

## Standing

### U7

- **where**: the restored first screen at 1280 by 900.
- **what the signature says**: the one thing to act on is obvious.
- **what the shot shows**: "Clear these words" sits directly under "These words are not saved yet", and "Save my words" is off screen, with its row's top at about y=930 where a fresh desk has it at about y=836.
- **severity**: `cheap`

### U18

- **where**: `ClearConfirm` in `desk-client.tsx`, on both confirms.
- **what the signature says**: what will happen is shown before it happens.
- **what the source shows**: focus lands on "Keep them", but the box has no role and the button has no description tied to the question, so a screen reader says "Keep them" without "They were never saved, so they cannot come back".
- **severity**: `cheap`

### U5

- **where**: the clear confirm, "Clear them" and "Keep them".
- **what the signature says**: the confirm of a consequential act is filled gold, and the unfold's border turns gold.
- **what the shot shows**: both answers have the same outlined weight inside an ochre border. `paper.css` reserves the fill for the author's own act, and the signature has no clause for the paper surface, so this departure needs a ruling.
- **severity**: `polish`

### U10

- **where**: the shots.
- **what the shot shows**: no shot shows the refusal line, the frame's other-tab line, the revision sentence, a confirm naming a page or an act, two drafts in the elsewhere row, or a long name cut with its mark.
- **severity**: `polish`

### U12

- **where**: "Keep them" on the phone.
- **what the signature says**: `X` means cancel or close.
- **what the shot shows**: the table is followed, but at an irreversible question the safe answer carries the glyph that reads as removal.
- **severity**: `polish`

### U19

- **where**: return with unsaved words on both the frame and a card, on a phone.
- **what the source shows**: with no return scroll, the frame panel fills the first screen, so the visible line speaks only of the frame. Nothing is lost, and the card's line comes before its words on the way down.
- **severity**: `polish`

### U20

- **where**: the words confirm in `desk-client.tsx`.
- **what the source shows**: typing in the frame closes its question, but typing in the words box or the title leaves the words question open, so "Clear them" also erases what was typed after the question was asked.
- **severity**: `polish`

Worth keeping: every exit from the frame's question closes it, and any exit added later has to do the same.
