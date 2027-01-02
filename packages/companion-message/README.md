# @miadi/companion-message

A message a person sends to a companion: their recorded voice, the words they typed, and the pictures and sound files they attached, as one event. It can hold words alone, without a recording.

- `@miadi/companion-message`: the event, its reader and its limits. Browser-safe.
- `@miadi/companion-message/node`: a store that holds the typed words, the pictures and the sound files until the message is sent, and a request handler for it.
- `@miadi/companion-message/extras`: `<companion-extras>`, a small plus that opens a text box, a picture picker and, when the page asks for it, a picker for a sound file or a MIDI file, and a Send button. A custom element, for a plain page or a React one.
- `@miadi/companion-message/menu`: `<companion-menu>`, one line at the top of a companion's page, with a button that opens the rest over the page. A custom element too.
- `@miadi/companion-message/on-the-go`: `<companion-on-the-go>`, the page for somebody who walks: three large places over your page, and sentences said aloud. A custom element too.

No dependencies. Node 20 or later.

## The event

```json
{
  "id": "cmsg:1797418115000:261216060831",
  "schema_version": "0.3.0",
  "event_type": "companion.message.sent",
  "source": { "kind": "phone", "system": "phone-capture", "instance": "gaia" },
  "subject": { "kind": "take", "id": "take:261216060831" },
  "occurred_at": "…", "observed_at": "…",
  "correlation_id": "episode:<folder>",
  "idempotency_key": "companion.message.sent:<folder>/<ceremony>:2612160600-mia:261216060831",
  "privacy": { "classification": "private", "content_included": true },
  "payload": {
    "episode": "<folder>",
    "take": "261216060831",
    "room": { "kind": "episode", "episode": "<folder>", "ceremony": "<ceremony>" },
    "companion": { "id": "mia", "conversation": "2612160600-mia", "session": "<the seat's session>" },
    "purpose": "message",
    "voice": {
      "recording": "261216060831.m4a",
      "transcript": { "path": "transcription_261216060831_EN.txt", "sha256": "…", "language": "en" }
    },
    "text": "The arrow on the left.",
    "pictures": [{ "path": "pictures/1.png", "type": "image/png", "bytes": 48213, "sha256": "…", "name": "IMG_2041.PNG" }],
    "sounds": [{
      "path": "sounds/1.mp3", "type": "audio/mpeg", "bytes": 912384, "sha256": "…", "name": "a walk.mp3", "seconds": 57.2,
      "transcript": { "path": "sounds/1_EN.txt", "sha256": "…", "language": "en" }
    }]
  }
}
```

It is written as `message.json` in the take's folder, beside `pictures/` and `sounds/`. Paths are relative to that folder. The words the person spoke are the take's transcription and are not repeated here.

| field | what it says |
|---|---|
| `room` | Where the conversation is: `{ kind: "episode", episode, ceremony }` or `{ kind: "composition", shelf, slug }`. `ceremony` is absent for a take kept in the episode's `captures/`. |
| `episode` | The episode's folder, where 0.1.0 put it. Present for an episode, absent for a composition. |
| `companion` | `{ id, conversation, session }`. `conversation` is the conversation's folder, `<yymmddHHMM>-<companion>`. `session` is absent when the message starts the companion. `companion` is absent when the host does not name one. |
| `purpose` | `message`: the companion reads the words and answers. `material`: a recording for the composition, stored and measured. |
| `voice` | What the person recorded. Absent when they wrote without recording: `text` is then the message, and it is never empty. |
| `voice.transcript` | `{ path, sha256, language }` of the transcription, once there is one. |
| `voice.file` | `{ name }`, present when the recording is a sound file the person sent as if they had just said it. |
| `sounds` | The sound files and the MIDI files sent with the message, each with the bytes and the name the person gave. A MIDI file has the type `audio/midi` and a path such as `sounds/2.mid`. |
| `sounds[].transcript` | What is heard in the file, in a text file beside it. These are the file's words, not the person's. |
| `sounds[].transcript_error` | Why its words are not written down. |

Every name in `room` and the conversation is one folder: it starts with a letter or a digit and holds letters, digits, `.`, `_` and `-`. A name with `/`, `\`, or one that is `.` or `..`, is refused, so a message never places a take outside the chronicle's or the studio's root.

`idempotency_key` is one per message: `companion.message.sent:<place>[:<conversation>]:<take>`, where the place is the episode's folder, `<folder>/<ceremony>`, or `composition:<shelf>/<slug>`. A message in an episode with no ceremony and no conversation keeps the key 0.1.0 gave it, so a take stored by both versions is counted once. `correlation_id` is `episode:<folder>` or `composition:<shelf>/<slug>`.

### Reading 0.1.0 and 0.2.0

`readCompanionMessage` and `readTakeMessage` read every version and give the shape of 0.3.0, with an empty `sounds` for the two before it. A message of 0.1.0 is in its episode, with no ceremony and no companion, for the purpose `message`, and keeps its `schema_version`. They give null for a room, a companion or a purpose that cannot be placed, and for an `episode` that contradicts the room. A picture, a sound file or a transcription whose path leaves the take's folder is dropped.

A reader written for 0.1.0 still finds `episode`, `take`, `text` and `pictures` in a message about an episode. Since 0.3.0 it must ask whether `voice` is there before it reads `voice.recording`.

## On the host

```js
import { MessageDrafts, messageHandler, addTranscript, announceMessage, readTakeMessage } from "@miadi/companion-message/node"

const drafts = new MessageDrafts("/var/lib/my-service/messages")
const handle = messageHandler({ drafts, basePath: "/api/messages" })   // Request in, Response out, null for another path

// The recording arrived, and the page named the message that goes with it.
const message = drafts.store(takeFolder, {
  room: { kind: "composition", shelf, slug },                          // or { episode } for an episode, as in 0.1.0
  companion: { id: "orpheus", conversation, session },
  purpose: "message",
  take, draft: messageId, voice: { recording }, source: { kind: "phone", system: "my-service" },
})
// The transcription is in the take's folder, now or later. The message names it, with its sha256.
const named = addTranscript(takeFolder, { path: "transcription_261216060831_EN.txt", language: "en" })
announceMessage("/var/lib/my-service/events.jsonl", named ?? message)  // one event a line
```

`addTranscript` replaces `message.json` in one step and keeps its key. It answers null for a take with no message or no recording, and refuses a path outside the take's folder (400) or a file that is not there (404).

Without a `voice`, `store` writes what the person typed as a message of its own, and refuses one with no words (422), whatever is attached to it.

```js
const words = {}
for (const sound of drafts.sounds(messageId)) words[sound.id] = await wordsOf(sound.path)   // { text, language }, or { error }
const written = drafts.store(folder, { room, companion, take, draft: messageId, words, source })
```

`message.json` is written last and in one step, so a reader that finds it finds all it names. `addSoundWords(folder, "sounds/1.mp3", words)` names a sound file's words later. `takeSound(folder, "1.mp3")` finds one to play.

Call `store` before you write whatever wakes the reader of the take, so the pictures are there when it looks. It refuses a room, a companion or a purpose it cannot place with a `MessageRefusal` of status 400, before it writes anything. `companionMessage` refuses them with a `TypeError`. The take's folder is yours to choose: `store` does not derive it from the room. Who may write is your own gate: ask it before `handle`.

A picture is accepted for what its bytes are (PNG, JPEG, WebP, GIF), never for its name or header. One that is not, or that arrives empty, is refused with 415. At most 10 pictures of 20 MB and 20 000 characters.

A sound file is accepted for what its bytes are too: m4a, mp3, wav, ogg or webm, at most 3 of 100 MB. A MIDI file is accepted the same way and counts as one of the three. It holds notes and no sound, so skip it where you measure or transcribe: its `type` is `audio/midi`. It is written to disk as it arrives and kept as it was given, without conversion. Give `messageHandler` an `inspectSound(sound)` to look at each one before it joins the message: answer `{ seconds }`, or throw a `MessageRefusal` for a file that holds no sound.

`drafts.sweep(ms)` deletes what nobody touched for that long.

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
await extras.reopen(id)           // the recording held no sound: its words and pictures are in the box again
```

What the person adds is kept in their browser (IndexedDB) and sent to the host as they add it, so a reload, a lost network or a closed page loses nothing. `extras.restored` settles once an earlier visit's message is back. The element fires `extras-change` with `{ message, empty, said }`.

The box says how many characters are left from 18 000 on, and past 20 000 how many are too many. Nothing the person wrote is cut. Words over the limit stay in the box when `seal()` closes the message, the host drops what it had of them, and `extras.empty` is then false: say on your page that they did not go. A note names each picture that was refused, and why, until the message is closed.

| attribute | what it does |
|---|---|
| `send` | The box can be sent without a recording: a Send button, enabled once there are words. Take it off while the person records. |
| `sounds` | The person may choose a sound file or a MIDI file. Set it when your host takes them. |

```js
extras.addEventListener("extras-send", () => sendWritten(extras.seal()))          // the person pressed Send
extras.addEventListener("extras-sound", (event) => sendAsTake(event.detail.file)) // a sound file, as if they had just said it
extras.written                                                                    // true when it holds words that can be sent
extras.show(false)                                                                // close the panel; show() opens it
await extras.attach(file)                                                         // add a sound or MIDI file your page holds. Throws the sentence that says why not
```

Your page's own button can stand beside "Add a sound file": `<button slot="add">Play a keyboard</button>` inside `<companion-extras>`. It is dressed as the others are.

A chosen sound file is part of the message at once, like a picture: it goes with the next recording, or with words the person sends. While `send` is set its row also has "Send it now, as if I had just said it", which takes it out of the message and fires `extras-sound`. A MIDI file has no such button, because nothing is said in it. A line under the files says what they go with.

Every control is 44 px or more. Parts, to place and dress them from your page: `plus`, `panel`, `send`.

With a bundler, `import "@miadi/companion-message/extras"` defines the element. On a server the import does nothing.

## The menu

```html
<script type="module" src="/lib/companion-message/menu.js"></script>
<companion-menu label="Episode and conversations" signal="on">
  <h1 slot="title">Episode 587</h1>
  <span slot="state">Mia is listening</span>
  <span slot="note">Where a conversation is kept</span>
  <!-- anything: pickers, links, settings. It stays your markup, with your style. -->
</companion-menu>
```

The menu opens over the page, so nothing under it moves, and it scrolls by itself when it is taller than the screen.

| attribute | what it does |
|---|---|
| `open` | The menu is open. Set it or take it off to open or close it. |
| `pinned` | Nothing is chosen yet: what the menu holds stands in the page, and there is no button. |
| `signal` | `on`, `busy` or `off`: the colour of the mark beside the state. Without it there is no mark. |
| `label` | The name of the button and of the menu, for a screen reader. |

It closes on Escape, on a tap beside it and when a link in it is followed. It fires `menu-change` with `{ open }`. Close it yourself when the person has chosen: `menu.removeAttribute("open")`.

Colours: `--companion-menu-background`, `--companion-menu-line`, `--companion-menu-shade`, `--companion-menu-on`, `--companion-menu-busy`, `--companion-menu-off`. Parts: `bar`, `button`, `panel`, `shade`.

## On the go

For somebody who walks, in the cold, with gloves, with one hand. The element lies over your page and draws a head with one way out, a strip that says what happens now, and three places of 20 mm or more that never move: the person's recording, what holds and goes on, and the companion's voice. It has no recorder and no player: your page tells it what it knows, and answers its events.

```html
<companion-on-the-go id="mode" name="Mia" companion="mia" place="Episode 587" lang="en" wait="5" place-mm="20" say-in-pause="yes"></companion-on-the-go>
<script type="module">
  import { EMPTY_PAGE, loadSounds, rememberMode, sayWhenFree } from "/lib/companion-message/on-the-go.js"
  const mode = document.getElementById("mode"), sounds = loadSounds("/lib/companion-message/sounds", { lang: "en", companion: "mia" })
  mode.voice = sayWhenFree(audio, () => recorder, { url: sounds.url })   // your page's one audio element, and its recorder
  mode.tell({ ...EMPTY_PAGE, recorder: "idle", unheard: 1 })             // at each change, and a few times a second
  mode.toggleAttribute("open", true)
</script>
```

| attribute | what it does |
|---|---|
| `open` | The mode is on. |
| `name`, `companion`, `place` | Who is spoken with, their id for the recorded sentences, and where. |
| `lang` | `en` or `fr`. |
| `wait` | How many seconds a recording is held after Stop, before `companion-send`. 5. |
| `place-mm` | The least height and width of a place, in millimetres on a phone. 20. In a window too low for three of them, the places are lower and their words stay whole. |
| `say-in-pause` | `no`: nothing is said while a recording is held. `yes` when absent. |

`tell(page)` takes what your page knows: the recorder (`loading`, `closed`, `idle`, `starting`, `recording`, `paused`, `sending`), its seconds, why the microphone gives nothing, whether there is a network, how the last recording leaves (`sending`, `sent`, `kept`, `fragile`, `refused`), what ended with nothing, how many answers are new, what they brought, and the companion's voice. The type `OnTheGoPage` says each.

| event | what the person asks |
|---|---|
| `companion-record` `{ goOn }` | Begin a recording, or go on with the one that is held. |
| `companion-hold` `{ leaving }` | Pause the recorder. `leaving`: they pressed Stop, and it leaves after `wait`. |
| `companion-send` `{ what }` | Send the `recording`, their `words` alone, or the recording `as-is`. It comes at the end of the wait, at once when the page is hidden or the mode is closed. |
| `companion-hear` `{ act }` | `hear`, `hold-voice`, `go-on-voice`, `back` ten seconds, `again` from the start. |
| `companion-whole-page` | They want your page. |

A touch acts when the finger is lifted inside the place where it came down. A place that has just changed takes none for one second. `guardTouch(element, { press })` gives the same to a button of yours.

`sayWhenFree` says one sentence at a time, waits while the recorder runs, and gives the audio element back. `stop()` drops what is being said and what waits.

`rememberMode(localStorage)` keeps two yes or no: that the mode was on, and that its first explanation was heard.

`nextState`, `placesFor`, `stripFor` and `saysOn` are the states, the three places, the strip and the sentences as plain functions, usable without a browser.

**The sentences** are sound files in `sounds/`, in English and in French, and two short notes. Serve that folder beside `dist/`, by ranges: Safari asks for them so. `soundFiles()` lists them with their words. A companion with no recorded name is called "your companion".

Colours: `--on-the-go-bg`, `--on-the-go-lift`, `--on-the-go-line`, `--on-the-go-edge`, `--on-the-go-ink`, `--on-the-go-muted`, `--on-the-go-mint`, `--on-the-go-live`, `--on-the-go-gold`. Keep words at 7 to 1 against what is behind them.
