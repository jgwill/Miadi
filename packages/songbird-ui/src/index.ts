/**
 * @miadi/songbird-ui — a Songbird take, drawn for a person.
 *
 * `PianoRoll` draws `@miadi/songbird`'s `layoutTake`; `SongbirdTakeCard` is
 * the whole take with playback, its placement line, the singer's note and the
 * host's actions.
 */

export { PianoRoll, type PianoRollProps } from "./piano-roll.js"
export { SongbirdTakeCard, clockOf, placementOf, type SongbirdTakeCardProps, type TakeCardAction } from "./take-card.js"
