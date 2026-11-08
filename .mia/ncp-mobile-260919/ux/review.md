# NCP Story Studio on a phone: independent UX review

Reviewer model class: Claude Fable 5.1 (`claude-fable-5-1`). Dispatched by the implementing session; `review-predictions.md` was not opened.

## How this was read

- Studio at `http://127.0.0.1:3335/ncp`, commit `c53d27eb` on top of `91c7b259`, Next dev mode.
- Playwright + Chrome, `isMobile`, `hasTouch`, `deviceScaleFactor: 1`, touch media (`pointer: coarse`, `hover: none`) emulated over CDP. Every measurement line records `coarse: true` and `cssFresh: "56px"` (the bottom bar's `min-h-14`), so nothing below rests on the stale-CSS window before the dev-cache clear; every shot taken before it was deleted and retaken.
- Viewports: 390x844 (`p390-*`), 360x740 (`p360-*`), 430x932 (`p430-*`), 768x1024 (`t768-*`), 844x390 landscape (`l844-*`), plus real touch gestures at 390 (`g390-*`). Scripts: `walk.mjs`, `run-all.sh`, `probe-gestures.mjs`, `probe-extra.mjs`; measurements in `walk-<tag>.jsonl`. All paths below are under `/a/src/Miadi-18/.mia/ncp-mobile-260919/ux/shots/`.
- One tooling fact worth keeping: a full-page capture (Playwright `fullPage` or CDP `captureBeyondViewport`) permanently drops the pointer/hover emulation for the session, and no re-send restores it. The walk captures the viewport only.
- The browser held no credential, so the editing UI was read from `beats-panel.tsx` and `elements-panel.tsx`, and the chat could not answer (see U1). The Next dev badge bottom-left in every shot is dev mode, not a finding.

Priorities: P0 blocks a task · P1 slows or confuses · P2 polish.

## 1. Findings

### U1 · P0 · Ask a question (every viewport)
The ask tab is one of five in the bottom bar, and for a browser without a credential every question, live or dry run, answers with an operator command in a red bubble: "Not authorized to write here. An operator enables this browser with: curl -X POST <origin>/api/ncp/session -H 'Authorization: Bearer $MIADI_API_TOKEN_WRITER'". `askAgent` requires `canRead()` even for the dry run (`app/ncp/lib/actions.ts:197`), and the string is `NOT_AUTHORIZED` from `lib/auth.ts:47`, written for an API caller. The link-following task could not be exercised. Shot: `p390-ask-answer.png`.
Recommend: when the browser holds no credential, the sheet opens on a reader sentence ("Asking needs a reader token for this store") with the token field inline (the `CredentialPanel` form already exists) and the Ask button disabled, so the reader never types a question that cannot be sent. Keep `NOT_AUTHORIZED` for `/api/ncp/agent`. Hide "dry run" unless the browser is a writer.

### U2 · P1 · Read a beat (390x844, 360x740)
Fixed chrome on the beats and graph views is 263px: portal nav 57 + studio header 57 + sticky bar 92 (status line, scrubber, caption) + bottom bar 57. That is 31% of a 390x844 screen and 36% of 360x740. The beats view then adds its own toolbar (search 48, layout toggle 40, filter chips 36, spacing) before the first card, whose title lands at y≈440 on 844 and is the only content line above the fold on 740. The status line "90 beats · 100% · saved 09-12 08:08 · read-only" repeats what the bottom bar ("beats 90") and the header already say. Shots: `p390-beats-top.png`, `p360-beats-top.png`, `p390-beats-mid-scroll.png`.
Recommend: one studio row on phones: back arrow, title, a lock glyph for read-only, and the scrubber under it; drop the status sentence on coarse pointers (keep the unsaved dot). Fold the beats toolbar into one row: the search field with the outline/cards toggle inside its right end, filter chips shown only while a filter or search is active or after a filter icon is tapped.

### U3 · P1 · Any task in landscape (844x390)
An 844px-wide phone in landscape crosses the `md` breakpoint, so it gets the tablet chrome: the top tab bar wraps to two rows (80px), the header keeps the store sentence, the FAB appears. Chrome is 298px of 390 on the beats view; 94px of content remain, and the focused beat card cannot be seen whole. Shots: `l844-beats-top.png`, `l844-beats-beat60-read.png`, `l844-graph-beat60-bottom.png`.
Recommend: choose the phone chrome by height too (`(max-height: 500px)` keeps the bottom bar and collapses the sticky bar to the scrubber alone), and never let the tab bar wrap: one row that scrolls sideways with a fade at the edge.

### U4 · P1 · Tablet (768x1024)
The tablet is the desktop layout squeezed. Tabs wrap to two rows; the title truncates to "Chapter 4: The …" to make room for "enable editing" and "neon · read-only — no writer credential in this browser"; the beats timeline alternates cards left and right around a centre spine, so each card is 320px wide and every row is half empty (document 30,724px tall at 768 against 28,970 at 430); the chat is a three-emoji pill with no label floating over the legend; the "← story projects" link is 14px tall. Shots: `t768-beats-top.png`, `t768-overview-top.png`, `t768-graph-beat60-bottom.png`, `t768-players-top.png`.
Recommend: single-column timeline until `lg`; a one-row tab bar; the store sentence leaves the header below `lg`; the pill gets the word "ask" and sits clear of the legend.

### U5 · P1 · See why Shawshank does not validate (390x844)
The validation view says "19 to fix" and shows five cards all titled "Two beats claim the same place", each naming a perspective by UUID (`38830cab-af1c-4184-aa54-eb8d027e5621`). "5 places" opens five identical lines `$.story.narratives[0].subtext.storybeats`. The reader learns the code and cannot reach a beat. Shots: `p390-validation-top.png`, `p390-validation-scrolled.png`, `p390-validation-places-open.png`.
Recommend: name the perspective by its summary; list the beats involved (sequence and title) as links that open them in the beats view (`openElement` already does this for the chat); one card per code with the instances inside it; the raw path stays under a "path" disclosure.

### U6 · P1 · See what beat 60 is, from the graph (390x844, 360x740)
On first paint the graph's canvas has an empty 100px band above the card, and the prev/next/"read it" row sits at y=802–851, under the bottom bar (top edge 787); the legend is further down. On 740px the row needs two screens. The card (300x127, the largest object on screen) is inert: a real touch on it changed nothing, only the 108px ring under it opens the beat (`g390` probe `tap-card`). Shots: `p390-graph-top.png`, `p360-graph-top.png`, `p390-graph-beat60-bottom.png`.
Recommend: a tap on the card opens the beat; trim the canvas above the card (smaller `centerY` on coarse pointers) so card, ring, tone panel and the prev/next row fit under the sticky bar on 740; the hint line and density toggle move into an overflow or go (see U11).

### U7 · P1 · Understand what the tone colours mean (390x844)
The rings are 2px dashed arcs at 50–60% opacity; on a phone the middle and outer rings read as texture, not colour. Three values on three different axes are near-identical purples: abstraction "opinion" `#d8b4fe`, spatial "power" `#a78bfa`, temporal "transcendence" `#e879f9`, so beat 60 shows three purple bars in the tone panel, three purple dots in the outline, and one purple ring. The legend is correct (12 swatches in three boxes with "centre / middle ring / outer ring") but is a disclosure below the fold. Shots: `p390-graph-beat60.png`, `p390-tones-open-2.png`, `p390-beats-outline-all.png` (beats 3 and 7).
Recommend: a palette where each axis owns a hue family (four blues, four warm, four greens) so a glance tells axis and value apart; rings 3–4px at full opacity on coarse pointers; the A/S/T letters in the tone panel open the legend for that axis, and the legend also lives in the more sheet.

### U8 · P1 · Land on beat 60 with the scrubber (390x844)
Ninety beats over 358px is 4px per beat. An exact tap lands on 60; a thumb 12px to the right lands on 63, and the fix is three taps on the arrow (measured at 390, 360, 430: exact 60, offset 63, three nudges). There is no way to go to a number. Shots: `p390-graph-beat60.png`, `g390-beats-after-scrub-settled.png`.
Recommend: fine mode while the finger is held still for 300ms (1 beat per 12px), and the "60/90" caption becomes a tap target that takes a number. Keep the arrows.

### U9 · P1 · Find the beat about the grandmother's journal (390x844)
"grandmother" gives 13 of 90 beats and the journal beat (9, "Talisman chooses its moment to be found") is not in the first two screens; "journal" gives 10. Nothing in a card shows where the word matched, so the reader reads each card. The search field shows two clear buttons: Chrome's native cancel for `type="search"` and the studio's X. Shots: `p390-beats-search-grandmother.png`, `p390-beats-search-journal.png`.
Recommend: mark the matched words in the card (`<mark>` on indigo); order title matches first; hide `::-webkit-search-cancel-button`.

### U10 · P1 · Read through a long story (390x844)
The outline is the phone view: eight beats per screen with the focused beat opened in place, 6,142px for 90 beats against 30,252px for cards. It is not the default and the choice is a per-browser preference. Shots: `p390-beats-outline-all.png`, `p390-beats-top.png`.
Recommend: outline by default on coarse pointers for stories over ~24 beats; cards stay one tap away; the preference still sticks once chosen.

### U11 · P2 · Graph "compact" on a phone (390x844)
Compact shows one ring at the left edge, a second cut off at the right, and a 200px empty band above. Shot: `p390-graph-compact.png`.
Recommend: hide the density toggle below `md`, or make compact a strip of rings alone.

### U12 · P2 · Open a story from the list (390x844, 360x740)
The list opens on a hero, a store card with a truncated connection string, and a credential notice; the "Projects" heading is at y=582 and the first story at y=678, below the fold on 740. The "read-only — no credential" chip is amber, a warning colour for a normal state. Tapping the card body does open the story. Shots: `p390-list-top.png`, `p360-list-top.png`, `p390-list-after-tap.png`.
Recommend: projects first; store and credential move under the list; the chip goes neutral.

### U13 · P2 · Studio header (every phone width)
"enable editing" sits beside the title and truncates every title ("Chapter 4: The Cataly…"); opening the token field grows the header to 153px. Shots: `p390-overview-top.png`, `p390-enable-editing-open.png`.
Recommend: the credential control becomes the last row of the more sheet ("This browser reads only · enable editing"); the title takes the row.

### U14 · P2 · Beat card text (390x844)
When storytelling equals the illustration the card says it twice (beat 60: "Lila's voice breaks: 'That felt real.'" as quote and as body). Trailing "[Emotional weight: …]" lines render as body text. Shot: `p390-beats-beat60-read.png`.
Recommend: hide storytelling when it starts with the illustration; render a trailing bracketed line as a muted note under the tones.

### U15 · P2 · Players (390x844)
Avatars are initials (three "T"s in a row: The Critique Circle, The Journal, Tushell), so they carry nothing; the gradient accent bar exists only on hover. Two players fit one screen, so comparing adjacent players works. Shots: `p390-players-top.png`, `p390-players-full-end.png`.
Recommend: avatar colour from a hash of the id; accent bar always on when hover is none.

### U16 · P2 · Dynamics (390x844)
The summary sentence is the heading, bold 16px over three to four lines; the kind is a 10px eyebrow. Shot: `p390-dynamics-top.png`.
Recommend: kind as the heading, summary in regular weight.

### U17 · P2 · Look up a term inside the studio (390x844)
The in-studio terminology view is empty until a search; its five section chips look like buttons and are `span`s. The standalone `/ncp/terminology` browser (section tabs, list, search) reads well. Shots: `p390-terminology-view.png`, `p390-terminology-page.png`, `p390-terminology-page-search.png`.
Recommend: mount the `TerminologyBrowser` inside the view.

### U18 · P2 · Ask sheet controls (390x844)
"dry run" is the browser's 13px checkbox; Done is 56x36. The grabber drag closes the sheet (measured), the transcript survives a close, the input is 16px. Shot: `p390-ask-open.png`.
Recommend: dry run behind the writer tier or a 44px switch; Done at 40px.

### U19 · P2 · Text size (390x844)
The graph's first screen has 272 text nodes at 9px and 99 at 10px (tone-panel labels, card eyebrows, chips); outline rows use 9px eyebrows. Shot: `p390-graph-top.png`.
Recommend: an 11px floor on coarse pointers for anything that carries meaning.

### U20 · P2 · Portal in light mode (390x844)
With `prefers-color-scheme: light` the portal nav is white (`rgba(255,255,255,.8)`) over the slate studio; the seam is the studio header. Shot: `g390-light-scheme.png`.
Recommend: while `/ncp` is mounted the layout gives the nav the studio's surface, or the header carries a gradient from the portal surface into slate.

## 2. Proposed next phase, in order

1. **Reader-facing ask sheet (U1).** For the reader it turns a red curl command into a sentence and a field, and the one tab that never answered starts answering or says why.
2. **One studio row on phones and a folded beats toolbar (U2, U13).** For the reader on 740px it puts the first beat above the fold and gives the title its full width.
3. **Graph first screen (U6, U11).** Tapping the card opens the beat, and card, ring, tones and prev/next fit one screen, so the graph stops needing a scroll to be used.
4. **Tone palette by axis, thicker rings, legend from the letters (U7).** The rings become readable as three colours, and "what does purple mean" is answered where the purple is.
5. **Validation that names and opens beats (U5).** "19 to fix" becomes nineteen places a reader can go to.
6. **Landscape and tablet chrome (U3, U4).** A turned phone keeps a usable screen, and a tablet gets one row of tabs and one column of beats instead of a squeezed desktop.
7. **Scrubber fine mode and go-to number, search highlighting, outline by default (U8, U9, U10).** Beat 60 is one gesture, a search shows why a card matched, and ninety beats open as eight per screen.
8. **Cosmetic pass (U12, U14–U20).** Projects first on the list, coloured avatars, lighter dynamics headings, no duplicated beat text, an 11px floor, native search cancel hidden, and no white seam over the studio in light mode; the room looks finished rather than ported.

## 3. What already works on a phone and should be kept

- The bottom bar: five 56px targets, the "more" tab renaming itself to the current view, the rose count on it when validation fails, and the views sheet with a blurb and a count per view. Shots: `p390-more-sheet.png`, `p390-shawshank-more.png`.
- The sticky scrubber: tick heights by appreciation, a gold thumb, a caption that follows the reading position while scrolling the list (7/90 at 2,200px down), a tap that lands where aimed, arrows that correct a miss, and a URL that carries the beat so `?view=graph&beat=beat_45` lands on 45. Shots: `p390-beats-mid-scroll.png`, `p390-graph-deeplink-45.png`.
- The graph on touch: a swipe settles one beat at the centre (`scroll-snap-type: x mandatory`, measured settle on beat 2 at scrollLeft 366), a vertical swipe on the canvas scrolls the page, the ring tap opens the beat in the list.
- The beats view: a focus from the scrubber or the graph scrolls the card to the middle of the screen (295–549 of 844, measured at every width); search and filters with a "13 of 90 beats" line; the outline layout; the focused beat kept in the list whatever the filter says.
- The chat sheet: the draft and the transcript survive a close, the grabber drag closes it, the scrim closes it, the input is 16px and pinned above the safe area, the sheet is 88dvh.
- No sideways overflow at any width (`overflowX: 0` in every measurement), no page errors in any run, the whole list card is the link.
- The look: the slate room with indigo accents, eyebrows over headings, italic quoted illustrations, monospace chips, the gradient grabber, the ring drawing with the gold dashed focus. The vocabulary of the design is right; the phase above is about fit and reach, not a new language.

🌸: These findings give the next implementer a list they can walk in order, each one tied to a screen a reader will actually hold.
