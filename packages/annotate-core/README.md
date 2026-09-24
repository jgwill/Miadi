# @miadi/annotate-core

Annotate a document by block or by exact words, sign each mark, see everyone's
marks, and hand the review on. No framework, no dependencies.

- `@miadi/annotate-core`: the vocabulary, the annotator's state model,
  `resolveQuote`, `resolveAuthor`, and `renderAnnotatorHtml`, an HTML-string
  renderer
- `@miadi/annotate-core/dom`: `mountAnnotator` for a page without a framework,
  plus `captureSelection`, `autoGrow` and `authorMemory`
- `@miadi/annotate-core/http`: `httpAnnotateTransport`, a transport over routes
  the host names
- `@miadi/annotate-core/styles.css`: the stylesheet. Colours come from the theme
  as CSS custom properties.

`@miadi/annotate-ui` is the React host over the same core. It renders the same
markup, and a parity test holds the two together.

Nothing here holds a token or knows a URL of its own.

## A page without a framework

```html
<link rel="stylesheet" href="/vendor/annotate-core/annotator.css">
<div id="annotator"></div>
<script type="module">
  import { mountAnnotator } from "/vendor/annotate-core/dom.js";
  import { httpAnnotateTransport } from "/vendor/annotate-core/http.js";

  const transport = httpAnnotateTransport({
    urls: {
      load: "/api/annotate/load",
      mark: "/api/annotate/mark",
      marks: (doc) => `/api/annotate/marks?doc=${encodeURIComponent(doc)}`,
    },
  });
  const annotator = mountAnnotator(document.getElementById("annotator"), {
    transport,
    authorKey: "my-app.annotate.author",
  });
  annotator.load();
</script>
```

`dist/` imports its siblings with relative `.js` paths, so serving the package's
`dist/` directory as static files is enough (`express.static(dirname + "/dist")`).

## The transport

```ts
interface AnnotateTransport {
  load(): Promise<AnnotateDocument>;           // { id, text, blocks, reopened?, note? }
  mark(request: MarkRequest): Promise<MarkOutcome>;
  marks(): Promise<StoredMark[]>;
  deliver?(options: { submit: boolean }): Promise<DeliverOutcome>;
}
```

Write your own, or use `httpAnnotateTransport`. It sends `{ doc, ...request }`
to the mark route and treats a JSON body carrying `error` as a failure. Without
`deliver`, the deliver bar is not rendered.

## Selecting words on a phone

iOS clears a text selection as soon as anything outside it is touched, so a
button cannot read the selection when it is tapped. `captureSelection` records
it while it is made, keeps it for `graceMs` (default 1500) after it collapses,
and returns a `QuoteSelector` (`exact`, plus up to 32 characters of `prefix` and
`suffix` from the block). The mount wires it for you. Pass `graceMs` to change
the window.

## On the server

- `resolveQuote(text, selector)` returns the one range the selector names, or
  `{ ambiguous: n }`, or `{ missing: true }`. It never guesses.
- `resolveAuthor({ signed, asserted, typed })` applies one precedence: a signed
  token, then an identity the host vouches for, then a valid typed author. A
  signed request whose body names someone else comes back with `refused`.
  Evidence (tokens, headers) stays with the host.

## Theme and labels

`theme` takes colours and a monospace stack (`DEFAULT_THEME` is dark, with a gold
accent). `labels` takes every visible string. Functions such as
`deliver: (n) => ...` receive their counts. `test/contrast.test.mjs` checks that
every text colour reads at 4.5:1 on every surface.

Ref: jgwill/Miadi#683
