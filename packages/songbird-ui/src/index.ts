/**
 * @miadi/songbird-ui — a Songbird take, drawn for a person.
 *
 * `PianoRoll` draws `@miadi/songbird`'s `layoutTake`; `SongbirdTakeCard` is
 * the whole take with playback, its placement line, the singer's note and the
 * host's actions. `LiveNoteLane` and `useLivePitch` show the notes heard while
 * a phrase is sung. `@miadi/songbird-ui/styles.css` dresses all three.
 */

export { PianoRoll, type PianoRollProps } from "./piano-roll.js"
export { SongbirdTakeCard, clockOf, placementOf, type SongbirdTakeCardProps, type TakeCardAction } from "./take-card.js"
export { LiveNoteLane, useLivePitch, type LiveNoteLaneProps, type UseLivePitchOptions } from "./live-lane.js"
