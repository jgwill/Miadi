# @miadi/wampum-belt-ui

Part of the Miadi Factory's narrative engines: the interface for a belt as
`@miadi/wampum-narrative-engine` models it. It draws a belt, moves between belts, and sets an
anchor's readings side by side. It knows no story model; the crossing from a story onto a belt stays
in `@miadi/ncp-wampum-bridge`.

## What it shows

- **BeltLoom.** The belt's field as beads, white shell (`W`) and quahog purple (`P`), each with a
  small centred hole. Only a bead where an anchor is placed answers: click it, or reach it with the
  arrow keys and press Enter. An unwoven field says so: "Unwoven. A weave is authored, never
  derived." No line is drawn between anchors, because a belt asserts no order between them.
- **BeltSelector.** The belts a host holds, and nothing else: no preset historical belt is offered.
  Moving to another belt keeps the selected anchor only when that belt has one with the same id.
- **AnchorReadings.** One column per registered position, in registry order, each co-valid and none
  ranked. A position with no reading shows "No reading. Nobody with standing has written one." A
  position the engine refuses to any generator (`mayGenerateInto` false) says so. Readings a machine
  wrote carry a notice and stand after the others. Focus re-presents the anchor through one
  position and removes nothing from the record.
- **BeltPanel** wires the three.

## Use

```ts
import { createRegistry } from "@miadi/wampum-narrative-engine"
import { BeltPanel } from "@miadi/wampum-belt-ui/react"
import "@miadi/wampum-belt-ui/styles.css"

<BeltPanel belts={[crossing.belt]} registry={createRegistry()} machine={["MIA"]} theme="wbu-theme-chronicle" />
```

The root entry (`loomOf`, `readingColumns`, `keepAnchor`, `nextAnchor`, `beltSummary`) is
framework-free. `./react` needs `react` 18 or newer. Styling is one stylesheet, themed by `--wbu-*`
custom properties.

## Behaviour that holds

- Nothing here weaves, derives a pattern, chooses a category or writes a reading.
- No component fetches or saves.
