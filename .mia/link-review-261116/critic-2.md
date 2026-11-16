# UI critic, pass 2 (narrow re-check, miadi-ui-critic on sonnet, 2026-11-16) on jgwill/Miadi#1032

U1 to U4 from pass 1, re-read on the shots taken after the fixes. No new finding rated breaks.

- U1 fine: a rule separates the form from the list; the focused heading names the review it adds, gold bold on #242424 (7.0:1).
- U2 fine: CircleSlash and three sentences: visitor, signed in without the grant, unreadable.
- U3 fine (by code): ReturnLink keeps ?review= inside ?next=.
- U4 fine: every ratio in the ROW comment recomputed and matching; the wash selector wins over bg-card, so the under-wash column is the one that counts.

Residual, weakens, held for a later change:
- the visitor's inline "Sign in" is about 18 px high in the fourth line of the refusal;
- dark theme and hover are computed, not shot;
- the .miadi-facts dot (#5f5f5f) is 2.6:1 on the dark card; it predates this change.
