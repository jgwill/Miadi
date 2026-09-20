# @miadi/ncp-wampum-bridge

The crossing between two narrative engines: project an NCP narrative onto a
Wampum belt, read a belt back, and get a report naming everything that did not
carry across.

```bash
npm install @miadi/ncp-wampum-bridge
```

Both engines are **peer dependencies** — the host supplies
[`@miadi/ncp-story-studio`](../ncp-story-studio) and
[`@miadi/wampum-narrative-engine`](../wampum-narrative-engine), so nobody ends up
holding two copies of a model.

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
finished*. A belt whose notation and category were both defaulted is structurally
valid and says nothing yet; a consumer that ignores this will present blank
ground as though it were a weave.

## Usage

```ts
import { projectNarrative, beltLayout, readBelt } from '@miadi/ncp-wampum-bridge'

const { belt, crossing } = projectNarrative(narrative, { columns: 18 })
// 90 beats -> 90 anchors on a 5 x 18 field, sequence kept as annotation
// crossing.notes says the moments and overviews had nothing to receive them

const layout = beltLayout(narrative, belt)
// a GraphLayout the studio's own <StoryGraph layout={layout} spine={false} />
// renders unchanged: same marks, same rings, same cards, different positions
```

## What `projectNarrative` will not do

Row-major placement wrapped at `columns` puts every beat *somewhere* so the field
can be looked at. It makes no claim that those positions mean anything. Meaning
comes from a weave, and **a weave is authored** — no arrangement of events
implies a pattern, so nothing here invents one. Pass `notation` when somebody has
woven it; otherwise the field is blank and the report says who needs to act.

The same holds for `category`. A belt's category is a relational stance, not a
genre that can be read off a story's dynamics. Left out, `memory` stands in and
the report names it as a placeholder rather than a finding.

## `beltLayout` — two load-bearing details

1. **Nodes come back sorted by ascending `x`.** `nearestNodeIndex` in the studio
   binary-searches that array, and a row-major field resets `x` on every row.
   Row-major order would not throw; it would quietly scroll to the wrong beat and
   window the wrong range.
2. **There are no links.** A belt asserts no order between its anchors, so
   connectors would draw the line back on top of the field. Render with
   `spine={false}` for the same reason.

## API

- `projectNarrative(narrative, options?) → { belt, crossing }`
- `readBelt(belt) → { beats, crossing }` — `ReadBeat`, deliberately not a
  `Storybeat`: the belt carries no appreciation, function or tones, and returning
  that shape would invite saving it over a real one
- `beltLayout(narrative, belt, options?) → GraphLayout`
- `notesOfKind(report, kind)`, `needsAuthoring(report)`
- `DEFAULT_COLUMNS` (18)

Specs: `rispecs/wampum-narrative-engine/ncp-wampum-schema-bridge.spec.md`.

MIT © Miadi
