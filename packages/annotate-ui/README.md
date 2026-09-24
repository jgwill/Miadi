# @miadi/annotate-ui

The React host of [`@miadi/annotate-core`](../annotate-core). You can mark a
document by block or by exact words, sign the mark, see everyone's marks, and
hand the review on.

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
/>
```

It holds no URL or token. Everything the component reads or writes goes through
the `transport`.

Ref: jgwill/Miadi#683
