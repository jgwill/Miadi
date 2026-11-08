# @miadi/wampum-ui

A Wampum belt for reading, on any host: the Author's Desk, a Chronicle episode room, a ceremony page.
Private, and its name is provisional (Episode 560, O1). Ref: jgwill/Miadi#780.

- **As the bridge draws it:** the anchors where `@miadi/ncp-wampum-bridge` placed them, `(row, col)`.
- **By thread or by act:** the same beads, one row per NCP moment, as a *reading view*. It moves none of
  them on the belt; where the belt places beads waits on jgwill/Miadi#438.
- **Readings:** opening a bead shows one column per registered position. An empty position stays empty
  until someone with standing writes it, and a position no machine may write into says so.
- **Light a thread (or an act):** every bead it touches.

It weaves nothing. Bead materials (white shell, quahog purple) appear only on a notation a person authored
(`authored_by`); an unwoven field shows places.

```tsx
import { beltDataFrom } from "@miadi/wampum-ui"
import { BeltViews } from "@miadi/wampum-ui/react"
import "@miadi/wampum-ui/styles.css"

const data = beltDataFrom({ key, belt, moments: narrative.storytelling.moments, momentKind: "thread" })
<BeltViews data={data} tone="dark" initialLit="PT3" />
```

`npm test` builds and runs the layout and contrast tests under `node --test`.
