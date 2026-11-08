# @miadi/ncp-wampum-bridge

The crossing between two narrative engines: project an NCP narrative onto a
Wampum belt, read a belt back, and get a report naming everything that did not
carry across.

In the Miadi stack, the Narrative Context Protocol (`@miadi/ncp-story-studio`) and the wampum
belt (`@miadi/wampum-narrative-engine`) are two peer narrative models. This package moves a
story between them and says plainly what was lost or still has to be authored by a person.

```bash
npm install @miadi/ncp-wampum-bridge
```

Both engines are **peer dependencies** — the host supplies `@miadi/ncp-story-studio` and
`@miadi/wampum-narrative-engine`, so nobody ends up holding two copies of a model.

## Why this package exists separately

This is the only package that knows both engines. That is the point. The story
model never learns what a belt is, the belt model never learns what a storyform
is, and everything lossy about moving between them is visible in one place
rather than buried in either. Collapsing this into either side would make one
engine a feature of the other.

```
@miadi/ncp-story-studio  ─┐
                          ├─→  @miadi/ncp-wampum-bridge  →  app
@miadi/wampum-narrative-engine ─┘
```

## The crossing report is the deliverable

Every `project` and every `read` returns a `CrossingReport`. An empty one would
be the surprising result — two models that cut narrative differently cannot
round-trip without loss, and a bridge that hid the loss would have collapsed one
into the other.

| kind | means |
|---|---|
| `no_counterpart` | the receiving model has nowhere to put this at all |
| `closed_met_open` | a closed vocabulary met an open registry, or the reverse |
| `plurality_preserved` | several readings kept, none promoted to the true one |
| `order_relaxed` | sequence became position; an order is offered, not imposed |
| `authoring_required` | cannot be derived, and has to be written by a person |

`needsAuthoring(report)` is the difference between *it worked* and *it is
finished*. A belt with an unwoven field and no category is structurally valid
and says nothing yet; a consumer that ignores this will present blank ground as
though it were a weave.

## Usage

```ts
import { projectNarrative, beltLayout, readBelt } from '@miadi/ncp-wampum-bridge'

const { belt, crossing } = projectNarrative(narrative, { columns: 18 })
// 90 beats -> 90 anchors on a 5 x 18 field, sequence kept as annotation
// crossing.notes says the moments and overviews had nothing to receive them

const layout = beltLayout(narrative, belt)
```

```tsx
<StoryGraph
  narrative={narrative}
  layout={layout}
  cards={false}      // a 300px card at a 200px column pitch overlaps its neighbour
  spine={false}      // a sequence rule drawn through a field asserts an order it lacks
  windowed={false}   // the window is counted in node indices, which is a column or two here
  regionLabel={`Belt: ${belt.anchors.length} anchors on a ${belt.notation.rows} by ${belt.notation.columns} field.`}
/>
```

Do **not** pass `onCenteredBeatChange` with a belt layout. See the tie note below.

## What `projectNarrative` will not do

Row-major placement puts every beat *somewhere* so the field can be looked at.
It claims nothing about what those positions mean. Meaning comes from a weave,
and **a weave is authored** — no arrangement of events implies a pattern, so
nothing here invents one.

- **An authored `notation` governs the placement.** Its width is the width, and
  its capacity is the limit. Beats that will not fit throw a `RangeError` rather
  than being dropped or laid past the edge of somebody's field.
- **No category is invented.** `Belt.category` is optional, and a belt nobody
  chose a stance for simply has none. The report says one is wanted.
- When the field's *shape* was sized to hold the beats rather than chosen, that
  is itself reported as `authoring_required` on `notation.shape`.

## `beltLayout` — three load-bearing details

1. **Nodes come back sorted by ascending `x`.** `nearestNodeIndex` in the studio
   binary-searches that array, and a row-major field resets `x` on every row.
   Row-major order would not throw; it would quietly scroll to the wrong beat.
2. **Ids are unique in the result.** The studio keys React elements by node id
   and resolves focus with `findIndex`, so a repeated id renders a second mark
   that can never be reached. `beltLayoutWithReport` names the duplicates.
3. **There are no links.** A belt asserts no order between its anchors.

**What x-sorting does not fix:** every anchor in a column shares one `x`, so
`nearestNodeIndex` resolves any query in that column to its topmost node.
Centre-tracking is not meaningful on a belt — hence the warning about
`onCenteredBeatChange` above.

`beltLayoutWithReport` returns the layout plus `unanchoredAnchorIds`,
`undrawnBeatIds` and `duplicateAnchorIds`, so a surface can say what it is not
drawing instead of silently showing less than the story.

## API

- `projectNarrative(narrative, options?) → { belt, crossing }`
- `readBelt(belt) → { beats, crossing }` — `ReadBeat` is deliberately not a
  `Storybeat`, and carries `title` rather than `summary`: the belt holds no
  appreciation, function or tones, and calling an anchor's title a summary would
  promote it into a field it was never written for
- `beltLayout(narrative, belt, options?) → GraphLayout`
- `beltLayoutWithReport(narrative, belt, options?) → BeltLayoutResult`
- `notesOfKind(report, kind)`, `needsAuthoring(report)`
- `DEFAULT_COLUMNS` (18)

MIT © Miadi
