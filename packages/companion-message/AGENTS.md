# package `@miadi/companion-message`

## Relations — issues, repos, episodes

- jgwill/miadi-orchestration-kit#181: why it exists. A picture travels with a take in the Mia episode companion.
- Episode 587 (miadi-chronicle://587), take 261216055129: Guillaume asked for the plus, the text box, one event for voice, pictures and text, and shared pieces another companion can be modelled on. The decomposition is the episode's `.pde/2612160559--e2b55ec7-a98e-446f-a0e5-af652fb74279/`.
- First consumer: `claude/mia-episode-companion/phone-capture` in jgwill/miadi-orchestration-kit. Its page loads `dist/extras.js` as it is, with no bundler.
- Next consumer named by Guillaume: the Orpheus companion in jgwill/eury (`apps/studio`, branch `orpheus/one-app-261214`), whose picture upload is the app's own today (`apps/studio/components/Images.tsx`).
- 0.2.0 (room, companion, session, purpose, transcript) is W5 of `rispecs/orpheus-episode-companion/05-where-the-companion-runs.spec.md` in jgwill/miadi-orchestration-kit, asked in take 261216065021 of Episode 587. Its test fixture `test/fixtures/261216063338.message.json` is the real 0.1.0 message of take 261216063338 with the typed words and the person's address replaced.
- 0.3.0 (`<companion-menu>`) is jgwill/miadi-orchestration-kit#282, asked in take 261223095248 of Episode 587: one line on top of the phone page, with a menu Orpheus and later companions can use. The page test is `phone-capture/test/menu.test.mjs` in the kit.
- 0.3.1 (44 px controls, the parts `plus` and `panel`) is jgwill/miadi-orchestration-kit#294: the phone page puts the plus beside Record. The page test is `phone-capture/test/layouts.test.mjs` in the kit.
- 0.3.2 (the limit said while a person types, words over it that stay in the box, a note that keeps every refusal, and 415 for an empty picture) is jgwill/Miadi#1485, finding PF7 of jgwill/miadi-orchestration-kit#374. `test/extras.test.mjs` runs the box in a browser, and is skipped where Playwright has none.
- 0.4.0 (schema 0.3.0: no `voice` when nothing was recorded, `sounds[]`, `voice.file`; the Send button and the sound file in the box) is jgwill/miadi-orchestration-kit#390, part "Messages without a recording". A person could not write to a companion without recording, and a recording that gave nothing took the typed words with it. `test/fixtures/message-0.2.0.json` is an invented message, written by 0.3.2.
- 0.5.0 (`<companion-on-the-go>`, its states as plain functions, and its sentences as sound files) is jgwill/miadi-orchestration-kit#390, part "On the go", specified in `rispecs/companion-page/on-the-go.spec.md` of the kit (rules G1 to G14). Asked by Guillaume on 2026-12-28, for walking in the cold with gloves. The page test is `phone-capture/test/on-the-go-page.test.mjs` in the kit.
- 0.5.1: the touch on "Whole page" no longer makes a click on what is under it once the page has closed the mode. Seen on 2026-12-28 in the phone page, where it opened the circle's panel.
- 0.6.0 (a MIDI file among the sounds, `attach`, the slot `add`) is jgwill/Miadi#1524. A person plays `<orpheus-keyboard>` in the phone page and the take goes with their message. The schema stays 0.3.0: a reader that knows no `audio/midi` drops that one file and reads the rest.
- The sentences are recorded by Miadi's voice layer (`voice_publish_dialogue` of the miadi-voice MCP), never by a phone or a shell. English is Tushell's voice, French is Salix's: no companion speaks with them. `scripts/on-the-go-sounds.mjs` prints the turns to give the tool, takes its answer, and checks that every file says what the code says. After you change a sentence in `src/on-the-go-state.ts`, `check` names the files to record again, and so does `npm test`.
- `sounds/**/*.mp3` is excepted in the root `.gitignore`, which leaves every other mp3 out.
- Readers of `message.json` on 2026-12-28: `scripts/take-message.mjs`, `scripts/mia-listen.mjs`, `scripts/companion-exchange.mjs`, `scripts/jev-check.mjs`, `scripts/land-files.mjs` and `phone-capture/server.mjs` in the kit's `claude/mia-episode-companion`, and `packages/companion-ui/src/node.ts` here. They read it as JSON, without this package, except `server.mjs`.
- A sound file is never committed and never read by a companion's model: it has the custody of a take's recording. Only its words travel.
- The envelope follows `MiadiEventEnvelope`, as the tide draft events of `packages/tide-contract` do.

## Why a custom element

The phone page is one HTML file with no build, and the studio and the Miadi rooms are React. `packages/capture-ui` and `packages/companion-ui` are React only. A custom element is the same control in both.

`README.md` is published to npm, so it holds behaviour and configuration only (jgwill/Miadi#685).
