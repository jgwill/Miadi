# @miadi/pde-ui

The reusable cards of a prompt decomposition, in the order a person reads it. React over `@miadi/pde-core`.

```tsx
import "@miadi/pde-ui/styles.css";
import { PdeReading } from "@miadi/pde-ui";

<PdeReading stored={storedDecomposition} />
```

`PdeReading` shows, in order:

1. **Primary intent**: the action, its target, urgency and confidence.
2. **Awaiting the author**: what only the person can answer, each with the flag it came from and the "awaiting a decision" glyph. With `answerHref`, a row says where the answers go. Absent when there is none.
3. **Four directions**: a compass with north at the top. Each direction is a radio with its count; beside it, the selected direction's question and items with their confidence and whether they were inferred. It opens in the east, where the reading starts; the arrow keys move to the direction drawn on that side, Home returns east.
4. **Secondary intents**, **what the work needs** (files, tools, assumptions), **what the work makes** (artifacts, updates, communications), and **settled from evidence**: each settled flag once, its answer first, its evidence as links where it names something openable (for a record never settled, its flags and the command that settles them).
5. **Actions**: each with its state, its direction, what it comes after, and the evidence of a done one.

Each card is exported on its own: `PrimaryIntentCard`, `AuthorQuestions`, `DirectionWheel`, `SecondaryIntentsCard`, `ContextCard`, `OutputsCard`, `SettlementCard`, `ActionStackCard`, `ConfidenceMeter`, `Evidence`, and `DIRECTION_ICON`.

`PdeReading` props: `stored`, `vocabulary`, `links` (`{ commitBase }`, the commit URL prefix that bare commit hashes in the evidence belong to), `answerHref` and `answerLabel` (where the author's answers go).

## Styling

One stylesheet, classes prefixed `pde-`. Surfaces come from the host's shadcn tokens (`--card`, `--foreground`, `--muted-foreground`, `--muted`, `--border`, as HSL triplets) and fall back to a dark palette. Direction colours come from the medicine wheel's tokens (`--mw-east` … `--mw-north`) under `.dark`, or with the class `pde--dark` on the reading's root; on a light ground they are deepened so text holds 4.5:1 and rules 3:1.

Peers: `react` 18 or later, `lucide-react` 0.400 or later.

MIT
