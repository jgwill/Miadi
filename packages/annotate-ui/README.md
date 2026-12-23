# @miadi/annotate-ui

<!-- {% raw %} -->

The React version of the Miadi annotator: mark a document by block or by exact words, sign
the mark, see everyone's marks, and hand the review on.

In the Miadi stack, this is where a person's judgment on agent work is recorded, inside a
React page. It is a thin host over `@miadi/annotate-core`, which you install with it.

Core owns the vocabulary, the behaviour and the markup. This package owns React
state and events. A parity test checks that it renders exactly what core's
`renderAnnotatorHtml` renders.

```tsx
import "@miadi/annotate-ui/styles.css";
import { Annotator, type AnnotatorHandle } from "@miadi/annotate-ui";
import { httpAnnotateTransport } from "@miadi/annotate-core/http";

const transport = httpAnnotateTransport({
  urls: {
    load: "/api/annotate/load",
    mark: "/api/annotate/mark",
    marks: (doc) => `/api/annotate/marks?doc=${encodeURIComponent(doc)}`,
    deliver: "/api/annotate/deliver",
  },
});

<Annotator
  ref={handleRef}                  // load({ onlyIfChanged, notice }), refreshMarks(), notify(), state()
  transport={transport}
  signedAs={person}                // or null: typed author fields, remembered under authorKey
  authorKey="my-app.annotate.author"
  graceMs={1500}                   // how long a selection the phone cleared stays usable
  labels={{ title: "Annotate last reply" }}
  theme={{ accent: "#d4a843" }}
  renderFooter={(state) => <HostFooter state={state} />}
  hideHead                         // the host draws the title and load button and calls load()
  composer="inline"                // the note box opens under the block tapped; default "bottom"
/>
```

Each block shows its thread beside it, with a 👍 and a 👎 that mark the block without a
note (`@miadi/annotate-core`, "Threads beside the parts").

With `composer="inline"` the note box opens under the block that was tapped (or whose
"reply" was), in place of that block's reply button, and the review folds into a
`<details>`. On a phone the blocks keep the screen: only the folded review and deliver sit
under them.

It holds no URL or token. Everything the component reads or writes goes through
the `transport`.

<!-- {% endraw %} -->
