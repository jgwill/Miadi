# miadi-ui-critic, pass 1 (sonnet), on the shots of the second walk

3 `breaks`, 14 `risk`, 6 `nit`. U2 and U3 come from the source and no shot shows them. `10-ask-2-400` is cut at
its bottom edge, so the import confirm was not seen whole at 400 px.

## Findings

### U1 · breaks
- **where**: `04-list-search-1280` and `-400`, header "135 reviews · 4 shown · no decision waits". `components/reviews/review-list.tsx` (`waiting`).
- **what the signature says**: A state must be readable at a glance and must not mislead.
- **what the shot shows**: "no decision waits" is counted over the 4 search results but sits beside the total of 135, while the unsearched list says 11 wait.

### U2 · breaks
- **where**: Ask card, the unfolded plans and the result box. `review-asks.tsx`, `lib/factory-review-asks.ts`, `packages/connector/src/tools.ts` (`priorOf`, `request_deep_diver`, `link_review_to_episode`).
- **what the signature says**: What will happen is shown before it happens.
- **what the source shows**: While your earlier request waits, a matching key returns it and drops a new Deep Diver episode, a new link relation or a new "Why", yet the page says "Recorded … it awaits a decision" and clears the Why field, and the plan never says one already waits.

### U3 · breaks
- **where**: "Waiting for a decision" card. `review-view.tsx` (`later`, the decisions section).
- **what the signature says**: A person must be able to read what their consequential act did.
- **what the source shows**: The page re-reads 1.5 s after a decision and removes the decided row with its outcome, failure message and receipt link (and the whole card if it was the only one), and after arrival at `#decisions` the next request then opens and scrolls into view.

### U4 · risk
`10-ask-3`, `15-transcript-asked-400`: the filled confirm is offered although a transcript is stored, and stays armed above the result.

### U5 · risk
`11-asked-400`, `12-asked-result-400`: a completed check beside "it awaits a decision"; an acquiring or held transcript gets the same check; "Recorded as a deep diver", "Recorded as a review to episode".

### U6 · risk
`07-records`, `06-review-full`: Source and Inquiry carry a hollow circle with no state word, an approved Proposal looks empty, a decline looks like a failure and says "declined" twice.

### U7 · risk
`05-review-top`: up to 14 controls precede the text (near y=800 of 860 on the phone), and the head shows no transcript, episode or Deep Diver state although the list row did.

### U8 · risk
Jump pills: they look like the five act buttons and wrap raggedly, "Transcript" and "Get the transcript" share an icon, "Text" lands on "Versions", "Records" on "Who asked, who decided", no pill for "Kind and speakers".

### U9 · risk
`02-list`, `03-list-waits`: "11 with a decision waiting" is faint text that opens nothing, no visible default row shows a wait, the toggle comes last, the waiting mark is the same gold as every row's arrow.

### U10 · risk
"no episode holds it", "No episode you may see holds this review", the below-tier door: states in words alone; "no episode holds it" runs into "transcript stored"; "0 · 0" does not say which count is which.

### U11 · risk
`02-list-400`, `06-review-full-400`, `08-capabilities-400`, `11-asked-400`: wrapped facts lines begin with an orphan dot.

### U12 · risk
After a search or from a shared address, an active kind or transcript filter missing from the rows displays as "Every kind" or "Any transcript" with a gold border while still filtering.

### U13 · risk
"as a ChatGPT conversation of yours would", a builder's note with "source intents" and "second step", raw `new_version` and `review_operation_request:` strings, a gold chip of the page's own id that leaves for the public page with no arrow.

### U14 · risk
The document repeats the page title in a larger heading, pressed against the box top.

### U15 · risk (inherited from /research)
The focus outline of a filled confirm takes `#151515`: 1.1:1 on `#1c1c1c`, so keyboard focus is invisible.

### U16 · risk
The native grey "Choose File" is the brightest control in the card; the disabled confirms do not say what is missing.

### U17 · risk
Record titles end mid-word, and only the tooltip says the arrow to the full record asks for a person token.

### U18 · nit
`ArrowRight` means open and show more; the transcript filter uses another icon than transcript elsewhere; `History` serves as retry; Reviews has one icon in the menu (the one Records uses) and another on its page.

### U19 · nit
The two filter rows split their columns differently, rows with a link on the state line are looser, the door's link stops short of its card's edge.

### U20 · nit
A jump pill scrolls without moving focus; focus is dropped when a plan closes or a pressed version row disables itself.

### U21 · nit
"0 lines removed" is red; the changes view runs unclipped while the text view is clipped.

### U22 · nit
"Copied" appears even when the clipboard write fails.

### U23 · nit
The version select preselects v1 while the latest is v2, and nothing says which is latest.

Keep through rework: waiting requests sit above Ask, and each ask unfolds who it is recorded as and whether it waits before its confirm.

Out of scope, already on `/research`: a gold-outlined Approve sits over a filled gold Approve, and an import request's text is cut at 4,000 characters in the decision row before approval (`lib/research.ts`, `requestDetail`).
