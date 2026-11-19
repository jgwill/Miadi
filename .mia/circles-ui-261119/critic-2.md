# miadi-ui-critic, narrow second pass (2026-11-19, sonnet), on shots-after3/

U1 to U4 are all resolved in shots-after3. Seven new findings follow, none rated `breaks`.

## Verdict on the four breaks

- U1 resolved. 7-jump-diary-1280 and 7-jump-diary-400 show the bar pinned at the top (y 0 to 43), the Diary card at y 56 (walk.log).
- U2 resolved. The 400 widths are 34 on all eight items.
- U3 resolved. The breadcrumb keeps its chevron, previous/next are arrows with dates at 1280.
- U4 resolved. No Reviews item in the bar.

## New findings

- U22 A given thumb accepts a press and does nothing, while the `?` says a press takes it back. severity: weakens
- U23 The Memory anchor can still point at nothing, for a reader who cannot ask and has no shared conversation. severity: weakens
- U24 The underline that marks person links is at 1.7:1 (40%) and 2.3:1 (60%). severity: weakens
- U25 The new name links are 16 to 20 px tall at 400. severity: weakens
- U26 "Open" is drawn three ways across the three pages; green on the person page says "live". severity: polish
- U27 The shared-circles order contradicts the number a row shows when a name carries no number. severity: polish
- U28 After an anchor jump the target sits 13 px under the pinned bar. severity: polish

## Measured, no finding

- Light-theme reaction ink: East #857105 4.82:1, South #731818 11.2:1, West #3B4252 10.1:1, North #81807D 3.95:1 on white.
- Bar label text #737373 on white 4.74:1.

Note: 9-ask loads /teachings?ask=… without about, so it cannot confirm U12.

Counts: breaks 0, weakens 4 (U22 to U25), polish 3 (U26 to U28).
