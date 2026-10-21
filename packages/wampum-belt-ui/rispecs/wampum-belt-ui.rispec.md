# The belt as an interface — loom, selector and side-by-side readings

**Kind:** RISE specification, reverse-engineered from the package as built (2026-10-21)
**Package:** `packages/wampum-belt-ui` (`@miadi/wampum-belt-ui` 0.1.0, `private` until Guillaume names it; Mia's
seat proposed `@miadi/wampum-ui`, O1)
**Held by:** Episode 560, the Author's Desk, `miadi-chronicle:560` (relation `specifies`)
**Rebuilds:** W1 BeltLoom, W2 BeltSelector and W3 AnchorReadings of Episode 57's spec of the Android prototype
(`rispecs/wampum-narrative-engine/android-prototype-components.rispec.md`, `92956c32`), as the desk's rispec asks:
"in a belt UI package beside the engine and never in this package, so the desk still never learns a belt"
**Asked for by:** William, on the design canvas "Threads to Scenes at the Desk", thread `d7ab51a2` (anchored on
board D2, "Where the beads go")
**Built in:** jgwill/Miadi#845, Ref jgwill/Miadi#780

---

## Desired Outcome Definition

**What we are creating:** the belt a writer's scenes cross onto, made visible and readable at the desk: a field of
beads where the places that carry meaning answer when touched, and the readings of each place standing side by side.
None is ranked, and none is filled in on somebody's behalf.

**How we will know it is achieved:**
- After the crossing, a writer opens the belt and sees where each scene landed, and that the field is unwoven.
- Selecting an anchor shows every registered position. The writer sees which ones hold a reading, which are empty,
  and which no machine may ever fill.
- A reading a machine wrote is marked as such and stands after the relational positions.
- The component ships no preset belt, no preset reading and no preset place.

**Why it is valuable:** the belt is where William first saw his story as something other than a line. A writer at
the desk should see what their acts become there, and see what remains theirs, or a keeper's, to give: the weave,
the category, the readings.

## Structural Tension

**Current reality (before this package).** The desk ran the crossing and drew the belt as a table of anchor titles.
The Android prototype's loom and parallel readings existed only in an app nobody else could run, and its spec
(`92956c32`) said "None of it is built".

**Desired state.** The loom, the belt selector and the readings run over `@miadi/wampum-narrative-engine` types in
any React host, starting at the desk's crossing.

**What moves it.** A framework-free core over the engine (`loomOf`, `readingColumns`, `keepAnchor`, `nextAnchor`,
`beltSummary`), a React host, and one mount under the crossing.

---

## Components (as built)

`@miadi/wampum-belt-ui` (core), `@miadi/wampum-belt-ui/react`, `@miadi/wampum-belt-ui/styles.css` (`--wbu-*`
properties; `wbu-theme-chronicle` for a dark ground).

### BeltLoom (W1)

**Does:** draws `notation` row by row (`notationRows`) as beads, white shell `W` and quahog purple `P`, wider than
tall (18 × 12 px), each with a small centred hole. An anchor's bead (`anchorAt`) has a thin outline; the selected
one has a thicker gold outline.
**Holds:** only anchor beads are buttons. Arrow keys move between anchors in field order (`nextAnchor`, stopping at
the ends) and Enter selects; every other bead is decoration. An unwoven field says "Unwoven. A weave is authored,
never derived." A woven one names who wove it. No line is drawn between anchors: a belt asserts no order between
them. The field scrolls inside its own box on a narrow screen.

### BeltSelector (W2)

**Does:** one button per belt the host holds, with an optional note ("unwoven, from a crossing").
**Holds:** no preset historical belt is offered. Moving to another belt keeps the selected anchor only when that belt
has one with the same id (`keepAnchor`); otherwise nothing is selected for the reader.

### AnchorReadings (W3)

**Does:** for the selected anchor, one column per position in the registry (`createRegistry()`), in registry
order, plus a column for any reading under a position the registry does not name. Each column shows the position's
name, register, stance and reading.
**Holds:**
- A position with no reading says "No reading. Nobody with standing has written one."
- A position the engine refuses to any generator (`mayGenerateInto` false: the sacred register, or consent
  required) also says "No machine may write here."
- Positions the host names as machine-written carry the notice: "A machine's analysis of the belt. It is not
  community testimony and carries no sacred authority." They stand after the others.
- A caption says the order is not a ranking. Focus re-presents the anchor through one position and says the others
  are still on the record.

### BeltPanel

**Does:** the three together. The selector shows only when there is more than one belt.

## Data

| field | from |
|---|---|
| `Belt` | `@miadi/wampum-narrative-engine` 0.1.x: `notation { rows, columns, cells, authored_by? }`, `anchors`, `category?` |
| the desk's belt | `crossing.belt` from `projectNarrative` (`@miadi/ncp-wampum-bridge`), kept in `<episode>/desk/<author>.crossing.json` |
| positions | a `PerspectiveRegistry`; the desk passes `createRegistry()`, the four seeded positions (ELDER, HOST, GUEST, OBSERVER) |
| machine positions | ids the host names (`machine` prop); none at the desk today |

## Hosts (first surfaces)

- **The desk**, under the crossing's titled grid: "Open the belt on the loom, with each anchor's readings side by
  side", in the `wbu-theme-chronicle` look. The grid stays; the loom is a disclosure beneath it.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A writer reads the belt their scenes made

**User Intent**: See what three acts become on a belt, and what is still theirs to give.
**Current Reality**: The writer approved scenes into three acts and ran the crossing. It made a belt with one anchor
per scene on an unwoven field.
**Natural Progression Steps**:
  1. Under the crossing, they open the loom. The caption says the field is unwoven.
  2. They select an anchor. Four positions stand side by side, each empty; the Elder's says no machine may write
     there.
  3. They read the bridge's report beside it: the weave, the field's shape and the category are owed to a person.
**Achieved Outcome**: The writer sees their scenes as places on a belt, and which parts belong to them or to a keeper.
**Supporting Features**: `BeltLoom`, `AnchorReadings`, the desk's crossing.

**Creative Advancement Scenario**: A writer moves between the crossing's belt and their own weave

**User Intent**: Compare where the bridge put the scenes with a belt the writer wove.
**Current Reality**: The writer has woven a belt (W5, not built yet).
**Natural Progression Steps**:
  1. The selector lists both belts.
  2. Moving between them keeps the selected anchor when both hold it.
**Achieved Outcome**: Two belts, read against each other, neither presented as the true one.
**Supporting Features**: `BeltSelector`, `keepAnchor`.

## Not built yet

- **W4 CommitmentView, W5 BeadLoomEditor, W6 FieldReader** of the Episode 57 spec.
- **The beads by thread and by act** (board D2) as reading views; placing beads by moment on the belt itself waits
  on jgwill/Miadi#438.
- **A Belt card in an episode room** that holds a crossing, starting with Episode 57.
- **The story's own positions**: the desk passes the engine's seed registry; a story that registers its own
  positions (as the engine's README asks of a work with no standing to fill ELDER) needs a place to keep them.

## Cultural-protocol caution

A component here presents a belt. It never authors, corrects or claims authority over a belt's meaning, and it
labels a machine reading as craft, not testimony (P7; jgwill/Miadi#815; the Episode 57 spec's caution, kept).

## Relations (kin)

- **Came from:** the Android prototype (`16e0c73`) through its Episode 57 spec (`92956c32`), and the desk's rispec,
  section *What the desk takes from the Android Wampum prototype* (`01bdb51c`).
- **Relies on:** `@miadi/wampum-narrative-engine` (`workspace:*`): `notationRows`, `anchorAt`, `anchorById`,
  `anchorsInFieldOrder`, `isWoven`, `mayGenerateInto`, the types and `PerspectiveRegistry`. The engine stays free of
  dependencies and never imports this package.
- **Relied on by:** the desk's crossing (`app/ncp/desk/[episode]/desk-client.tsx`).
- **Walks beside:** `@miadi/squares-ui` (moving through the record; not a belt), `perspective-prompt-layering.spec.md`
  and `two-eyed-perspective-engine.spec.md` (what would fill a reading, and whether Mia and Miette become positions).
- **Decisions held:** the package's name (Guillaume, O1); placement by moment (William, #438); the weave and category
  of any belt made from Episode 120's threads (William); whether Mia and Miette become registered positions.
