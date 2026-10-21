# @miadi/squares-ui

Part of the Miadi Factory's writing and ceremony surfaces: it shows an episode's record, its plot
threads and the beats recorded about them, so a person can move through it without walking it in
order. It sits beside `@miadi/authors-desk` (which keeps what the author writes) and reads only what a
host hands it.

## What it shows

- **Squares** side by side, one per thread or one per session. A square shows its name, how many beats
  it holds, the thread's state or the session's role, and a mark when a card at the desk cites it.
- **Opening a square** lists its beats in date order, each with the commit, take or record that
  witnesses it. Previous and next walk the strip; clicking any square jumps there.
- **Lights** brighten every square a choice touches and dim the rest without reordering or hiding any:
  the latest day anything was recorded, a thread state, one thread across sessions, or the squares the
  desk cites.
- **Perspectives** on one beat, side by side: the record's own reading, and any reading a host supplies.
  A reading nobody has written shows as a gap, never as words in someone's name.
- **A proposal**: someone's grouping of the same beats. Accept a group, take it back, or move a beat
  to another group (which takes back the acceptance of both groups). The host keeps every decision.

## Use

```ts
import { readThreadRecord, squaresByThread, isLit } from "@miadi/squares-ui"
import { Squares, ProposalBoard } from "@miadi/squares-ui/react"
import "@miadi/squares-ui/styles.css"

const record = readThreadRecord(parsedThreadsYaml, { episodeAddress: "miadi-chronicle:120" })

<Squares
  record={record}
  by="choose"                                   // "thread" | "session" | "choose"
  cited={addressesTheDeskCites}
  theme="msq-theme-chronicle"                   // the dark ceremony look; omit for the light desk
  actions={(square) => <button onClick={() => cite(square.address)}>Cite on the open card</button>}
/>
```

`readThreadRecord` reads a parsed `threads.yaml`: `threads[]` with `code`, `thread` (its title),
`state` and `beats[]` of `ref`, `what`, and when present `date` (or `at`) and `session`. A beat listed
under two threads with the same ref and words is one beat belonging to both. Nothing missing is
invented.

The root entry is framework-free. `./react` needs `react` 18 or newer. Styling is one stylesheet,
themed by `--msq-*` custom properties.

## Behaviour that holds

- No component fetches, saves or holds a URL, a token or a filesystem root.
- A light never reorders or hides a square; a dimmed square stays clickable and focusable.
- The strip is one tab stop: arrow keys, Home and End move between squares, Enter or Space opens.
