🧠: U29, U30 and U31 no longer break, but the gate still fails on two new breaks, U48 and U49. Shots are in `/a/ws/jgwill/Miadi/879-read-research-artifact/.mia/research-shelf-ui-879/shots/`, and line numbers refer to `/a/ws/jgwill/Miadi/879-read-research-artifact/app/research/page.tsx`.

## Earlier breaks

- **U29**: No. `wide-reading.png` reads "same as when saved" with no red line.

- **U30**: No. `wide-folder-thin.png` shows `AGENTS.md` with a bare hash and no shield.

- **U31**: No on the card, `wide-shelf.png`. See U48.

## Breaks

### U48: The literature review the card lists cannot be read
- **where**: No shot reaches it: `wide-reading-second.png` stops in the Executive summary. Source, unverified on screen: `/srv/miadi/episodes/miadi-chronicle/2026-10-29-episode-1002-jacqueline-m-quinless-decolonizing-data-relational-research-inquiry/inquiry/jacqueline-m-quinless-literature-influence-and-research-netw-261029-0e57d336-261b-4c26-9d3a-09e740937a3d/report.md` in miadi-chronicle://1002, lines 59 to 155.
- **what the signature says**: Nothing.
- **what the source shows**: The digest skips the stray fence and the reader does not, so by CommonMark the section is one unwrapped code box with a line over 10,000 characters.
- **severity**: `breaks`

### U49: Approve hides an expired steering grant
- **where**: `wide-decision-open.png`, `steering` above the gold Approve, line 296, `/a/ws/jgwill/Miadi/879-read-research-artifact/packages/connector/src/steer.ts` line 166.
- **what the signature says**: The most consequential fact gets its own line.
- **what the shot shows**: Raw JSON holds `expires_at` 2026-11-01, so no steer will run, and the confirm's line never says so.
- **severity**: `breaks`

## Cheap

### U8: The first card opens on method
- **where**: `wide-shelf.png`, Contribution Map.
- **what the signature says**: Nothing.
- **what the shot shows**: "Every row is a suggestion…" explains the table, not what the report found.
- **severity**: `cheap`

### U45: Thirty-three cards share one shape
- **where**: `wide-folders-all.png`, `phone-folders-all.png`.
- **what the signature says**: Nothing.
- **what the shot shows**: 16,695 words and 332 words weigh the same, five miadi-chronicle://311 cards are ungrouped, and the phone runs 6,836 px.
- **severity**: `cheap`

### U37: "1 decision waiting" lands on the whole list
- **where**: `wide-shelf.png` to `wide-decisions.png`, line 786.
- **what the signature says**: Nothing.
- **what the shot shows**: Its row is now fifth of 11, unmarked, because the new sort moved it.
- **severity**: `cheap`

### U22: The link plan does not name the episode
- **where**: `wide-link-plan.png`, line 590.
- **what the signature says**: What will happen is shown before it happens.
- **what the shot shows**: The plan to copy a private folder gives a number and asks the person to check it.
- **severity**: `cheap`

### U18: Facts wrap to an orphan dot at 400
- **where**: `phone-shelf.png`, `phone-reading.png`, `phone-folder-thin.png`.
- **what the signature says**: A faint middle dot sits between facts.
- **what the shot shows**: Lines start "· an agent, through the connector" and "· dee82218".
- **severity**: `cheap`

The shelf is interesting to browse now, but its first card opens on method, its folders share one shape and its second report's main section cannot be read.

🌸: With U48 and U49 fixed, a person can read what a card promises and knows before approving that a run cannot be steered.