# The critic's pass against what I expected

jgwill/Miadi#1022, lane A, 2026-11-15. `critic-expectation.md` was committed (65b7b56c) before the pass, `critic-1.md` is the pass. This says which half found what.

| my expectation | what the critic found | who found it |
|---|---|---|
| E1. Start is not on the phone's first screen | No finding. It noted that no shot reached the Start bar, and that the warning was read after the button | neither as a defect. The note led to the warning being put back above Start |
| E2. The banner is dense at 400 px | U11, polish: provenance first, note and provenance run together | both |
| E3. Two actions at the right of a row read as one kind | Not found. U6 (the bin says deletion, the unfold says nothing is deleted) and U12 (the focus ring is clipped) are about the same two buttons | critic |
| E4. The open fold row reads as selected | Not found. U3 (open, the facts stand twice) and U8 (closed, the row has no edge) | critic |
| E5. The model's words fill the select at 400 px | Not found. U9 (two wordings for "no model") and U4 (the Remote Control fact is cut) | critic |
| E6. The started and withdrawn states were walked on a fixture | U1, the one `breaks`: the outcome of a followed link sat under another record's row and named no session | critic. I had named the place and checked only that the lines rendered |
| nothing | U2 (a tap replaces the form without saying), U5 (the name and the verb repeated, three bins), U7 (the model only as a flag in the plan), U10 (4.36:1 on the press wash) | critic |

## What this says about my reading

My six expectations were about how one part looks at first paint. Eight of the critic's twelve findings were about one part beside another: a line under the wrong row, a tap that replaces what another control holds, the same fact in two places, two wordings for one value. I walked each state alone and did not look at what stood next to it.

For E6 I had written the right place and the wrong check. The check that would have found U1 is: for every state a link can open, read the line as if the row above it were its subject.

## What was done with each

U1 to U12 and the Start bar note are fixed in 1296b339, and each has a check in `walk.mjs` that names its code.
