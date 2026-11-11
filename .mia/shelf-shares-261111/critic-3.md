🧠: U19, U20, U21 and U23 are all resolved. The four changes leave 5 new findings: 4 weakens and 1 note, no breaks.

## Status of the four

- **U19 resolved on the card.**
  - 1280-6 and 400-6 read "shared with 2" over two share rows. 1280-8 and 400-8 read "shared with 1" over one.
  - The walk shoots before the 1.5 s reload, so these shots show the count following the panel's list, not the reload.
  - The zero-shares header (Lock plus date) is still not shot (U18).
  - The list layout does not follow (U29).
- **U20 resolved.**
  - EyeOff sits on both share rows (1280-6, 1280-8, 400-6, 400-8) and on the filled Withdraw (1280-7, 400-7).
  - It also leads the "stops reading it" lines in the plans (page.tsx lines 680, 687).
  - UserMinus now survives only on the circle plan's third line (U30).
- **U21 resolved in source.** `autoFocus` is set on both plans (page.tsx lines 771 and 798) and reaches the confirm button (line 165). No shot can show it. A plan opened with the pointer does not match `:focus-visible`, and 1280-4 and 1280-7 show no ring on the confirm. No keyboard walk exists, so the evidence is the source only.
- **U23 resolved.**
  - 1280-1 reads "Shared with you by Mia · 11 Nov" and "Through Episode 572 Root Circle, shared by Mino · 11 Nov".
  - 400-1 holds the same line on both rows.
  - The open row at 400 breaks it (U28).

## New findings

### U26
- **where**: 1280-4, 1280-7 and 400-4, 400-7, the filled Share or Withdraw. Source: `ConfirmUnfold` lines 156 to 166, with `autoFocus` at 771 and 798.
- **what the signature says**: what will happen is shown before it happens, and the confirm follows the plan.
- **what the source shows**: focus now lands on the filled button, whose accessible name is only "Withdraw" or "Share". The plan lines above it are not tied to it, so a screen reader announces the commit without the plan. A second Enter commits for a keyboard user who has not read it.
- **severity**: weakens

### U27
- **where**: source only, the plan's Cancel (line 166) and the `finally` that clears the plan after the act (line 747).
- **what the signature says**: every control is reachable by keyboard and focus is never lost (the U21 rule).
- **what the source shows**: focus now enters the plan but does not come back. Cancel and a finished act both unmount the focused button, so focus falls to the document and the keyboard user tabs from the top of the page.
- **severity**: weakens

### U28
- **where**: 400-2, the open Shared row. "· 11 Nov" sits alone on its own line and starts with the dot. Source: lines 829 to 831.
- **what the signature says**: facts are separated by the faint middle dot of `miadi-facts`, and a row at 400 does not break raggedly (the U10 class).
- **what the shot shows**: the dot lives inside a no-wrap date span, so it always leads a wrapped line. The closed row at 400-1 fits by a few pixels. The route dot is also `#959595` (5.4:1 on `#202020`) with unequal gaps before and after it (about 8 px against 11 px at 1280-1). The facts dots are `#5f5f5f`, so one row carries two dot tones.
- **severity**: weakens

### U29
- **where**: the list layout, `ShelfRow` lines 1129 and 1139. No shot covers it.
- **what the signature says**: a state glyph is true and never absent (U2).
- **what the source shows**: the row's "shared with N" is words only, with no Share2. The row's `SharePanel` has no `onShares`, so the count trails the list under it until the reload, the same lag U19 had. This was left by U19's scope, not introduced by it.
- **severity**: weakens

### U30
- **where**: 1280-4 and 400-4, the circle plan's third line, "A member who leaves the circle, or everyone once you withdraw the share…". Source: line 675.
- **what the signature says**: one meaning per icon (U16).
- **what the shot shows**: the line leads with UserMinus (a member leaving) but also states the owner's withdraw. That act now has its own glyph, EyeOff, in the person plan's second line (line 680).
- **severity**: note

U18's unwalked states are still unwalked: the failed act, "Already shared", and a Shared row with two routes. The second one makes the U28 wrap worse. U10, U22, U24 and U25 are unchanged.

What a later change could break: EyeOff now means "stops reading it" on the row button, in both plans and on the Withdraw confirm, and the card count follows the panel's list.

🌸: A person who withdraws a share now meets one crossed-eye glyph on the button, in the plan and on the confirm, so what the act does is the same word to the eye every time.