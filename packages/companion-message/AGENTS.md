# package `@miadi/companion-message`

## Relations — issues, repos, episodes

- jgwill/miadi-orchestration-kit#181: why it exists. A picture travels with a take in the Mia episode companion.
- Episode 587 (miadi-chronicle://587), take 261216055129: Guillaume asked for the plus, the text box, one event for voice, pictures and text, and shared pieces another companion can be modelled on. The decomposition is the episode's `.pde/2612160559--e2b55ec7-a98e-446f-a0e5-af652fb74279/`.
- First consumer: `claude/mia-episode-companion/phone-capture` in jgwill/miadi-orchestration-kit. Its page loads `dist/extras.js` as it is, with no bundler.
- Next consumer named by Guillaume: the Orpheus companion in jgwill/eury (`apps/studio`, branch `orpheus/one-app-261214`), whose picture upload is the app's own today (`apps/studio/components/Images.tsx`).
- The envelope follows `MiadiEventEnvelope`, as the tide draft events of `packages/tide-contract` do.

## Why a custom element

The phone page is one HTML file with no build, and the studio and the Miadi rooms are React. `packages/capture-ui` and `packages/companion-ui` are React only. A custom element is the same control in both.

`README.md` is published to npm, so it holds behaviour and configuration only (jgwill/Miadi#685).
