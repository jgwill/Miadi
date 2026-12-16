# @miadi/companion-message

A message a person sends to a companion: their recorded voice, the words they typed and the pictures they attached, as one event.

- `@miadi/companion-message`: the event, its reader and its limits. Browser-safe.
- `@miadi/companion-message/node`: a store that holds the typed words and the pictures until the recording is sent, and a request handler for it.
- `@miadi/companion-message/extras`: `<companion-extras>`, a small plus that opens a text box and a picture picker. A custom element, for a plain page or a React one.

No dependencies. Node 20 or later.

## The event

```json
{
  "id": "cmsg:1797418115000:261216060831",
  "schema_version": "0.1.0",
  "event_type": "companion.message.sent",
  "source": { "kind": "phone", "system": "phone-capture", "instance": "gaia" },
  "subject": { "kind": "take", "id": "take:261216060831" },
  "occurred_at": "…", "observed_at": "…",
  "correlation_id": "episode:<folder>",
  "idempotency_key": "companion.message.sent:<folder>:261216060831",
  "privacy": { "classification": "private", "content_included": true },
  "payload": {
    "episode": "<folder>",
    "take": "261216060831",
    "voice": { "recording": "261216060831.m4a" },
    "text": "The arrow on the left.",
    "pictures": [{ "path": "pictures/1.png", "type": "image/png", "bytes": 48213, "sha256": "…", "name": "IMG_2041.PNG" }]
  }
}
```

It is written as `message.json` in the take's folder, beside `pictures/`. Paths are relative to that folder. The words the person spoke are the take's transcription and are not repeated here.

## On the host

```js
import { MessageDrafts, messageHandler, announceMessage, readTakeMessage } from "@miadi/companion-message/node"

const drafts = new MessageDrafts("/var/lib/my-service/messages")
const handle = messageHandler({ drafts, basePath: "/api/messages" })   // Request in, Response out, null for another path

// The recording arrived, and the page named the message that goes with it.
const message = drafts.store(takeFolder, { episode, take, draft: messageId, voice: { recording }, source: { kind: "phone", system: "my-service" } })
announceMessage("/var/lib/my-service/events.jsonl", message)           // one event a line
```

Call `store` before you write whatever wakes the reader of the take, so the pictures are there when it looks. Who may write is your own gate: ask it before `handle`.

A picture is accepted for what its bytes are (PNG, JPEG, WebP, GIF), never for its name or header. At most 10 pictures of 20 MB and 20 000 characters. `drafts.sweep(ms)` deletes what nobody touched for that long.

## On the page

```html
<script type="module" src="/lib/companion-message/extras.js"></script>
<companion-extras id="extras" base="/api/messages"></companion-extras>
```

```js
const id = extras.message         // while recording: name it on the parts you send
const id = extras.seal()          // the recording ended: "" when nothing was added
await extras.flush(id)            // before you send the recording. Throws when the host does not have it all
extras.forget(id)                 // the host stored the recording
```

What the person adds is kept in their browser (IndexedDB) and sent to the host as they add it, so a reload, a lost network or a closed page loses nothing. `extras.restored` settles once an earlier visit's message is back. The element fires `extras-change` with `{ message, empty, said }`.

With a bundler, `import "@miadi/companion-message/extras"` defines the element. On a server the import does nothing.
