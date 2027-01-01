# package `@miadi/orpheus-keyboard`

## Relations — issues, repos, episodes

`README.md` is published to npm, so it describes behaviour only. Pointers live here (jgwill/Miadi#685).

- Issue: jgwill/Miadi#1524. Asked by Guillaume in take 270101150300 of Episode 587 (miadi-chronicle://587), step SO4 of chapter 15. What it is for: miadi-ceremony://560e544a-1b2f-41aa-944c-09ec2e147a96, Episode 256 (miadi-chronicle://256). A keyboard by cable, a guitar as sound, and the conversation: three inputs for one piece. This package is the keyboard only.
- Prototype: the Playground page of miadisabelle/gmtermux, `web/pixel/views/playground.js`, with `web/lib/midi-file-writer.js`, which `@miadi/orpheus-core` already held as `eventsToMidiBytes`.
- First consumer: `claude/mia-episode-companion/phone-capture` in jgwill/miadi-orchestration-kit, for a conversation with Orpheus. It loads `dist/` as it is, with no bundler. The studio is the next one.
- The take goes to the companion through `<companion-extras>` of `@miadi/companion-message` (`attach`), the way a chosen file goes. This package knows nothing of it.

## Where each part lives, and why

- What a press, a release and the pedal mean, what a take is, and the file: `@miadi/orpheus-core/played-take`. It has no page in it, and its own tests.
- The keys, the sound and the cable: here. The core's purity test forbids a DOM, `@miadi/orpheus-react` needs React and the phone page has no build, `@miadi/songbird` is for a voice, and `@miadi/companion-message` has no dependency and no music.

## What the prototype had and this leaves out

- The bass and the drums. What is played on a bass patch or on pads is heard as a piano, and the file keeps its notes.
- Sending a take straight into a composition. In a conversation the companion does it when asked.
- Its chord names said the largest chord found inside the notes. Here a name says all of them, or none is given.

## What changed on the way in

| in the page | here |
|---|---|
| MIDI asked for when the page opens | asked for when the person touches the button |
| the first input only | every input. On Linux "Midi Through" comes first and is no keyboard: it is heard and not named |
| each note straight to the speaker | one limiter: ten notes at full force measured 1.34 without it, where a speaker takes 1 |
| three octaves, 32 px keys on a phone | as many as fit at 44 px, and an octave lower or higher |
| a note ended by lifting the finger from the key it began on | a finger that slides plays the keys it meets |

## Browsers, checked on 2027-01-01

Read in MDN and its browser-compat-data (`Navigator.requestMIDIAccess`), https://caniuse.com/webmidi, and WebKit's own list of what it does not implement (https://webkit.org/tracking-prevention/, "Web MIDI API"). WebKit's bug is https://webkit.org/b/107250.

On gaia, Chrome's own call answers `InvalidStateError: Platform dependent initialization failed` for an account that may not open `/dev/snd/seq`. That is the state `failed`, and a test reads it with no stand-in. The tests of the cable use a stand-in for `navigator.requestMIDIAccess`.

## Tests

`npm test`. `test/element.test.mjs` runs the element in WebKit and in Chrome, each skipped where Playwright has none: read the skipped count. `KEYBOARD_SHOTS=<folder>` keeps pictures.
