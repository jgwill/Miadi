# @miadi/orpheus-keyboard

A keyboard a person plays in a page, plugged in by cable or drawn on the screen. They hear it, keep a take, and your page receives it as a MIDI file.

In the Miadi stack, the orpheus packages are the music layer: they write, play and check scores. This one is where a person's own playing comes in. [`@miadi/orpheus-core`](https://www.npmjs.com/package/@miadi/orpheus-core) holds the take and writes the file. This package draws the keys, makes the sound and listens to the cable.

`<orpheus-keyboard>` is a custom element, so a plain page and a React one use the same keyboard. ESM only.

```bash
npm i @miadi/orpheus-keyboard
```

## On the page

```html
<orpheus-keyboard deliver-label="Add it to my message" delivered="It goes with your message."></orpheus-keyboard>
<script type="module">
  import "@miadi/orpheus-keyboard"
  const keyboard = document.querySelector("orpheus-keyboard")
  keyboard.deliver = async (file, take) => { await send(file) }   // file: keyboard-take-142205.mid, audio/midi
</script>
```

With no bundler, serve the two `dist` folders and name one specifier:

```html
<script type="importmap">{ "imports": { "@miadi/orpheus-core/played-take": "/lib/orpheus-core/played-take.js" } }</script>
<script type="module" src="/lib/orpheus-keyboard/index.js"></script>
```

The person touches "Start a take", plays, and touches "End the take". Then they hear it, add it, or start another. A take that was not added is on the page only, and the element says so. When `deliver` throws, the error's message is shown and the take stays. Without `deliver` there is no button to send.

| attribute | what it does |
|---|---|
| `paused` | The keys and the cable wait, nothing sounds, and a take being played is ended and kept. Its value is the sentence the person reads. Set it while your page records a voice. |
| `deliver-label` | The words of the button that calls `deliver`. |
| `delivered` | What is said once `deliver` has answered. |

| property or method | what it is |
|---|---|
| `deliver` | `(file, take) => void \| Promise<void>`. Where a kept take goes. |
| `take`, `taking`, `unsent` | The last take kept, whether one is being played, and whether one would be lost if the page closed. |
| `active` | A note, a take or its playing back is going on. `keyboard-active` and `keyboard-rest` say when it changes, so that your page stops its own sounds. |
| `silence()` | End what sounds. A take being played goes on. |
| `wake()` | Let the browser start the sound. Call it in the click that shows the element: a browser lets a page make sound only after a touch. |
| `play(event, at)` | Play from any other source. See below. |

Taken out of the page, it is silent and keeps its take. Put back, it has it still.

The colour of what is pressed and of the first button is `--orpheus-keyboard-accent`. Text and borders take the page's own colour. Every key and every button is 44 px or wider, down to a page of 340 px.

## By cable

The element asks the browser for MIDI when the person touches "Connect a MIDI keyboard", and at no other time. Where they said yes on an earlier visit, it listens at once. It listens to every input, those plugged in later too, and it reads notes, how hard they are played, and the sustain pedal. A cable pulled out leaves no note sounding.

| browser | a keyboard by cable |
|---|---|
| Chrome and Edge, on a computer | yes, after a question to the person |
| Chrome on Android | yes, after a question to the person |
| Firefox on a computer | yes, from 108, after a question to the person |
| Firefox for Android | no |
| Safari on a Mac | no |
| every browser on an iPhone or an iPad | no: they all use WebKit, which has no Web MIDI |

The page must be opened with https, or on localhost. Where there is no MIDI, where the person refused it, and where the machine did not open its ports, the element says which of these it is, and the keys on the screen play.

On an iPhone the silent switch silences a page's piano too.

## From anything else

What turns events into a take does not know where they come from. `play` takes `{ type: "noteOn", note, velocity }`, `{ type: "noteOff", note }` and `{ type: "pedal", value }`, with a time of `performance.now()`. The keys on the screen and the cable use it, and so can any other source that reaches your page, such as an app on a tablet that hears a keyboard where the browser cannot, or another computer beside it that sends each event over a WebSocket. Such a source gives its own times: turn them into times of this page's clock before you call `play`, so that a slow network does not change the rhythm. This package has no such source in it.

## The parts alone

`createCable(host, heard, changed)` is the cable, `createPiano(audioContext)` the sound, `hearTake(take, piano, clock, ended)` the playing back, and `keysFrom`, `firstNote`, `octaveFrom`, `whitesIn` say which keys a width shows. None of them draws anything.
