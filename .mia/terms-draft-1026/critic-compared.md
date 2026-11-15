# What I expected of the critic, and what it found

jgwill/Miadi#1026. My expectation is `critic-expectation.md`, committed in c76f2230 before the pass. The critic's answer is `critic-1.md`, as returned (Fable class, 134,090 tokens, 41 tool uses). `E` codes are my expectations, `U` codes its findings.

I expected no `breaks` and five to nine findings. It returned no `breaks` and nine findings: five `should fix`, four `note`.

## What I expected and it found

- **E2, three identical source rows**: found as U3, and it saw more than I did. P1's row opens a comment and P2's the issue, and both read the same.
- **E3, no way from a code to its passage**: found as U5.
- **E6, states said in words**: found as U2, from another side. I expected a question about words. It measured that `CircleCheck` and `CircleHelp` were two faint circles of one size, and that `Hammer` is outside the state set.
- **E7, no contrast, overflow or target finding**: held. It computed 5.18:1 itself.

## What I expected and it did not find

- **E1, the language control as a word beside an icon**: it listed it under what holds.
- **E4, paths that break mid-word**: not raised. It raised the type of those paths instead (U4).
- **E5, issue references that open nothing**: it confirmed they are dim and correct.

## What it found that I did not expect

- **U1**: French facts lines wrap at 400 px and begin with the separator dot. My French walk stopped at section 3, so no shot showed it. It derived this from the English shot's widths and the CSS.
- **U4**: paths in sans beside issue references in mono.
- **U6**: my two "not named" shots were blank, because the walk shot before the page was painted.
- **U7**: the outbound row's focus outline was white where the language control's was gold.
- **U8**: the page said he corrects the draft and showed no place to do so.
- **U9**: one glyph at 18 px.

## What this says about my own walk

Three of its nine findings were about my evidence, not about the page: a French walk that stopped early (U1), shots taken too soon (U6), and one control shown focused out of two (U7). The walk now reads both languages through the same nine places, waits for the not-found page, measures every line of facts at 1280, 400 and 360 px, and measures the focus outline of each kind of control.

All nine were worked. A narrow re-check of those nine items is `critic-2.md`.
