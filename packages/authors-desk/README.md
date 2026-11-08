# @miadi/authors-desk

The Author's Desk as a library. The author writes on six surfaces (My Take, A Question, A Spark,
A Character, A Scene, A Story Hook). Their text is kept revision by revision and never overwritten.
An agent's suggestion is a separate record the author accepts, declines or leaves unresolved.
Backstage material is cited by address (`miadi-chronicle:`, `miadi-review:<uuid>`,
`miadi-tracing:`) and never copied. Onstage stages author-approved revisions into three acts,
with an optional doorway back to the research.

No route, no storage, no fetch. The name is provisional and the package is `private` until it is
settled. The specification is `rispecs/authors-desk.rispec.md` (jgwill/Miadi#780).

```js
import { createDesk, addCard, reviseCard, validateDeskChange } from "@miadi/authors-desk"

let desk = createDesk({ author: "Guillaume", episode: "miadi-chronicle:552" })
desk = addCard(desk, { id: "take-1", surface: "my-take", text: "The robot repeats me.", at: new Date().toISOString() })
const next = reviseCard(desk, "take-1", { text: "The robot repeats me, which is different.", at: new Date().toISOString() })

// A host checks every save against the previous one before persisting it.
const check = validateDeskChange(desk, next)
if (!check.valid) throw new Error(check.errors.map((e) => `${e.path}: ${e.message}`).join("\n"))
```

```bash
cd packages/authors-desk && npm test   # tsc, then node --test test/*.test.mjs
```
