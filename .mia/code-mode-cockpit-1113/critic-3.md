# UI critic, verification pass (2026-11-28, jgwill/Miadi#1113)

No finding is rated breaks.

- U16 fixed: #159 shows release.mjs and git log; #164 its two sed calls and its grep; #157, #158, #154 and #156 hold calls that match their titles. #165 partly visible (phone shows its Read; the rest below the fold).
- U4, U17, U6, U8, U11 fixed (shots and code).
- U19 · cheap · a group line's failed glyph does not say which script failed until the group is opened by a search or the verbatim view.
- U5 · cheap · a pending call that is not a script (a waiting Poll) still gets CircleDashed in verbatim (older rule).
- U12 · cheap · a pending non-script head is still gold (older rule).
- U18 · polish · inside an opened group, script lines and their calls share colour and size; only the indent separates them.
- U14, U15 · polish · older: "Working · 1 h 28 min" above a newer script; composer placeholder cut at 400 px.

Evidence notes: walk.mjs scrolls the group to its centre, so wide-3 shows its middle; walk.log's verbatim counter uses an old selector.
Good: a call line ends on its file name or starts with its command verb at 400 px; 0 px horizontal overflow in both readings.
